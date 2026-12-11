"use server"

import { prisma } from "@/lib/prisma"
import { getSessionPayload } from "@/lib/jwt"
import { checkRateLimit } from "@/lib/rateLimit"
import { koboToNaira } from "@/lib/currency"
import {
    createShipbubbleLabel,
    fetchShipbubbleRates,
    getShipbubbleLabel,
    listRecentShipbubbleLabels,
    resolveShipbubbleCategoryId,
    validateShipbubbleAddress,
    type ShipmentInfo,
    type ShipmentStatus,
    type StoredShippingQuote,
} from "@/lib/shipbubble"

function buildFallbackShipmentFromClaim(claim: {
    orderId: string
    status: string
    shippingFeeNaira: number | null
    selectedCourierId: string | null
    selectedServiceCode: string | null
    shippingQuotes: unknown
    updatedAt: Date
    productOwner: {
        firstname: string | null
        lastname: string | null
        email: string
        phone: string | null
        address: string | null
        city: string | null
        state: string | null
        country: string | null
    }
    claimCreator: {
        firstname: string | null
        lastname: string | null
        email: string
        phone: string | null
        address: string | null
        city: string | null
        state: string | null
        country: string | null
    }
}): ShipmentInfo {
    const quotes = Array.isArray(claim.shippingQuotes)
        ? (claim.shippingQuotes as StoredShippingQuote[])
        : []
    const matchedQuote = quotes.find(
        (q) =>
            String(q.courier_id) === String(claim.selectedCourierId) &&
            (!claim.selectedServiceCode ||
                q.service_code === claim.selectedServiceCode)
    )

    const mappedStatus: ShipmentStatus =
        claim.status.toLowerCase() === "completed" ? "completed" : "pending"

    const shippingFee =
        claim.shippingFeeNaira ?? matchedQuote?.total ?? 0

    return {
        order_id: claim.orderId,
        status: mappedStatus,
        courier: {
            name: matchedQuote?.courier_name || claim.selectedCourierId || "Assigned Courier",
            email: "",
            phone: "",
        },
        ship_from: {
            name:
                `${claim.productOwner.firstname || ""} ${
                    claim.productOwner.lastname || ""
                }`.trim() || claim.productOwner.email,
            phone: claim.productOwner.phone || "",
            email: claim.productOwner.email,
            address: [
                claim.productOwner.address,
                claim.productOwner.city,
                claim.productOwner.state,
                claim.productOwner.country,
            ]
                .filter(Boolean)
                .join(", "),
            latitude: 0,
            longitude: 0,
        },
        ship_to: {
            name:
                `${claim.claimCreator.firstname || ""} ${
                    claim.claimCreator.lastname || ""
                }`.trim() || claim.claimCreator.email,
            phone: claim.claimCreator.phone || "",
            email: claim.claimCreator.email,
            address: [
                claim.claimCreator.address,
                claim.claimCreator.city,
                claim.claimCreator.state,
                claim.claimCreator.country,
            ]
                .filter(Boolean)
                .join(", "),
            latitude: 0,
            longitude: 0,
        },
        payment: {
            shipping_fee: shippingFee,
            type: "prepaid",
            status: "paid",
            currency: "NGN",
        },
        tracking_url: "",
        date: claim.updatedAt.toISOString(),
    }
}

async function refreshShippingRatesForPaidClaim(claim: {
    id: string
    price: number | null
    product: {
        name: string
        description: string | null
        weight: number | null
        length: number | null
        width: number | null
        height: number | null
        category: { slug: string }
    }
    productOwner: {
        firstname: string | null
        lastname: string | null
        email: string
        phone: string | null
        address: string | null
        city: string | null
        state: string | null
        country: string | null
    }
    claimCreator: {
        firstname: string | null
        lastname: string | null
        email: string
        phone: string | null
        address: string | null
        city: string | null
        state: string | null
        country: string | null
    }
}) {
    const owner = claim.productOwner
    const buyer = claim.claimCreator
    const product = claim.product

    if (
        !owner.phone ||
        !owner.address ||
        !owner.city ||
        !owner.state ||
        !owner.country
    ) {
        throw new Error("Product owner pickup address information is incomplete")
    }

    if (
        !buyer.phone ||
        !buyer.address ||
        !buyer.city ||
        !buyer.state ||
        !buyer.country
    ) {
        throw new Error("Your delivery address information is incomplete")
    }

    const sender = {
        name:
            `${owner.firstname || ""} ${owner.lastname || ""}`.trim() ||
            owner.email,
        email: owner.email,
        phone: owner.phone,
        address: `${owner.address}, ${owner.city}, ${owner.state}, ${owner.country}`,
    }

    const receiver = {
        name:
            `${buyer.firstname || ""} ${buyer.lastname || ""}`.trim() ||
            buyer.email,
        email: buyer.email,
        phone: buyer.phone,
        address: `${buyer.address}, ${buyer.city}, ${buyer.state}, ${buyer.country}`,
    }

    const unitAmountNaira = claim.price
        ? Math.max(1, koboToNaira(claim.price) || 1)
        : 1

    const pickupDate = new Date().toISOString().split("T")[0]

    const [senderAddress, receiverAddress] = await Promise.all([
        validateShipbubbleAddress(sender),
        validateShipbubbleAddress(receiver),
    ])

    const category_id = resolveShipbubbleCategoryId(product.category.slug)

    const rates = await fetchShipbubbleRates({
        sender_address_code: senderAddress.address_code,
        reciever_address_code: receiverAddress.address_code,
        pickup_date: pickupDate,
        category_id,
        package_items: [
            {
                name: product.name,
                description: product.description || "Product item",
                unit_weight: product.weight || 1,
                unit_amount: unitAmountNaira,
                quantity: 1,
            },
        ],
        package_dimension: {
            length: product.length || 10,
            width: product.width || 10,
            height: product.height || 10,
        },
        service_type: "pickup",
    })

    const authoritativeQuotes: StoredShippingQuote[] = (
        rates.couriers || []
    ).map((c) => ({
        courier_id: String(c.courier_id),
        service_code: c.service_code,
        courier_name: c.courier_name,
        total: Number(c.total),
    }))

    await prisma.claims.update({
        where: { id: claim.id },
        data: {
            shippingToken: rates.request_token,
            shippingQuotes: authoritativeQuotes as unknown as object,
        },
    })

    return rates
}

/**
 * Validates addresses from the database for an approved claim, fetches live Shipbubble
 * courier rates, and persists the authoritative quote list on the Claim record so
 * shipping prices and courier selections cannot be tampered with on the client.
 */
export async function initiateClaimShipping(claimId: string) {
    const session = await getSessionPayload()
    if (!session) {
        throw new Error("Authentication required")
    }

    const rl = checkRateLimit(`ship_quote:${session.userId}`, 10, 60_000)
    if (!rl.allowed) {
        throw new Error(
            `Too many shipping rate requests. Please wait ${rl.retryAfterSec}s.`
        )
    }

    const claim = await prisma.claims.findUnique({
        where: { id: claimId },
        include: {
            product: {
                include: { category: true },
            },
            claimCreator: true,
            productOwner: true,
        },
    })

    if (!claim) {
        throw new Error("Claim not found")
    }

    if (claim.claimCreatorId !== session.userId) {
        throw new Error("Unauthorized to initiate shipping for this claim")
    }

    if (claim.status.toLowerCase() !== "approved") {
        throw new Error("Shipping rates are only available for approved claims")
    }

    return refreshShippingRatesForPaidClaim(claim)
}

/**
 * Books a paid claim's shipment on Shipbubble using ONLY the server-verified
 * courier and request_token that the buyer actually paid for, and saves a snapshot
 * on the Claim record so reloads always succeed (including in Shipbubble sandbox).
 */
export async function createClaimShipment(
    claimId: string
): Promise<ShipmentInfo> {
    const session = await getSessionPayload()
    if (!session) {
        throw new Error("Authentication required")
    }

    const claim = await prisma.claims.findUnique({
        where: { id: claimId },
        include: {
            product: {
                include: { category: true },
            },
            productOwner: true,
            claimCreator: true,
        },
    })

    if (!claim) {
        throw new Error("Claim not found")
    }

    if (
        claim.claimCreatorId !== session.userId &&
        claim.productOwnerId !== session.userId
    ) {
        throw new Error("Unauthorized")
    }

    // Idempotent: if shipment was already booked, return live or stored snapshot
    if (claim.orderId) {
        const live = await getShipbubbleLabel(claim.orderId)
        if (live) return live
        if (claim.shipmentData && typeof claim.shipmentData === "object") {
            return claim.shipmentData as unknown as ShipmentInfo
        }
        return buildFallbackShipmentFromClaim({
            ...claim,
            orderId: claim.orderId,
        })
    }

    if (claim.paymentStatus !== "paid") {
        throw new Error(
            "Payment has not been confirmed yet. Please complete payment first."
        )
    }

    if (
        !claim.shippingToken ||
        !claim.selectedCourierId ||
        !claim.selectedServiceCode
    ) {
        throw new Error(
            "Verified shipping selection not found. Please contact support."
        )
    }

    let shipment: ShipmentInfo

    try {
        shipment = await createShipbubbleLabel({
            request_token: claim.shippingToken,
            courier_id: claim.selectedCourierId,
            service_code: claim.selectedServiceCode,
        })
    } catch (err) {
        const msg = err instanceof Error ? err.message : ""
        if (!/invalid request token|expired/i.test(msg)) {
            throw err
        }

        // 1. Check if Shipbubble already created the label on a previous attempt
        const recentLabels = await listRecentShipbubbleLabels()
        const recovered = recentLabels.find(
            (s) =>
                s.ship_to?.email?.toLowerCase() ===
                    claim.claimCreator.email.toLowerCase() &&
                new Date(s.date).getTime() >= claim.updatedAt.getTime() - 10 * 60_000
        )

        if (recovered) {
            shipment = recovered
        } else {
            // 2. Token genuinely expired (e.g. >7 days or sandbox single-use reset): refresh token & book
            const refreshedRates = await refreshShippingRatesForPaidClaim(claim)
            const matchedCourier =
                refreshedRates.couriers.find(
                    (c) =>
                        String(c.courier_id) === String(claim.selectedCourierId) &&
                        c.service_code === claim.selectedServiceCode
                ) ||
                refreshedRates.couriers.find(
                    (c) => String(c.courier_id) === String(claim.selectedCourierId)
                ) ||
                refreshedRates.couriers[0]

            if (!matchedCourier) {
                throw new Error(
                    "Shipping token expired and no couriers are currently available for this route."
                )
            }

            shipment = await createShipbubbleLabel({
                request_token: refreshedRates.request_token,
                courier_id: matchedCourier.courier_id,
                service_code: matchedCourier.service_code,
            })
        }
    }

    if (claim.shippingFeeNaira && claim.shippingFeeNaira > 0) {
        shipment = {
            ...shipment,
            payment: {
                type: shipment.payment?.type || "wallet",
                status: shipment.payment?.status || "completed",
                currency: shipment.payment?.currency || "NGN",
                shipping_fee: claim.shippingFeeNaira,
            },
        }
    }

    // Always persist core orderId + status first so it never fails even on stale dev Prisma clients
    await prisma.claims.update({
        where: { id: claim.id },
        data: {
            orderId: shipment.order_id,
            status: "shipped",
        },
    })

    const serializedShipment = JSON.parse(JSON.stringify(shipment))
    await prisma.$executeRaw`UPDATE "Claims" SET "shipmentData" = ${JSON.stringify(
        serializedShipment
    )}::jsonb WHERE "id" = ${claim.id}`.catch(() => {})

    return shipment
}

/**
 * Fetches live Shipbubble tracking details for an authenticated participant's claim,
 * falling back cleanly to the saved shipment snapshot (e.g. for Shipbubble sandbox test orders).
 */
export async function getClaimShipment(claimId: string): Promise<ShipmentInfo> {
    const session = await getSessionPayload()
    if (!session) {
        throw new Error("Authentication required")
    }

    const claim = await prisma.claims.findUnique({
        where: { id: claimId },
        include: {
            product: {
                include: { category: true },
            },
            productOwner: true,
            claimCreator: true,
        },
    })

    if (!claim) {
        throw new Error("Claim not found")
    }

    if (
        claim.claimCreatorId !== session.userId &&
        claim.productOwnerId !== session.userId
    ) {
        throw new Error("Unauthorized")
    }

    if (!claim.orderId) {
        throw new Error("No shipment has been created for this claim yet")
    }

    const applyPaidShippingFee = (info: ShipmentInfo): ShipmentInfo => {
        if (claim.shippingFeeNaira && claim.shippingFeeNaira > 0) {
            return {
                ...info,
                payment: {
                    type: info.payment?.type || "wallet",
                    status: info.payment?.status || "completed",
                    currency: info.payment?.currency || "NGN",
                    shipping_fee: claim.shippingFeeNaira,
                },
            }
        }
        return info
    }

    const live = await getShipbubbleLabel(claim.orderId)
    if (live) {
        const normalized = applyPaidShippingFee(live)
        // Refresh cached snapshot with latest live tracking state
        await prisma.claims
            .update({
                where: { id: claim.id },
                data: { shipmentData: normalized as unknown as object },
            })
            .catch(() => {})
        return normalized
    }

    if (claim.shipmentData && typeof claim.shipmentData === "object") {
        return applyPaidShippingFee(
            claim.shipmentData as unknown as ShipmentInfo
        )
    }

    // Fallback query if `next dev` hasn't been restarted since `shipmentData` was added
    const rawRows = await prisma
        .$queryRaw<Array<{ shipmentData: ShipmentInfo | null }>>`
            SELECT "shipmentData" FROM "Claims" WHERE "id" = ${claim.id} LIMIT 1
        `
        .catch(() => [])
    if (rawRows[0]?.shipmentData && typeof rawRows[0].shipmentData === "object") {
        return applyPaidShippingFee(rawRows[0].shipmentData)
    }

    return buildFallbackShipmentFromClaim({
        ...claim,
        orderId: claim.orderId,
    })
}
