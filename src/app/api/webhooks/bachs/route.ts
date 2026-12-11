import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import { prisma } from "@/lib/prisma"
import { confirmClaimPayment, failClaimPayment } from "@/lib/payments"

const SUCCESS_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.completed",
  "payment.succeeded",
  "payment.completed",
  "charge.succeeded",
])

const FAILURE_EVENTS = new Set([
  "checkout.session.expired",
  "checkout.expired",
  "checkout.session.canceled",
  "checkout.session.cancelled",
  "payment.failed",
  "charge.failed",
])

const PAYOUT_SUCCESS_EVENTS = new Set([
  "payout.paid",
  "payout.completed",
  "payout.succeeded",
])

const PAYOUT_FAILURE_EVENTS = new Set([
  "payout.failed",
  "payout.canceled",
  "payout.cancelled",
])

function verifyWebhookSignature(
  rawBody: string,
  headerValue: string,
  secret: string
): boolean {
  const parts = headerValue.split(",").map((p) => p.trim())
  const timestampPart = parts.find((p) => p.startsWith("t="))
  const v1Part = parts.find((p) => p.startsWith("v1="))

  const signedPayload = timestampPart
    ? `${timestampPart.slice(2)}.${rawBody}`
    : rawBody
  const candidateHex = v1Part
    ? v1Part.slice(3)
    : headerValue.replace(/^sha256=/i, "").trim()

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex")

  const expectedBuf = Buffer.from(expectedHex, "utf8")
  const candidateBuf = Buffer.from(candidateHex, "utf8")
  if (expectedBuf.length !== candidateBuf.length) {
    return false
  }
  return crypto.timingSafeEqual(expectedBuf, candidateBuf)
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const secret = process.env.BACHS_WEBHOOK_SECRET

  if (!secret && process.env.NODE_ENV === "production") {
    console.error("BACHS_WEBHOOK_SECRET is not configured in production.")
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    )
  }

  if (secret) {
    const signature =
      req.headers.get("x-bachs-signature") ||
      req.headers.get("bachs-signature") ||
      req.headers.get("x-webhook-signature") ||
      ""

    if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      )
    }
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
  }

  const eventType = String(payload.event || payload.type || "").toLowerCase()
  const eventId =
    typeof payload.id === "string" && payload.id.startsWith("evt_")
      ? payload.id
      : null

  // Idempotency guard for webhook events
  if (eventId) {
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventId },
    })
    if (existingEvent?.processed) {
      return NextResponse.json({ received: true, duplicate: true })
    }
    await prisma.webhookEvent.upsert({
      where: { eventId },
      update: { eventType, payload: payload as object },
      create: {
        eventId,
        eventType,
        payload: payload as object,
        processed: false,
      },
    })
  }

  const data = (
    payload.data && typeof payload.data === "object" ? payload.data : payload
  ) as Record<string, unknown>
  const metadata = (
    data.metadata && typeof data.metadata === "object" ? data.metadata : {}
  ) as Record<string, unknown>

  const rawId = typeof data.id === "string" ? data.id : null
  const checkoutId =
    (typeof data.checkout_id === "string" && data.checkout_id) ||
    (typeof data.checkout_session_id === "string" &&
      data.checkout_session_id) ||
    (rawId && rawId.startsWith("chk_") ? rawId : null)
  const paymentId =
    (typeof data.payment_id === "string" && data.payment_id) ||
    (rawId && rawId.startsWith("pay_") ? rawId : null)
  const payoutId =
    (typeof data.payout_id === "string" && data.payout_id) ||
    (rawId && rawId.startsWith("po_") ? rawId : null)
  const reference = typeof data.reference === "string" ? data.reference : null
  const claimId =
    typeof metadata.claim_id === "string" ? metadata.claim_id : null
  const paidAmountNaira =
    typeof data.amount === "string" || typeof data.amount === "number"
      ? Number(data.amount)
      : undefined
  const paidCurrency =
    typeof data.currency === "string" ? data.currency : undefined

  if (SUCCESS_EVENTS.has(eventType)) {
    await confirmClaimPayment({
      reference,
      checkoutId,
      paymentId,
      claimId,
      paidAmountNaira,
      paidCurrency,
    })
  } else if (FAILURE_EVENTS.has(eventType)) {
    await failClaimPayment({ reference, checkoutId })
  } else if (
    PAYOUT_SUCCESS_EVENTS.has(eventType) ||
    PAYOUT_FAILURE_EVENTS.has(eventType)
  ) {
    const payoutFilters = [
      ...(reference ? [{ reference }] : []),
      ...(payoutId ? [{ bachsPayoutId: payoutId }] : []),
    ]
    if (payoutFilters.length > 0) {
      const existingPayout = await prisma.payout.findFirst({
        where: { OR: payoutFilters },
      })
      if (existingPayout) {
        const nextStatus = PAYOUT_SUCCESS_EVENTS.has(eventType)
          ? "success"
          : "failed"
        const failureReason =
          nextStatus === "failed" && typeof data.failure_reason === "string"
            ? data.failure_reason
            : existingPayout.failureReason
        await prisma.payout.update({
          where: { id: existingPayout.id },
          data: {
            status: nextStatus,
            ...(payoutId && !existingPayout.bachsPayoutId
              ? { bachsPayoutId: payoutId }
              : {}),
            ...(nextStatus === "failed" ? { failureReason } : {}),
          },
        })
      }
    }
  }

  if (eventId) {
    await prisma.webhookEvent.update({
      where: { eventId },
      data: { processed: true },
    })
  }

  return NextResponse.json({ received: true })
}
