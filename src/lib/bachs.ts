import { prisma } from "@/lib/prisma"

export interface BachsAccount {
  id: string
  name: string | null
  owner_user_id: string
  parent_organization_id: string
  country: string
  timezone: string
  entity_type: string
  fee_handling: string
  balance_currencies: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface BachsCurrencyBalance {
  currency: string
  available_balance: string
  pending_balance: string
  held_for_disputes: string
}

export interface BachsBalanceResponse {
  account_id: string
  balances: BachsCurrencyBalance[]
  total_balance_usd: string
}

export interface BachsCheckoutSession {
  checkout_id: string
  mode: string
  status: string
  amount: string
  currency: string
  platform_fee?: string | null
  reference: string | null
  checkout_url: string
  expires_at: string
  created_at: string
}

export interface BachsPayoutDestination {
  id: string
  name: string | null
  type: string
  currency: string
  status: string
  is_usable: boolean
  account_number: string | null
  account_name: string | null
  bank_code: string | null
  bank_name: string | null
}

export interface BachsPayout {
  id: string
  amount: string
  currency: string
  status: string
  destination?: string | null
  reference?: string | null
  created_at?: string
}

export function getBachsBaseAndKey() {
  const apiKey = process.env.BACHS_API_KEY || ""
  const isSandbox =
    !apiKey || apiKey.includes("sandbox") || apiKey.startsWith("sk_sandbox_")
  const baseUrl = isSandbox
    ? "https://sandbox-api.bachs.io"
    : "https://api.bachs.io"
  return { apiKey, baseUrl, isSandbox }
}

export async function bachsRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE"
    body?: Record<string, unknown>
    accountId?: string
  } = {}
): Promise<
  { ok: true; data: T } | { ok: false; status: number; error: string }
> {
  const { apiKey, baseUrl } = getBachsBaseAndKey()
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      error: "BACHS_API_KEY is not configured.",
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  }

  if (options.accountId) {
    headers["X-Account-Id"] = options.accountId
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    })

    const text = await res.text()
    let json: Record<string, unknown> | null = null
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : null
    } catch {
      json = null
    }

    if (!res.ok) {
      const msg =
        (typeof json?.detail === "string" && json.detail) ||
        (typeof json?.message === "string" && json.message) ||
        `Bachs API error (${res.status})`
      return { ok: false, status: res.status, error: msg }
    }

    return { ok: true, data: json as T }
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error:
        err instanceof Error ? err.message : "Failed to connect to Bachs API.",
    }
  }
}

/**
 * Creates a connected subaccount on Bachs for a ZeroNairaStore seller.
 */
export async function createBachsAccount(params: {
  contactEmail: string
  displayName?: string | null
  country?: string
  entityType?: "individual" | "company"
}) {
  return bachsRequest<BachsAccount>("/v1/accounts", {
    method: "POST",
    body: {
      contact_email: params.contactEmail,
      display_name: params.displayName || undefined,
      country: params.country || "NG",
      entity_type: params.entityType || "individual",
    },
  })
}

/**
 * Retrieves an existing connected subaccount from Bachs by ID.
 */
export async function getBachsAccount(accountId: string) {
  return bachsRequest<BachsAccount>(
    `/v1/accounts/${encodeURIComponent(accountId)}`
  )
}

/**
 * Retrieves the live balances (NGN, USD) for a specific connected subaccount.
 */
export async function getBachsAccountBalances(accountId: string) {
  return bachsRequest<BachsBalanceResponse>("/v1/balances", {
    accountId,
  })
}

/**
 * Ensures a user has an active Bachs connected subaccount (`acct_...`).
 * Verifies an existing `bachsSubaccountCode` if present; otherwise provisions one and saves it.
 */
export async function ensureUserSubAccount(userId: string): Promise<{
  success: boolean
  subAccountCode?: string
  error?: string
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      firstname: true,
      lastname: true,
      accountName: true,
      bachsSubaccountCode: true,
    },
  })

  if (!user) {
    return { success: false, error: "User not found." }
  }

  if (user.bachsSubaccountCode && user.bachsSubaccountCode.startsWith("acct_")) {
    const existing = await getBachsAccount(user.bachsSubaccountCode)
    if (existing.ok && existing.data?.id) {
      return { success: true, subAccountCode: existing.data.id }
    }
  }

  const fullName = `${user.firstname || ""} ${user.lastname || ""}`.trim()
  const displayName = fullName || user.accountName || user.email

  const created = await createBachsAccount({
    contactEmail: user.email,
    displayName,
    country: "NG",
    entityType: "individual",
  })

  if (!created.ok) {
    console.error("Failed to provision Bachs subaccount:", created.error)
    return { success: false, error: created.error }
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { bachsSubaccountCode: created.data.id },
  })

  return { success: true, subAccountCode: created.data.id }
}

/**
 * Ensures redirect URLs passed to Bachs are publicly accessible HTTPS URLs
 * (Bachs rejects localhost URLs in checkout session validation).
 */
export function sanitizePublicRedirectUrl(url: string): string {
  const resolvePublicBase = (): string => {
    const candidates = [
      process.env.BACHS_RETURN_BASE_URL,
      process.env.NEXT_PUBLIC_APP_URL,
    ]
    for (const candidate of candidates) {
      if (!candidate) continue
      try {
        const u = new URL(candidate)
        if (u.hostname !== "localhost" && u.hostname !== "127.0.0.1") {
          return candidate.replace(/\/$/, "")
        }
      } catch {
        // ignore invalid URL
      }
    }
    return "https://zeronairastore.com"
  }

  try {
    const parsed = new URL(url)
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      const fallbackBase = resolvePublicBase()
      return `${fallbackBase}${parsed.pathname}${parsed.search}`
    }
    return url
  } catch {
    return resolvePublicBase()
  }
}

/**
 * Creates a hosted Bachs checkout session.
 * - If `accountId` is supplied, routes to the seller's connected subaccount and deducts `platformFeeNaira`.
 * - If `accountId` is omitted (e.g. free ₦0 item where only delivery + platform fee is charged),
 *   collects 100% into the parent ZeroNaira organization account.
 */
export async function createBachsCheckoutSession(params: {
  accountId?: string
  amountNaira: number
  platformFeeNaira?: number
  title: string
  customerEmail: string
  reference: string
  successUrl: string
  cancelUrl: string
  metadata?: Record<string, string>
}) {
  return bachsRequest<BachsCheckoutSession>("/v1/checkout-sessions", {
    method: "POST",
    accountId: params.accountId,
    body: {
      pricing: {
        amount: params.amountNaira.toFixed(2),
        currency: "NGN",
        name: params.title,
      },
      ...(params.accountId &&
      params.platformFeeNaira &&
      params.platformFeeNaira > 0
        ? { platform_fee: params.platformFeeNaira.toFixed(2) }
        : {}),
      reference: params.reference,
      customer_email: params.customerEmail,
      success_url: sanitizePublicRedirectUrl(params.successUrl),
      cancel_url: sanitizePublicRedirectUrl(params.cancelUrl),
      metadata: params.metadata,
    },
  })
}

/**
 * Retrieves an existing Bachs checkout session to verify its payment status.
 */
export async function getBachsCheckoutSession(
  checkoutId: string,
  accountId?: string
) {
  return bachsRequest<BachsCheckoutSession>(
    `/v1/checkout-sessions/${encodeURIComponent(checkoutId)}`,
    {
      method: "GET",
      accountId,
    }
  )
}

/**
 * Finds or creates an approved NGN bank payout destination on the seller's Bachs subaccount.
 */
export async function ensureBachsPayoutDestination(params: {
  accountId: string
  bankCode: string
  bankName: string
  accountNumber: string
  accountName: string
}): Promise<
  | { ok: true; data: BachsPayoutDestination }
  | { ok: false; status: number; error: string }
> {
  const existing = await bachsRequest<{
    destinations: BachsPayoutDestination[]
  }>("/v1/payouts/destinations", {
    method: "GET",
    accountId: params.accountId,
  })

  if (existing.ok && Array.isArray(existing.data.destinations)) {
    const match = existing.data.destinations.find(
      (d) =>
        d.currency === "NGN" &&
        d.type === "bank_account" &&
        d.bank_code === params.bankCode &&
        d.account_number === params.accountNumber &&
        d.is_usable
    )
    if (match) {
      return { ok: true, data: match }
    }
  }

  return bachsRequest<BachsPayoutDestination>("/v1/payouts/destinations", {
    method: "POST",
    accountId: params.accountId,
    body: {
      currency: "NGN",
      type: "bank_account",
      bank_code: params.bankCode,
      bank_name: params.bankName,
      account_number: params.accountNumber,
      account_name: params.accountName,
    },
  })
}

/**
 * Initiates a live NGN payout from a seller's Bachs subaccount to their bank destination.
 */
export async function createBachsPayout(params: {
  accountId: string
  amountNaira: number
  destinationId: string
  reference: string
}) {
  return bachsRequest<BachsPayout>("/v1/payouts", {
    method: "POST",
    accountId: params.accountId,
    body: {
      amount: params.amountNaira.toFixed(2),
      currency: "NGN",
      destination: params.destinationId,
      reference: params.reference,
    },
  })
}
