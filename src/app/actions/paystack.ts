"use server";

import { prisma } from "@/lib/prisma";

const BASE_URL = "https://api.paystack.co";
const PLATFORM_FEE_NAIRA = 50; // fixed ₦50 platform fee per order

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CreateSubaccountParams {
  business_name: string;
  bank_code: string;
  account_number: string;
  percentage_charge: number;
  description?: string;
  primary_contact_email?: string;
  primary_contact_name?: string;
  primary_contact_phone?: string;
}

export interface Subaccount {
  id: number;
  subaccount_code: string;
  business_name: string;
  description: string;
  primary_contact_name: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
  percentage_charge: number;
  settlement_bank: string;
  account_number: string;
  account_name: string;
  currency: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InitializeTransactionParams {
  email: string;
  amount: number; // in kobo (naira * 100)
  callback_url?: string;
  reference?: string;
  currency?: string;
  metadata?: Record<string, unknown>;
  subaccount?: string;
  transaction_charge?: number; // flat fee in kobo that stays in YOUR main account
  bearer?: "account" | "subaccount";
}

export interface TransactionInitResponse {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface VerifyTransactionResponse {
  id: number;
  status: "success" | "failed" | "abandoned";
  reference: string;
  amount: number; // in kobo
  currency: string;
  paid_at: string;
  customer: {
    email: string;
    name: string;
    phone: string | null;
  };
  metadata: Record<string, unknown>;
  subaccount: {
    subaccount_code: string;
    business_name: string;
    account_number: string;
    settlement_bank: string;
    amount: number; // amount that went to seller (in kobo)
  };
  split: Record<string, unknown>;
}

export interface Bank {
  id: number;
  name: string;
  code: string;
  country: string;
  currency: string;
  active: boolean;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

async function paystackFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) throw new Error("PAYSTACK_SECRET_KEY is not set");

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${secretKey}`,
      ...options.headers,
    },
  });

  const json = await res.json();

  if (!res.ok || !json.status) {
    throw new Error(json.message ?? `Paystack API error: ${res.status}`);
  }

  return json.data as T;
}

// ─── Banks ────────────────────────────────────────────────────────────────────

/**
 * Fetch supported Nigerian banks and their codes.
 * Cached for 24hrs — use bank_code when creating a subaccount.
 */
export async function getBanks(): Promise<Bank[]> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  const res = await fetch(`${BASE_URL}/bank?country=nigeria&perPage=100`, {
    headers: { Authorization: `Bearer ${secretKey}` },
    next: { revalidate: 86400 },
  });

  const json = await res.json();
  return json.data as Bank[];
}

// ─── Subaccounts ──────────────────────────────────────────────────────────────

/**
 * Create a Paystack subaccount for a seller.
 * Called once — save the returned subaccount_code to your DB.
 */
export async function createSubaccount(
  params: CreateSubaccountParams
): Promise<Subaccount> {
  return paystackFetch<Subaccount>("/subaccount", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

/**
 * Fetch a subaccount by its code.
 */
export async function getSubaccount(
  subaccount_code: string
): Promise<Subaccount> {
  return paystackFetch<Subaccount>(`/subaccount/${subaccount_code}`);
}

/**
 * Update an existing subaccount (e.g. seller changes bank account).
 */
export async function updateSubaccount(
  subaccount_code: string,
  params: Partial<CreateSubaccountParams>
): Promise<Subaccount> {
  return paystackFetch<Subaccount>(`/subaccount/${subaccount_code}`, {
    method: "PUT",
    body: JSON.stringify(params),
  });
}

// ─── Transactions ─────────────────────────────────────────────────────────────

/**
 * Initialize a Paystack transaction — returns a payment URL to redirect the user to.
 */
export async function initializeTransaction(
  params: InitializeTransactionParams
): Promise<TransactionInitResponse> {
  return paystackFetch<TransactionInitResponse>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

/**
 * Verify a transaction by reference.
 * Call this in your webhook or callback_url handler to confirm payment.
 */
export async function verifyTransaction(
  reference: string
): Promise<VerifyTransactionResponse> {
  return paystackFetch<VerifyTransactionResponse>(
    `/transaction/verify/${reference}`
  );
}

// ─── Checkout ─────────────────────────────────────────────────────────────────

/**
 * Initialize an order payment with automatic seller subaccount resolution.
 *
 * - Lazily resolves seller's bankCode if missing (matches by bank name)
 * - Lazily creates paystackSubaccountCode if missing (percentage_charge: 0)
 * - Saves both to DB if newly resolved
 * - Initializes a split Paystack transaction
 *
 * Split breakdown:
 *   buyer pays:          productAmount + shippingAmount + ₦50 platform fee
 *   transaction_charge:  shippingAmount + ₦50 → stays in YOUR account
 *   remainder:           productAmount → goes 100% to seller's subaccount
 *
 * After payment success (webhook):
 *   1. verifyTransaction(reference)
 *   2. createShipment() via Shipbubble
 *   3. Mark claim as paid in your DB
 */
export async function initializeOrderPayment({
  sellerId,
  buyerEmail,
  claimId,
  productAmountNaira,  // claim.price → goes 100% to seller
  shippingAmountNaira, // selectedCourier.total → goes to your Shipbubble wallet
  callback_url,
}: {
  sellerId: string;
  buyerEmail: string;
  claimId: string;
  productAmountNaira: number;
  shippingAmountNaira: number;
  callback_url?: string;
}): Promise<TransactionInitResponse> {
  // ── 1. Fetch seller ────────────────────────────────────────────────────────
  const seller = await prisma.user.findUnique({ where: { id: sellerId } });
  if (!seller) throw new Error("Seller not found");
  if (!seller.accountNumber || !seller.bankName || !seller.accountName) {
    throw new Error("Seller has incomplete bank details");
  }

  // ── 2. Lazily resolve bankCode ─────────────────────────────────────────────
  let bankCode = seller.bankCode;
  if (!bankCode) {
    const banks = await getBanks();
    const match = banks.find(
      (b) =>
        b.name.toLowerCase().includes(seller.bankName!.toLowerCase()) ||
        seller.bankName!.toLowerCase().includes(b.name.toLowerCase())
    );
    if (!match) {
      throw new Error(`Could not resolve bank code for: ${seller.bankName}`);
    }
    bankCode = match.code;
  }

  // ── 3. Lazily create paystackSubaccountCode ────────────────────────────────
  // percentage_charge: 0 — split is controlled entirely via transaction_charge per transaction
  let subaccountCode = seller.paystackSubaccountCode;
  if (!subaccountCode) {
    const subaccount = await createSubaccount({
      business_name: seller.accountName,
      bank_code: bankCode,
      account_number: seller.accountNumber,
      percentage_charge: 0,
    });
    subaccountCode = subaccount.subaccount_code;
  }

  // ── 4. Persist if newly resolved ──────────────────────────────────────────
  if (!seller.bankCode || !seller.paystackSubaccountCode) {
    await prisma.user.update({
      where: { id: sellerId },
      data: { bankCode, paystackSubaccountCode: subaccountCode },
    });
  }

  // ── 5. Initialize transaction ─────────────────────────────────────────────
  const productAmountKobo  = Math.round(productAmountNaira * 100);
  const shippingAmountKobo = Math.round(shippingAmountNaira * 100);
  const platformFeeKobo    = PLATFORM_FEE_NAIRA * 100; // ₦50 = 5000 kobo

  // buyer pays: product + shipping + platform fee
  const totalKobo = productAmountKobo + shippingAmountKobo + platformFeeKobo;

  // shipping + platform fee stays in your account; product goes 100% to seller
  const transactionChargeKobo = shippingAmountKobo + platformFeeKobo;

  return initializeTransaction({
    email: buyerEmail,
    amount: totalKobo,
    subaccount: subaccountCode,
    transaction_charge: transactionChargeKobo,
    bearer: "account", // you bear Paystack fees
    reference: `order_${claimId}_${Date.now()}`,
    callback_url,
    currency: "NGN",
    metadata: {
      claim_id: claimId,
      seller_id: sellerId,
      product_amount_kobo: productAmountKobo,
      shipping_amount_kobo: shippingAmountKobo,
      platform_fee_kobo: platformFeeKobo,
    },
  });
}