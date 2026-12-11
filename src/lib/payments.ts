import { prisma } from "@/lib/prisma"
import { getBachsCheckoutSession } from "@/lib/bachs"
import { koboToNaira } from "@/lib/currency"

const PAID_SESSION_STATUSES = new Set([
  "complete",
  "completed",
  "paid",
  "succeeded",
])

const FAILED_SESSION_STATUSES = new Set([
  "expired",
  "failed",
  "canceled",
  "cancelled",
])

/**
 * Marks a Claim's payment as paid once confirmed via Bachs webhook or session verification.
 * Safe to call repeatedly (idempotent).
 */
export async function confirmClaimPayment(params: {
  reference?: string | null
  checkoutId?: string | null
  paymentId?: string | null
  claimId?: string | null
  paidAmountNaira?: number
  paidCurrency?: string
}) {
  const {
    reference,
    checkoutId,
    paymentId,
    claimId,
    paidAmountNaira,
    paidCurrency,
  } = params

  const orFilters = [
    ...(reference ? [{ paymentReference: reference }] : []),
    ...(checkoutId ? [{ bachsSessionId: checkoutId }] : []),
    ...(claimId ? [{ id: claimId }] : []),
  ]

  if (orFilters.length === 0) {
    return { updated: false, reason: "No lookup identifier provided" }
  }

  const claim = await prisma.claims.findFirst({
    where: { OR: orFilters },
  })

  if (!claim) {
    return { updated: false, reason: "Claim record not found" }
  }

  if (claim.paymentStatus === "paid") {
    return { updated: false, alreadyPaid: true, claimId: claim.id }
  }

  if (paidCurrency && paidCurrency.toUpperCase() !== "NGN") {
    return { updated: false, reason: "Currency mismatch" }
  }

  const minProductNaira = claim.price ? koboToNaira(claim.price) || 0 : 0
  if (
    typeof paidAmountNaira === "number" &&
    Number.isFinite(paidAmountNaira) &&
    Math.round(paidAmountNaira) < Math.round(minProductNaira)
  ) {
    return { updated: false, reason: "Paid amount is less than expected" }
  }

  await prisma.claims.update({
    where: { id: claim.id },
    data: {
      paymentStatus: "paid",
      ...(paymentId ? { bachsPaymentId: paymentId } : {}),
      ...(checkoutId && !claim.bachsSessionId
        ? { bachsSessionId: checkoutId }
        : {}),
      ...(reference && !claim.paymentReference
        ? { paymentReference: reference }
        : {}),
    },
  })

  return { updated: true, claimId: claim.id }
}

/**
 * Marks a pending Claim payment as failed when checkout expires or payment fails.
 */
export async function failClaimPayment(params: {
  reference?: string | null
  checkoutId?: string | null
}) {
  const { reference, checkoutId } = params
  const orFilters = [
    ...(reference ? [{ paymentReference: reference }] : []),
    ...(checkoutId ? [{ bachsSessionId: checkoutId }] : []),
  ]

  if (orFilters.length === 0) {
    return { updated: false }
  }

  const claim = await prisma.claims.findFirst({
    where: { OR: orFilters },
  })

  if (!claim || claim.paymentStatus === "paid") {
    return { updated: false }
  }

  await prisma.claims.update({
    where: { id: claim.id },
    data: { paymentStatus: "failed" },
  })

  return { updated: true, claimId: claim.id }
}

/**
 * Queries Bachs live for a single Claim that has an in-flight `bachsSessionId`
 * (`paymentStatus !== "paid"`), confirming it immediately if the buyer already paid
 * (e.g. if they closed the checkout tab before redirecting back).
 */
export async function syncClaimPaymentIfPending(claim: {
  id: string
  price: number | null
  paymentReference?: string | null
  bachsSessionId?: string | null
  paymentStatus?: string | null
  productOwner?: {
    bachsSubaccountCode?: string | null
  } | null
}): Promise<"paid" | "failed" | "pending" | null> {
  if (claim.paymentStatus === "paid") return "paid"
  if (!claim.bachsSessionId || !process.env.BACHS_API_KEY) {
    return (claim.paymentStatus as "failed" | "pending" | null) ?? null
  }

  // Only poll sessions that aren't already marked terminal failed
  if (claim.paymentStatus === "failed") return "failed"

  const productAmountNaira = claim.price ? koboToNaira(claim.price) || 0 : 0
  let sellerSubaccount = claim.productOwner?.bachsSubaccountCode || undefined

  if (productAmountNaira > 0 && !sellerSubaccount) {
    const ownerLookup = await prisma.claims.findUnique({
      where: { id: claim.id },
      select: { productOwner: { select: { bachsSubaccountCode: true } } },
    })
    sellerSubaccount =
      ownerLookup?.productOwner?.bachsSubaccountCode || undefined
  }

  const scopedAccountId = productAmountNaira > 0 ? sellerSubaccount : undefined

  const sessionRes = await getBachsCheckoutSession(
    claim.bachsSessionId,
    scopedAccountId
  )
  if (!sessionRes.ok) {
    return (claim.paymentStatus as "pending" | null) ?? "pending"
  }

  const remoteStatus = (sessionRes.data.status || "").toLowerCase()

  if (PAID_SESSION_STATUSES.has(remoteStatus)) {
    await confirmClaimPayment({
      reference: claim.paymentReference || sessionRes.data.reference,
      checkoutId: claim.bachsSessionId,
      claimId: claim.id,
      paidAmountNaira: parseFloat(sessionRes.data.amount),
      paidCurrency: sessionRes.data.currency,
    })
    return "paid"
  }

  if (FAILED_SESSION_STATUSES.has(remoteStatus)) {
    await failClaimPayment({
      reference: claim.paymentReference,
      checkoutId: claim.bachsSessionId,
    })
    return "failed"
  }

  return "pending"
}

/**
 * Syncs all in-flight (`pending`) Bachs checkout sessions for a buyer so My Claims
 * reflects completed payments even if the browser closed before callback redirect.
 */
export async function syncPendingClaimsForBuyer(buyerUserId: string) {
  if (!process.env.BACHS_API_KEY) return

  const pendingClaims = await prisma.claims.findMany({
    where: {
      claimCreatorId: buyerUserId,
      paymentStatus: "pending",
      bachsSessionId: { not: null },
    },
    select: {
      id: true,
      price: true,
      paymentReference: true,
      bachsSessionId: true,
      paymentStatus: true,
      productOwner: {
        select: { bachsSubaccountCode: true },
      },
    },
    take: 10,
  })

  if (pendingClaims.length === 0) return

  await Promise.all(
    pendingClaims.map((claim) => syncClaimPaymentIfPending(claim))
  )
}

/**
 * Verifies a Claim checkout session directly with Bachs by payment reference.
 */
export async function verifyClaimPaymentByReference(
  reference: string,
  fallbackClaimId?: string | null
): Promise<{
  found: boolean
  status: "success" | "failed" | "pending"
  claimId: string | null
  reference: string
}> {
  const claim = await prisma.claims.findFirst({
    where: {
      OR: [
        ...(reference ? [{ paymentReference: reference }] : []),
        ...(fallbackClaimId ? [{ id: fallbackClaimId }] : []),
      ],
    },
    include: {
      productOwner: {
        select: { bachsSubaccountCode: true },
      },
    },
  })

  if (!claim) {
    return { found: false, status: "failed", claimId: null, reference }
  }

  const syncedStatus = await syncClaimPaymentIfPending(claim)

  return {
    found: true,
    status:
      syncedStatus === "paid"
        ? "success"
        : syncedStatus === "failed"
        ? "failed"
        : "pending",
    claimId: claim.id,
    reference: claim.paymentReference || reference,
  }
}
