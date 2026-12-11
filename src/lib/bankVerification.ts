/**
 * Official Nigerian Bank Directory and Live NUBAN Account Resolution Engine.
 * Adapted from Jarah for ZeroNairaStore using Bachs (bachs.io).
 */

export interface NigerianBank {
  code: string
  name: string
  slug?: string
  type?: string
  popular?: boolean
}

export const FALLBACK_NIGERIAN_BANKS: NigerianBank[] = [
  { code: "058", name: "Guaranty Trust Bank (GTBank)", popular: true },
  { code: "044", name: "Access Bank", popular: true },
  { code: "057", name: "Zenith Bank", popular: true },
  { code: "011", name: "First Bank of Nigeria", popular: true },
  { code: "033", name: "United Bank for Africa (UBA)", popular: true },
  { code: "50211", name: "Kuda Microfinance Bank", popular: true },
  { code: "50515", name: "Moniepoint Microfinance Bank", popular: true },
  { code: "999992", name: "OPay (PayCom)", popular: true },
  { code: "999991", name: "PalmPay", popular: true },
  { code: "221", name: "Stanbic IBTC Bank", popular: true },
  { code: "070", name: "Fidelity Bank", popular: true },
  { code: "214", name: "First City Monument Bank (FCMB)", popular: true },
  { code: "035", name: "Wema Bank", popular: true },
  { code: "232", name: "Sterling Bank", popular: true },
  { code: "032", name: "Union Bank of Nigeria" },
  { code: "076", name: "Polaris Bank" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "101", name: "Providus Bank" },
  { code: "082", name: "Keystone Bank" },
  { code: "301", name: "Jaiz Bank" },
  { code: "302", name: "Taj Bank" },
  { code: "303", name: "Lotus Bank" },
  { code: "068", name: "Standard Chartered Bank" },
  { code: "023", name: "Citibank Nigeria" },
  { code: "102", name: "Titan Trust Bank" },
  { code: "565", name: "Carbon" },
  { code: "566", name: "VFD Microfinance Bank" },
  { code: "51318", name: "FairMoney Microfinance Bank" },
  { code: "103", name: "Globus Bank" },
  { code: "100", name: "SunTrust Bank" },
  { code: "104", name: "Parallex Bank" },
  { code: "105", name: "Premium Trust Bank" },
  { code: "106", name: "Signature Bank" },
  { code: "107", name: "Optimus Bank" },
]

export const NIGERIAN_BANKS = FALLBACK_NIGERIAN_BANKS

let cachedBankList: NigerianBank[] | null = null
let lastBankFetch = 0
const CACHE_TTL_MS = 1000 * 60 * 60 // 1 hour

export function getBachsConfig() {
  const key = process.env.BACHS_API_KEY || ""
  const isSandbox =
    !key || key.includes("sandbox") || key.startsWith("sk_sandbox_")
  const baseUrl = isSandbox
    ? "https://sandbox-api.bachs.io"
    : "https://api.bachs.io"
  const resolveUrl = isSandbox
    ? "https://sandbox-api.bachs.io/v1/misc/bank-accounts/resolve"
    : "https://api.bachs.io/v1/bank-accounts/resolve"
  return { key, baseUrl, isSandbox, resolveUrl }
}

/**
 * Dynamically fetches supported Nigerian banks from the Bachs Reference API.
 * Falls back to the built-in directory if BACHS_API_KEY is unset or unreachable.
 */
export async function fetchUpdatedBankList(): Promise<NigerianBank[]> {
  const now = Date.now()
  if (cachedBankList && now - lastBankFetch < CACHE_TTL_MS) {
    return cachedBankList
  }

  const { key, baseUrl } = getBachsConfig()
  if (key) {
    try {
      const res = await fetch(`${baseUrl}/v1/reference/banks`, {
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        next: { revalidate: 3600 },
      })

      if (res.ok) {
        const json = await res.json()
        const rawBanks = Array.isArray(json)
          ? json
          : Array.isArray(json?.banks)
          ? json.banks
          : Array.isArray(json?.data)
          ? json.data
          : null

        if (rawBanks && rawBanks.length > 0) {
          const formatted: NigerianBank[] = rawBanks
            .map((b: Record<string, unknown>) => ({
              code: String(b.code || b.bank_code || "").trim(),
              name: String(b.name || b.bank_name || "").trim(),
            }))
            .filter((b: NigerianBank) => Boolean(b.code && b.name))

          const seen = new Set<string>()
          const uniqueBanks: NigerianBank[] = []
          for (const bank of formatted) {
            if (!seen.has(bank.code)) {
              seen.add(bank.code)
              uniqueBanks.push(bank)
            }
          }

          uniqueBanks.sort((a, b) => a.name.localeCompare(b.name))

          cachedBankList = uniqueBanks
          lastBankFetch = now
          return uniqueBanks
        }
      }
    } catch (e) {
      console.warn("Failed to fetch live banks from Bachs:", e)
    }
  }

  cachedBankList = FALLBACK_NIGERIAN_BANKS
  return FALLBACK_NIGERIAN_BANKS
}

/**
 * Validates a Nigerian NUBAN (10-digit number) against CBN Modulo 10 Checksum Algorithm.
 */
export function validateNubanChecksum(
  bankCode: string,
  accountNumber: string
): boolean {
  if (!/^\d{10}$/.test(accountNumber)) {
    return false
  }

  if (bankCode === "999992" || bankCode === "999991") {
    if (/^[789]\d{9}$/.test(accountNumber)) {
      return true
    }
  }

  const serial = accountNumber.slice(0, 9)
  const checkDigit = parseInt(accountNumber[9], 10)

  if (/^\d{3}$/.test(bankCode)) {
    const weights = [3, 7, 3, 3, 7, 3, 3, 7, 3, 3, 7, 3]
    const combined = bankCode + serial
    let sum = 0
    for (let i = 0; i < 12; i++) {
      sum += parseInt(combined[i], 10) * weights[i]
    }
    const computed = (10 - (sum % 10)) % 10
    return computed === checkDigit
  }

  if (/^\d{5,6}$/.test(bankCode)) {
    const ofiCode = bankCode.length === 5 ? "9" + bankCode : bankCode
    const weights = [3, 7, 3, 3, 7, 3, 3, 7, 3, 3, 7, 3, 3, 7, 3]
    const combined = ofiCode + serial
    let sum = 0
    for (let i = 0; i < combined.length; i++) {
      sum += parseInt(combined[i], 10) * weights[i % weights.length]
    }
    const computed = (10 - (sum % 10)) % 10
    return computed === checkDigit
  }

  return false
}

export interface ResolveAccountResult {
  verified: boolean
  accountNumber: string
  bankCode: string
  bankName: string
  accountName?: string
  source?: "bachs"
  error?: string
}

/**
 * Resolves a Nigerian bank account number via Bachs Account Resolution API.
 */
export async function resolveBankAccount(
  accountNumber: string,
  bankCode: string
): Promise<ResolveAccountResult> {
  const cleanAccount = (accountNumber || "").trim().replace(/\D/g, "")
  const cleanBankCode = (bankCode || "").trim()

  const bankList = cachedBankList || (await fetchUpdatedBankList())
  const bank =
    bankList.find((b) => b.code === cleanBankCode) ||
    FALLBACK_NIGERIAN_BANKS.find((b) => b.code === cleanBankCode)
  const bankName = bank ? bank.name : "Selected Bank"

  if (!cleanAccount || cleanAccount.length !== 10) {
    return {
      verified: false,
      accountNumber: cleanAccount,
      bankCode: cleanBankCode,
      bankName,
      error: "Account number must be exactly 10 digits.",
    }
  }

  const { key: bachsKey, resolveUrl: bachsResolveUrl } = getBachsConfig()
  if (!bachsKey) {
    return {
      verified: false,
      accountNumber: cleanAccount,
      bankCode: cleanBankCode,
      bankName,
      error:
        "BACHS_API_KEY is not configured. Please add your Bachs API key to .env.",
    }
  }

  try {
    const res = await fetch(bachsResolveUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${bachsKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        account_number: cleanAccount,
        bank_code: cleanBankCode,
      }),
      cache: "no-store",
    })

    const json = await res.json().catch(() => null)

    if (res.ok && json?.resolved && json?.account_name) {
      return {
        verified: true,
        accountNumber: json.account_number || cleanAccount,
        bankCode: cleanBankCode,
        bankName,
        accountName: String(json.account_name).trim().toUpperCase(),
        source: "bachs",
      }
    }

    const isValidNuban = validateNubanChecksum(cleanBankCode, cleanAccount)
    return {
      verified: false,
      accountNumber: cleanAccount,
      bankCode: cleanBankCode,
      bankName,
      error:
        json?.detail ||
        json?.message ||
        (isValidNuban
          ? "Could not confirm this account with the bank right now. Please try again."
          : `The 10-digit account number ${cleanAccount} is invalid for ${bankName}.`),
    }
  } catch (e) {
    console.warn("Bachs account resolution network error:", e)
    return {
      verified: false,
      accountNumber: cleanAccount,
      bankCode: cleanBankCode,
      bankName,
      error: "Connection to Bachs bank resolution failed. Please try again.",
    }
  }
}
