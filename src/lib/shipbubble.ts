const BASE_URL = "https://api.shipbubble.com/v1"

const SHIPBUBBLE_CATEGORY_MAP: Record<string, number> = {
    electronics: 77179563,
    "fashion-wears": 74794423,
    clothing: 74794423,
    "health-beauty": 99652979,
    "home-garden": 25590994,
    automotive: 67008831,
    "sports-outdoors": 20754594,
    "toys-games": 20754594,
    books: 20754594,
    other: 20754594,
}

export type ShipmentStatus =
    | "pending"
    | "picked_up"
    | "in_transit"
    | "completed"
    | "cancelled"

export interface ShipmentInfo {
    order_id: string
    status: ShipmentStatus
    courier: {
        name: string
        email: string
        phone: string
        tracking_code?: string
        tracking_message?: string | null
        rider_info?: null | {
            name: string
            phone: string
        }
    }
    ship_from: {
        name: string
        phone: string
        email: string
        address: string
        latitude: number
        longitude: number
    }
    ship_to: {
        name: string
        phone: string
        email: string
        address: string
        latitude: number
        longitude: number
    }
    payment?: {
        shipping_fee: number
        type: string
        status: string
        currency: string
    }
    package_status?: Array<{
        status: string
        datetime: string
    }>
    events?: Array<{
        status: string
        datetime: string
        description?: string
    }>
    tracking_url: string
    waybill_document?: string | null
    dropoff_station?: { name: string; address: string; phone: string } | null
    pickup_station?: { name: string; address: string; phone: string } | null
    date: string
}

export interface StoredShippingQuote {
    courier_id: string
    service_code: string
    courier_name: string
    total: number
}

async function shipbubbleFetch<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {
    const apiKey = process.env.SHIPBUBBLE_API_KEY
    if (!apiKey) throw new Error("SHIPBUBBLE_API_KEY is not set")

    const res = await fetch(`${BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            ...options.headers,
        },
    })

    const json = await res.json()

    if (!res.ok || json.status === "failed") {
        throw new Error(
            json.message ??
                `Shipbubble API error: ${res.status} ${res.statusText}`
        )
    }

    return json.data as T
}

export function resolveShipbubbleCategoryId(yourCategorySlug: string): number {
    return SHIPBUBBLE_CATEGORY_MAP[yourCategorySlug] ?? 20754594
}

export async function validateShipbubbleAddress(params: {
    name: string
    email: string
    phone: string
    address: string
    latitude?: number
    longitude?: number
}) {
    return shipbubbleFetch<{
        name: string
        email: string
        phone: string
        formatted_address: string
        country: string
        country_code: string
        city: string
        city_code: string
        state: string
        state_code: string
        postal_code: string
        latitude: number
        longitude: number
        address_code: number
    }>("/shipping/address/validate", {
        method: "POST",
        body: JSON.stringify(params),
    })
}

export async function fetchShipbubbleRates(params: {
    sender_address_code: number
    reciever_address_code: number
    pickup_date: string
    category_id: number
    package_items: Array<{
        name: string
        description: string
        unit_weight: number
        unit_amount: number
        quantity: number
    }>
    package_dimension: {
        length: number
        width: number
        height: number
    }
    service_type?: "pickup" | "dropoff"
    delivery_instructions?: string
}) {
    return shipbubbleFetch<{
        request_token: string
        couriers: Array<{
            courier_id: string | number
            courier_name: string
            courier_image: string
            service_code: string
            service_type: "pickup" | "dropoff"
            waybill: boolean
            on_demand: boolean
            is_cod_available: boolean
            cod_remit_days: number
            tracking_level: number
            ratings: number
            pickup_eta: string
            pickup_eta_time: string
            delivery_eta: string
            delivery_eta_time: string
            currency: string
            vat: number
            rate_card_amount: number
            total: number
            discount: {
                percentage: number
                symbol: string
                discounted: number
            }
            insurance: {
                code: string
                fee: number
            }
            dropoff_station: {
                name: string
                address: string
                phone: string
            } | null
            pickup_station: {
                name: string
                address: string
                phone: string
            } | null
            tracking: {
                bars: number
                label: string
            }
        }>
        checkout_data: {
            ship_from: {
                name: string
                phone: string
                email: string
                address: string
            }
            ship_to: {
                name: string
                phone: string
                email: string
                address: string
            }
            currency: string
            package_amount: number
            package_weight: number
            pickup_date: string
        }
    }>("/shipping/fetch_rates", {
        method: "POST",
        body: JSON.stringify(params),
    })
}

export async function createShipbubbleLabel(params: {
    request_token: string
    service_code: string
    courier_id: string | number
    insurance_code?: string
    is_cod_label?: boolean
}) {
    return shipbubbleFetch<ShipmentInfo>("/shipping/labels", {
        method: "POST",
        body: JSON.stringify(params),
    })
}

/**
 * Attempts to fetch live label tracking from Shipbubble.
 * Returns `null` instead of throwing when a label isn't found in `/shipping/labels/list`
 * (e.g. Shipbubble `sb_sandbox_...` test orders are simulated and not persisted by Shipbubble).
 */
export async function getShipbubbleLabel(
    orderId: string
): Promise<ShipmentInfo | null> {
    try {
        const data = await shipbubbleFetch<
            | { results?: ShipmentInfo[] }
            | ShipmentInfo[]
            | ShipmentInfo
        >(`/shipping/labels/list/${encodeURIComponent(orderId)}`)

        if (Array.isArray(data)) {
            return data.find((s) => s.order_id === orderId) ?? data[0] ?? null
        }

        if (data && typeof data === "object") {
            if ("results" in data && Array.isArray(data.results)) {
                const match =
                    data.results.find((s) => s.order_id === orderId) ??
                    data.results[0]
                if (match) return match
            } else if ("order_id" in data && typeof data.order_id === "string") {
                return data as ShipmentInfo
            }
        }

        return null
    } catch {
        return null
    }
}

/**
 * Lists the most recent shipping labels on the Shipbubble integration
 * (used to recover an already-created label if a network/DB hiccup occurred right after booking).
 */
export async function listRecentShipbubbleLabels(): Promise<ShipmentInfo[]> {
    try {
        const data = await shipbubbleFetch<
            { results?: ShipmentInfo[] } | ShipmentInfo[]
        >("/shipping/labels")
        if (Array.isArray(data)) return data
        if (data && typeof data === "object" && Array.isArray(data.results)) {
            return data.results
        }
        return []
    } catch {
        return []
    }
}
