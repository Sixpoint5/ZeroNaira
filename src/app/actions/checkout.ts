"use server"

const BASE_URL = "https://api.shipbubble.com/v1";

// ─── Category mapping (your slugs → Shipbubble category_id) ──────────────────

const SHIPBUBBLE_CATEGORY_MAP: Record<string, number> = {
  "electronics": 77179563,
  "fashion-wears": 74794423,
  "health-beauty": 99652979,
  "home-garden": 25590994,
  "automotive": 67008831,
  "sports-outdoors": 20754594,
  "toys-games": 20754594,
  "books": 20754594,
  "other": 20754594,
};

// ─── Types ────────────────────────────────────────────────────────────────────

type ShipmentStatus = "pending" | "picked_up" | "in_transit" | "completed" | "cancelled";

interface ShipmentInfo {
  order_id: string;
  status: ShipmentStatus;
  courier: {
    name: string;
    email: string;
    phone: string;
    tracking_code: string;
    tracking_message: string | null;
    rider_info: null | {
      name: string;
      phone: string;
    };
  };
  ship_from: {
    name: string;
    phone: string;
    email: string;
    address: string;
    latitude: number;
    longitude: number;
  };
  ship_to: {
    name: string;
    phone: string;
    email: string;
    address: string;
    latitude: number;
    longitude: number;
  };
  package_status: Array<{
    status: string;
    datetime: string;
  }>;
  events: Array<{
    status: string;
    datetime: string;
    description?: string;
  }>;
  tracking_url: string;
  waybill_document: string | null;
  dropoff_station: { name: string; address: string; phone: string } | null;
  pickup_station: { name: string; address: string; phone: string } | null;
  date: string;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

async function shipbubbleFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const apiKey = process.env.SHIPBUBBLE_API_KEY;
  if (!apiKey) throw new Error("SHIPBUBBLE_API_KEY is not set");

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...options.headers,
    },
  });

  const json = await res.json();

  if (!res.ok || json.status === "failed") {
    throw new Error(
      json.message ?? `Shipbubble API error: ${res.status} ${res.statusText}`
    );
  }

  return json.data as T;
}

// ─── Actions ──────────────────────────────────────────────────────────────────

/**
 * Fetch all Shipbubble package categories.
 * Cache for 24hrs — these rarely change.
 */
export async function getShipbubbleCategories() {
  const res = await fetch(`${BASE_URL}/shipping/labels/categories`, {
    headers: {
      Authorization: `Bearer ${process.env.SHIPBUBBLE_API_KEY}`,
    },
    next: { revalidate: 86400 },
  });

  const json = await res.json();
  return json.data;
}

/**
 * Resolve your app's category slug to a Shipbubble category_id.
 * Falls back to "Light weight items" (20754594) if no match found.
 */
export async function resolveShipbubbleCategoryId(yourCategorySlug: string) {
  return SHIPBUBBLE_CATEGORY_MAP[yourCategorySlug] ?? 20754594;
}

/**
 * Validate a sender or receiver address.
 * Returns an address_code to be used in getRates().
 * Note: costs NGN 5 per validation after the first 50 free credits.
 */
export async function validateAddress(params: {
  name: string;
  email: string;
  phone: string;
  address: string;
  latitude?: number;
  longitude?: number;
}) {
  return shipbubbleFetch<{
    name: string;
    email: string;
    phone: string;
    formatted_address: string;
    country: string;
    country_code: string;
    city: string;
    city_code: string;
    state: string;
    state_code: string;
    postal_code: string;
    latitude: number;
    longitude: number;
    address_code: number;
  }>("/shipping/address/validate", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

/**
 * Fetch available shipping rates for a shipment.
 * Returns a request_token (valid for 7 days) and a list of courier options.
 * Note: rates requested after 6PM (GMT+1) are scheduled for the next day.
 */
export async function getShippingRates(params: {
  sender_address_code: number;
  reciever_address_code: number;
  pickup_date: string;
  category_id: number;
  package_items: Array<{
    name: string;
    description: string;
    unit_weight: number;
    unit_amount: number;
    quantity: number;
  }>;
  package_dimension: {
    length: number;
    width: number;
    height: number;
  };
  service_type?: "pickup" | "dropoff";
  delivery_instructions?: string;
}) {
  return shipbubbleFetch<{
    request_token: string;
    couriers: Array<{
      courier_id: string | number;
      courier_name: string;
      courier_image: string;
      service_code: string;
      service_type: "pickup" | "dropoff";
      waybill: boolean;
      on_demand: boolean;
      is_cod_available: boolean;
      cod_remit_days: number;
      tracking_level: number;
      ratings: number;
      pickup_eta: string;
      pickup_eta_time: string;
      delivery_eta: string;
      delivery_eta_time: string;
      currency: string;
      vat: number;
      rate_card_amount: number;
      total: number;
      discount: {
        percentage: number;
        symbol: string;
        discounted: number;
      };
      insurance: {
        code: string;
        fee: number;
      };
      dropoff_station: {
        name: string;
        address: string;
        phone: string;
      } | null;
      pickup_station: {
        name: string;
        address: string;
        phone: string;
      } | null;
      tracking: {
        bars: number;
        label: string;
      };
    }>;
    fastest_courier: any;
    cheapest_courier: any;
    checkout_data: {
      ship_from: { name: string; phone: string; email: string; address: string };
      ship_to: { name: string; phone: string; email: string; address: string };
      currency: string;
      package_amount: number;
      package_weight: number;
      pickup_date: string;
    };
  }>("/shipping/fetch_rates", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

/**
 * Create a shipment (book a courier).
 * Uses the request_token from getShippingRates() and the courier the user selected.
 * Returns order_id, tracking_url, and shipment details.
 */
export async function createShipment(params: {
  request_token: string;
  service_code: string;
  courier_id: string | number;
  insurance_code?: string;
  is_cod_label?: boolean;
}) {
  return shipbubbleFetch<{
    order_id: string;
    status: ShipmentStatus;
    courier: {
      name: string;
      email: string;
      phone: string;
    };
    ship_from: {
      name: string;
      phone: string;
      email: string;
      address: string;
      latitude: number;
      longitude: number;
    };
    ship_to: {
      name: string;
      phone: string;
      email: string;
      address: string;
      latitude: number;
      longitude: number;
    };
    payment: {
      shipping_fee: number;
      type: string;
      status: string;
      currency: string;
    };
    items: Array<{
      name: string;
      description: string;
      weight: number;
      amount: string;
      quantity: string;
      total: number;
    }>;
    tracking_url: string;
    waybill_document?: string | null;
    date: string;
  }>("/shipping/labels", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

/**
 * Get a single shipment by order_id.
 * Use this to check the current status of a specific order.
 */
export async function getShipment(orderId: string): Promise<ShipmentInfo> {
  const data = await shipbubbleFetch<{ results: ShipmentInfo[] }>(
    `/shipping/labels/list/${orderId}`
  );
  const shipment = data.results?.[0];
  if (!shipment) throw new Error(`Shipment not found: ${orderId}`);
  return shipment;
}

/**
 * Get multiple shipments by order_ids (max 50).
 * Useful for a dashboard or order list page.
 */
export async function getShipments(orderIds: string[]): Promise<ShipmentInfo[]> {
  if (orderIds.length === 0) return [];
  if (orderIds.length > 50) throw new Error("Maximum of 50 order IDs per request");

  const data = await shipbubbleFetch<{ results: ShipmentInfo[] }>(
    `/shipping/labels/list/${orderIds.join(",")}`
  );
  return data.results ?? [];
}

/**
 * Get all shipments on your Shipbubble integration (paginated).
 * Useful for an admin overview.
 */
export async function getAllShipments(): Promise<ShipmentInfo[]> {
  const data = await shipbubbleFetch<{ results: ShipmentInfo[] }>(
    "/shipping/labels"
  );
  return data.results ?? [];
}

/**
 * Full shipping flow in one call.
 * Validates both addresses, fetches rates, and returns them for the user to pick a courier.
 * Call createShipment() separately once the user selects a courier.
 */
export async function initiateShipping({
  sender,
  receiver,
  categorySlug,
  pickup_date,
  package_items,
  package_dimension,
  service_type,
  delivery_instructions,
}: {
  sender: {
    name: string;
    email: string;
    phone: string;
    address: string;
    latitude?: number;
    longitude?: number;
  };
  receiver: {
    name: string;
    email: string;
    phone: string;
    address: string;
    latitude?: number;
    longitude?: number;
  };
  categorySlug: string;
  pickup_date: string;
  package_items: Array<{
    name: string;
    description: string;
    unit_weight: number;
    unit_amount: number;
    quantity: number;
  }>;
  package_dimension: {
    length: number;
    width: number;
    height: number;
  };
  service_type?: "pickup" | "dropoff";
  delivery_instructions?: string;
}) {
  const [senderAddress, receiverAddress] = await Promise.all([
    validateAddress(sender),
    validateAddress(receiver),
  ]);

  const category_id = await resolveShipbubbleCategoryId(categorySlug);

  return getShippingRates({
    sender_address_code: senderAddress.address_code,
    reciever_address_code: receiverAddress.address_code,
    pickup_date,
    category_id,
    package_items,
    package_dimension,
    service_type,
    delivery_instructions,
  });
}