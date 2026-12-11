"use server"

import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/jwt"
import { koboToNaira } from "@/lib/currency"
import { fetchUpdatedBankList } from "@/lib/bankVerification"
import {
  createBachsCheckoutSession,
  createBachsPayout,
  ensureBachsPayoutDestination,
  ensureUserSubAccount,
  getBachsAccountBalances,
  getBachsCheckoutSession,
} from "@/lib/bachs"
import {
  syncClaimPaymentIfPending,
  verifyClaimPaymentByReference,
} from "@/lib/payments"
import type { StoredShippingQuote } from "@/lib/shipbubble"

const PLATFORM_FEE_NAIRA = 100 // ₦100 total platform fee (₦50 Bachs fee allowance + ₦50 ZeroNaira net fee)
const BACHS_FEE_ALLOWANCE_NAIRA = 50
const ZERONAIRA_NET_FEE_NAIRA = PLATFORM_FEE_NAIRA - BACHS_FEE_ALLOWANCE_NAIRA // ₦50 net to ZeroNaira
const MIN_WITHDRAWAL_NAIRA = 1000
const PAYOUT_FEE_NAIRA = 50

export interface InitializeOrderPaymentResult {
  checkout_url: string
  checkout_id: string
  reference: string
  alreadyPaid?: boolean
  redirect_url?: string
}

export interface PayoutItemSummary {
  id: string
  amount: number
  reference: string
  status: string
  bankName: string
  accountNumber: string
  failureReason: string | null
  createdAt: string
}

export interface WalletOverviewResult {
  success: boolean
  error?: string
  bachsConfigured?: boolean
  availableBalance?: number
  pendingBalance?: number
  totalWithdrawn?: number
  bankDetails?: {
    bankName: string | null
    accountNumber: string | null
    accountName: string | null
    bankCode: string | null
  }
  payouts?: PayoutItemSummary[]
}

/**
 * Initializes a Bachs hosted checkout session for an approved claim.
 *
 * Split breakdown:
 * - If productAmountNaira > 0:
 *     buyer pays:   productAmount + shippingAmount + ₦50 platform fee
 *     platform_fee: shippingAmount + ₦50 → stays in ZeroNaira organization account (covers Shipbubble + fee)
 *     remainder:    productAmount → credited to seller's connected Bachs subaccount
 * - If productAmountNaira === 0 (Free "Zero Naira" item):
 *     buyer pays:   shippingAmount + ₦50 → 100% into ZeroNaira organization account
 */
export async function initializeOrderPayment({
  claimId,
  courierId,
  serviceCode,
  callbackOrigin,
}: {
  claimId: string
  courierId: string
  serviceCode: string
  callbackOrigin?: string
}): Promise<InitializeOrderPaymentResult> {
  const cookieStore = await cookies()
  const token = cookieStore.get("auth-token")
  if (!token) {
    throw new Error("Please log in to complete checkout")
  }

  const decoded = verifyToken(token.value)
  if (!decoded?.userId) {
    throw new Error("Invalid session. Please log in again")
  }

  const claim = await prisma.claims.findUnique({
    where: { id: claimId },
    include: {
      product: {
        select: { id: true, name: true },
      },
      claimCreator: {
        select: { id: true, email: true },
      },
      productOwner: {
        select: {
          id: true,
          email: true,
          firstname: true,
          lastname: true,
          accountNumber: true,
          bankName: true,
          bankCode: true,
          accountName: true,
          bachsSubaccountCode: true,
        },
      },
    },
  })

  if (!claim) {
    throw new Error("Claim not found")
  }

  if (claim.claimCreatorId !== decoded.userId) {
    throw new Error("Unauthorized to pay for this claim")
  }

  // Reconcile any existing in-flight Bachs checkout session BEFORE creating a new one
  // so users who closed the tab after paying can never be charged twice.
  const syncedStatus = await syncClaimPaymentIfPending(claim)
  if (
    claim.paymentStatus === "paid" ||
    syncedStatus === "paid" ||
    Boolean(claim.orderId)
  ) {
    return {
      alreadyPaid: true,
      redirect_url: `/checkout/shipment/${claim.id}`,
      checkout_url: "",
      checkout_id: claim.bachsSessionId || "",
      reference: claim.paymentReference || "",
    }
  }

  if (claim.status.toLowerCase() !== "approved") {
    throw new Error("Only approved claims can proceed to payment")
  }

  // Verify the selected courier quote against the authoritative server-stored Shipbubble quotes
  const storedQuotes = Array.isArray(claim.shippingQuotes)
    ? (claim.shippingQuotes as unknown as StoredShippingQuote[])
    : []
  const matchedQuote = storedQuotes.find(
    (q) =>
      String(q.courier_id) === String(courierId) &&
      q.service_code === serviceCode
  )

  if (!matchedQuote || !claim.shippingToken) {
    throw new Error(
      "Shipping quote expired or invalid. Please refresh shipping rates."
    )
  }

  const shippingNaira = Math.max(0, Number(matchedQuote.total) || 0)
  if (shippingNaira <= 0) {
    throw new Error("Invalid shipping rate returned for selected courier")
  }

  const productAmountNaira = Math.max(
    0,
    claim.price ? koboToNaira(claim.price) || 0 : 0
  )
  // Buyer pays: product + shipping + ₦100 (₦50 Bachs fee allowance + ₦50 ZeroNaira fee)
  const totalAmountNaira = productAmountNaira + shippingNaira + PLATFORM_FEE_NAIRA
  // When charging via seller's subaccount, Bachs deducts its processing fee from the subaccount charge
  // (matching Jarah's split model), so ZeroNaira takes shipping + ₦50 net and leaves ₦50 in the charge to absorb Bachs' fee.
  const zeronairaSubaccountSplitNaira = shippingNaira + ZERONAIRA_NET_FEE_NAIRA

  let sellerSubAccountCode: string | undefined = undefined

  // Only route through a seller connected subaccount when the seller has a non-zero payout share
  if (productAmountNaira > 0) {
    const seller = claim.productOwner
    if (!seller.accountNumber || !seller.bankName || !seller.accountName) {
      throw new Error("Seller has incomplete bank details")
    }

    let bankCode = seller.bankCode
    if (!bankCode) {
      const banks = await fetchUpdatedBankList()
      const match = banks.find(
        (b) =>
          b.name.toLowerCase().includes(seller.bankName!.toLowerCase()) ||
          seller.bankName!.toLowerCase().includes(b.name.toLowerCase())
      )
      if (!match) {
        throw new Error(`Could not resolve bank code for: ${seller.bankName}`)
      }
      bankCode = match.code
      await prisma.user.update({
        where: { id: seller.id },
        data: { bankCode },
      })
    }

    const subAccountRes = await ensureUserSubAccount(seller.id)
    if (!subAccountRes.success || !subAccountRes.subAccountCode) {
      throw new Error(
        subAccountRes.error ||
          "Seller payout subaccount could not be provisioned on Bachs"
      )
    }
    sellerSubAccountCode = subAccountRes.subAccountCode

    // Register / verify seller's NGN bank payout destination on their Bachs subaccount
    const destRes = await ensureBachsPayoutDestination({
      accountId: sellerSubAccountCode,
      bankCode,
      bankName: seller.bankName,
      accountNumber: seller.accountNumber,
      accountName: seller.accountName,
    })
    if (!destRes.ok) {
      console.warn(
        "Could not register Bachs payout destination during checkout:",
        destRes.error
      )
    }
  }

  // Reuse an existing unexpired open Bachs session if the buyer already opened checkout
  // for this exact courier & amount (prevents two open tabs from spawning two payable links)
  if (
    claim.bachsSessionId &&
    claim.paymentReference &&
    claim.selectedCourierId === String(matchedQuote.courier_id) &&
    claim.selectedServiceCode === matchedQuote.service_code
  ) {
    const existingSession = await getBachsCheckoutSession(
      claim.bachsSessionId,
      sellerSubAccountCode
    )
    if (existingSession.ok) {
      const existingStatus = (existingSession.data.status || "").toLowerCase()
      const expiresAtMs = existingSession.data.expires_at
        ? new Date(existingSession.data.expires_at).getTime()
        : 0
      const sameAmount =
        Math.round(parseFloat(existingSession.data.amount) || 0) ===
        Math.round(totalAmountNaira)

      if (
        (existingStatus === "open" || existingStatus === "pending") &&
        sameAmount &&
        existingSession.data.checkout_url &&
        (!expiresAtMs || expiresAtMs > Date.now() + 60_000)
      ) {
        return {
          checkout_url: existingSession.data.checkout_url,
          checkout_id: existingSession.data.checkout_id,
          reference: claim.paymentReference,
        }
      }
    }
  }

  const reference = `zn_ord_${claim.id}_${Date.now()}`
  const baseOrigin = (
    process.env.NEXT_PUBLIC_APP_URL ||
    callbackOrigin ||
    "https://zeronairastore.com"
  ).replace(/\/$/, "")

  const successUrl = `${baseOrigin}/checkout/callback?status=success&reference=${encodeURIComponent(
    reference
  )}&claimId=${encodeURIComponent(claim.id)}`
  const cancelUrl = `${baseOrigin}/checkout/${encodeURIComponent(
    claim.id
  )}?status=canceled&reference=${encodeURIComponent(reference)}`

  const checkoutRes = await createBachsCheckoutSession({
    accountId: sellerSubAccountCode,
    amountNaira: totalAmountNaira,
    platformFeeNaira: sellerSubAccountCode
      ? zeronairaSubaccountSplitNaira
      : undefined,
    title: `${claim.product.name} — ZeroNairaStore`,
    customerEmail: claim.claimCreator.email,
    reference,
    successUrl,
    cancelUrl,
    metadata: {
      claim_id: claim.id,
      seller_id: claim.productOwnerId,
      buyer_id: claim.claimCreatorId,
      product_amount_naira: productAmountNaira.toFixed(2),
      shipping_amount_naira: shippingNaira.toFixed(2),
      platform_fee_naira: PLATFORM_FEE_NAIRA.toFixed(2),
      zeronaira_net_fee_naira: ZERONAIRA_NET_FEE_NAIRA.toFixed(2),
      bachs_fee_allowance_naira: BACHS_FEE_ALLOWANCE_NAIRA.toFixed(2),
    },
  })

  if (!checkoutRes.ok || !checkoutRes.data?.checkout_url) {
    throw new Error(
      checkoutRes.ok
        ? "Bachs checkout URL was not returned"
        : checkoutRes.error
    )
  }

  await prisma.claims.update({
    where: { id: claim.id },
    data: {
      paymentReference: reference,
      bachsSessionId: checkoutRes.data.checkout_id,
      paymentStatus: "pending",
      selectedCourierId: String(matchedQuote.courier_id),
      selectedServiceCode: matchedQuote.service_code,
      shippingFeeNaira: shippingNaira,
    },
  })

  return {
    checkout_url: checkoutRes.data.checkout_url,
    checkout_id: checkoutRes.data.checkout_id,
    reference,
  }
}

/**
 * Verifies a Bachs checkout payment by reference (called from /checkout/callback).
 */
export async function verifyOrderPayment(
  reference: string,
  claimId?: string | null
) {
  if (!reference || typeof reference !== "string") {
    return {
      found: false,
      status: "failed" as const,
      claimId: null,
      reference: "",
    }
  }
  return verifyClaimPaymentByReference(reference.trim(), claimId)
}

/**
 * Fetches the signed-in user's live Bachs NGN connected subaccount balance
 * and recent payout history for their Profile wallet card.
 */
export async function getWalletOverview(): Promise<WalletOverviewResult> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("auth-token")
    if (!token) {
      return { success: false, error: "Not authenticated" }
    }

    const decoded = verifyToken(token.value)
    if (!decoded?.userId) {
      return { success: false, error: "Invalid session" }
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        accountNumber: true,
        bankName: true,
        accountName: true,
        bankCode: true,
        bachsSubaccountCode: true,
      },
    })

    if (!user) {
      return { success: false, error: "User not found" }
    }

    const [payouts, withdrawnAgg] = await Promise.all([
      prisma.payout.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.payout.aggregate({
        where: { userId: user.id, status: { not: "failed" } },
        _sum: { amount: true },
      }),
    ])

    const bachsConfigured = Boolean(process.env.BACHS_API_KEY)
    let availableBalance = 0
    let pendingBalance = 0

    if (bachsConfigured) {
      let activeSubAccountCode = user.bachsSubaccountCode
      const provisioned = await ensureUserSubAccount(user.id)
      if (provisioned.success && provisioned.subAccountCode) {
        activeSubAccountCode = provisioned.subAccountCode
      }

      if (activeSubAccountCode && activeSubAccountCode.startsWith("acct_")) {
        const balRes = await getBachsAccountBalances(activeSubAccountCode)
        if (balRes.ok && Array.isArray(balRes.data.balances)) {
          const ngn = balRes.data.balances.find((b) => b.currency === "NGN")
          if (ngn) {
            availableBalance = Math.max(
              0,
              Math.floor(parseFloat(ngn.available_balance) || 0)
            )
            pendingBalance = Math.max(
              0,
              Math.floor(parseFloat(ngn.pending_balance) || 0)
            )
          }
        }
      }
    }

    return {
      success: true,
      bachsConfigured,
      availableBalance,
      pendingBalance,
      totalWithdrawn: withdrawnAgg._sum.amount || 0,
      bankDetails: {
        bankName: user.bankName,
        accountNumber: user.accountNumber,
        accountName: user.accountName,
        bankCode: user.bankCode,
      },
      payouts: payouts.map((p) => ({
        id: p.id,
        amount: p.amount,
        reference: p.reference,
        status: p.status,
        bankName: p.bankName,
        accountNumber: p.accountNumber,
        failureReason: p.failureReason,
        createdAt: p.createdAt.toISOString(),
      })),
    }
  } catch (error) {
    console.error("getWalletOverview error:", error)
    return {
      success: false,
      error: "Failed to load wallet balance",
    }
  }
}

/**
 * Initiates a live NGN withdrawal from the signed-in user's Bachs connected subaccount
 * directly to their verified Nigerian bank account.
 */
export async function withdrawToBank(amountNaira: number): Promise<{
  success: boolean
  error?: string
  reference?: string
  status?: string
  newBalance?: number
}> {
  const cookieStore = await cookies()
  const token = cookieStore.get("auth-token")
  if (!token) {
    return { success: false, error: "Authentication required" }
  }

  const decoded = verifyToken(token.value)
  if (!decoded?.userId) {
    return { success: false, error: "Invalid session. Please log in again" }
  }

  if (!process.env.BACHS_API_KEY) {
    return {
      success: false,
      error: "Withdrawals are unavailable until BACHS_API_KEY is configured",
    }
  }

  if (
    typeof amountNaira !== "number" ||
    !Number.isInteger(amountNaira) ||
    amountNaira <= 0
  ) {
    return { success: false, error: "Enter a valid whole Naira amount" }
  }

  if (amountNaira < MIN_WITHDRAWAL_NAIRA) {
    return {
      success: false,
      error: `Minimum withdrawal amount is NGN ${MIN_WITHDRAWAL_NAIRA.toLocaleString()}`,
    }
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        accountNumber: true,
        bankName: true,
        accountName: true,
        bankCode: true,
        bachsSubaccountCode: true,
      },
    })

    if (!user) {
      return { success: false, error: "User not found" }
    }

    if (!user.accountNumber || !user.bankName || !user.accountName) {
      return {
        success: false,
        error: "Please add and verify your bank details before withdrawing",
      }
    }

    let bankCode = user.bankCode
    if (!bankCode) {
      const banks = await fetchUpdatedBankList()
      const match = banks.find(
        (b) =>
          b.name.toLowerCase().includes(user.bankName!.toLowerCase()) ||
          user.bankName!.toLowerCase().includes(b.name.toLowerCase())
      )
      if (!match) {
        return {
          success: false,
          error:
            "Could not determine your bank code. Please re-verify your bank details.",
        }
      }
      bankCode = match.code
      await prisma.user.update({
        where: { id: user.id },
        data: { bankCode },
      })
    }

    const subAccountRes = await ensureUserSubAccount(user.id)
    if (!subAccountRes.success || !subAccountRes.subAccountCode) {
      return {
        success: false,
        error:
          subAccountRes.error ||
          "Your Bachs payout account is not ready yet. Please try again.",
      }
    }

    const balRes = await getBachsAccountBalances(subAccountRes.subAccountCode)
    if (!balRes.ok) {
      return {
        success: false,
        error: "Could not verify your live Bachs balance. Please try again.",
      }
    }

    const ngnBal = balRes.data.balances.find((b) => b.currency === "NGN")
    const availableBalance = Math.max(
      0,
      Math.floor(parseFloat(ngnBal?.available_balance || "0") || 0)
    )
    const maxWithdrawable = Math.max(0, availableBalance - PAYOUT_FEE_NAIRA)

    if (amountNaira > maxWithdrawable) {
      return {
        success: false,
        error: `You can withdraw up to NGN ${maxWithdrawable.toLocaleString()} (NGN ${PAYOUT_FEE_NAIRA} transfer fee applies)`,
      }
    }

    const reference = `zn_po_${Date.now()}_${Math.floor(Math.random() * 1000)}`
    const bankName = user.bankName
    const accountNumber = user.accountNumber
    const accountName = user.accountName
    const resolvedBankCode = bankCode

    const payout = await prisma
      .$transaction(
        async (tx) => {
          const recentPending = await tx.payout.findFirst({
            where: {
              userId: user.id,
              status: "pending",
              createdAt: { gte: new Date(Date.now() - 15_000) },
            },
          })
          if (recentPending) {
            throw new Error("IN_FLIGHT_PAYOUT")
          }

          return tx.payout.create({
            data: {
              userId: user.id,
              amount: amountNaira,
              reference,
              bankName,
              bankCode: resolvedBankCode,
              accountNumber,
              accountName,
              status: "pending",
            },
          })
        },
        { isolationLevel: "Serializable" }
      )
      .catch((err) => {
        if (err instanceof Error && err.message === "IN_FLIGHT_PAYOUT") {
          return null
        }
        throw err
      })

    if (!payout) {
      return {
        success: false,
        error: "A withdrawal is already in progress. Please wait a moment.",
      }
    }

    const destRes = await ensureBachsPayoutDestination({
      accountId: subAccountRes.subAccountCode,
      bankCode: resolvedBankCode,
      bankName,
      accountNumber,
      accountName,
    })

    if (!destRes.ok || !destRes.data?.id) {
      const reason = destRes.ok
        ? "Failed to register bank payout destination"
        : destRes.error
      await prisma.payout.update({
        where: { id: payout.id },
        data: { status: "failed", failureReason: reason },
      })
      return { success: false, error: reason }
    }

    const bachsPayoutRes = await createBachsPayout({
      accountId: subAccountRes.subAccountCode,
      amountNaira,
      destinationId: destRes.data.id,
      reference,
    })

    if (!bachsPayoutRes.ok) {
      await prisma.payout.update({
        where: { id: payout.id },
        data: { status: "failed", failureReason: bachsPayoutRes.error },
      })
      return { success: false, error: bachsPayoutRes.error }
    }

    const remoteStatus = (bachsPayoutRes.data.status || "").toLowerCase()
    const finalStatus =
      remoteStatus === "paid" ||
      remoteStatus === "completed" ||
      remoteStatus === "succeeded"
        ? "success"
        : "pending"

    await prisma.payout.update({
      where: { id: payout.id },
      data: {
        bachsPayoutId: bachsPayoutRes.data.id,
        status: finalStatus,
      },
    })

    return {
      success: true,
      reference: payout.reference,
      status: finalStatus,
      newBalance: Math.max(
        0,
        availableBalance - amountNaira - PAYOUT_FEE_NAIRA
      ),
    }
  } catch (error) {
    console.error("withdrawToBank error:", error)
    return {
      success: false,
      error: "Withdrawal failed. Please try again.",
    }
  }
}
