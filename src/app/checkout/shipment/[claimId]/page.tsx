"use client"

import { Suspense, useEffect, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useAuth, useToast } from "@/contexts"
import { getClaimById, updateClaimStatus } from "@/app/actions/product"
import { createClaimShipment, getClaimShipment } from "@/app/actions/checkout"

interface ShipmentInfo {
    order_id: string
    status: "pending" | "picked_up" | "in_transit" | "completed" | "cancelled"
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
    items?: Array<{
        name: string
        description: string
        weight: number
        amount: string
        quantity: string
        total: number
    }>
    tracking_url: string
    waybill_document?: string | null
    date: string
}

interface ClaimData {
    id: string
    note: string
    price: number | null
    status: string
    orderId?: string | null
    paymentStatus?: string | null
    shippingFeeNaira?: number | null
    product: {
        id: string
        name: string
        category: {
            slug: string
        }
    }
    claimCreator: {
        id: string
        email: string
        firstname: string | null
        lastname: string | null
        phone: string | null
        address: string | null
        city: string | null
        state: string | null
        country: string | null
    }
    productOwner: {
        id: string
        email: string
        firstname: string | null
        lastname: string | null
        phone: string | null
        address: string | null
        city: string | null
        state: string | null
        country: string | null
    }
}

function ShipmentContent() {
    const params = useParams()
    const searchParams = useSearchParams()
    const router = useRouter()
    const toast = useToast()
    const { isLoggedIn, isLoading } = useAuth()

    const [loading, setLoading] = useState(true)
    const [claim, setClaim] = useState<ClaimData | null>(null)
    const [shipment, setShipment] = useState<ShipmentInfo | null>(null)
    const [creatingShipment, setCreatingShipment] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [shipmentFetchError, setShipmentFetchError] = useState<string | null>(null)

    const reference = searchParams.get("reference")
    const claimId = params.claimId as string

    useEffect(() => {
        if (isLoading) return
        if (!isLoggedIn) {
            router.push("/auth/login")
            return
        }

        const fetchClaimAndShipment = async () => {
            try {
                const claimData = await getClaimById(claimId)
                if (!claimData.success || !claimData.claim) {
                    setError("Failed to load claim details")
                    toast.error("Failed to load claim details")
                    setLoading(false)
                    return
                }

                setClaim(claimData.claim)

                if (claimData.claim.orderId) {
                    try {
                        const shipmentData = await getClaimShipment(claimId)
                        setShipment(shipmentData as ShipmentInfo)
                        setShipmentFetchError(null)

                        if (
                            shipmentData.status === "completed" &&
                            claimData.claim.status !== "completed"
                        ) {
                            try {
                                await updateClaimStatus(claimId, "completed")
                                setClaim((prev) =>
                                    prev ? { ...prev, status: "completed" } : null
                                )
                            } catch (err) {
                                console.error("Error updating claim status:", err)
                            }
                        }
                    } catch (err) {
                        console.error("Error fetching shipment:", err)
                        setShipmentFetchError(
                            "We are having some issues fetching the shipment"
                        )
                    }
                }
            } catch (err) {
                console.error("Error fetching claim:", err)
                setError("Failed to load claim details")
                toast.error("Failed to load claim details")
            } finally {
                setLoading(false)
            }
        }

        fetchClaimAndShipment()
    }, [isLoading, isLoggedIn, claimId, router, toast])

    const handleCreateShipment = async () => {
        if (!claim) {
            toast.error("Claim data not loaded")
            return
        }

        if (!claim.orderId && claim.paymentStatus !== "paid") {
            toast.error("Please complete payment before creating a shipment")
            router.push(`/checkout/${claimId}`)
            return
        }

        setCreatingShipment(true)

        try {
            const result = await createClaimShipment(claimId)
            setShipment(result)
            toast.success("Shipment created successfully!")
        } catch (err) {
            console.error("Error creating shipment:", err)
            const errorMessage =
                err instanceof Error ? err.message : "Failed to create shipment"
            setError(errorMessage)
            toast.error(errorMessage)
        } finally {
            setCreatingShipment(false)
        }
    }

    if (isLoading || loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING...</p>
            </div>
        )
    }

    if (error && !claim) {
        return (
            <div className="min-h-screen bg-white text-black px-6 md:px-10 py-10">
                <div className="max-w-2xl mx-auto">
                    <div className="border border-[#E5E5E5] p-8 text-center">
                        <h1 className="font-400 text-xl mb-3 text-red-600 font-dm-mono">
                            ERROR
                        </h1>
                        <p className="font-400 text-sm text-[#666] mb-6 font-dm-mono">
                            {error}
                        </p>
                        <button
                            onClick={() => router.push("/profile/myStuff?tab=claims")}
                            className="px-6 py-3 bg-black text-white font-dm-mono font-400 text-xs hover:bg-[#333] transition-colors cursor-pointer"
                        >
                            BACK TO CLAIMS
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-white text-black px-6 md:px-10 py-10">
            <div className="max-w-2xl mx-auto">
                <div className="flex items-center justify-between mb-10">
                    <h1 className="font-400 text-2xl text-black font-dm-mono">
                        SHIPMENT
                    </h1>
                    <button
                        onClick={() => router.push("/profile/myStuff?tab=claims")}
                        className="font-dm-mono font-400 text-sm text-[#A8A8A8] hover:text-black transition-colors cursor-pointer"
                    >
                        ← BACK TO CLAIMS
                    </button>
                </div>

                {/* Error fetching existing shipment */}
                {claim && claim.orderId && shipmentFetchError && !shipment && (
                    <div className="space-y-6">
                        <div className="border border-red-300 bg-red-50 p-6">
                            <p className="font-400 text-sm text-red-900 font-dm-mono">
                                ERROR LOADING SHIPMENT
                            </p>
                            <p className="font-400 text-xs text-red-700 font-dm-mono mt-1">
                                {shipmentFetchError}
                            </p>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => router.push("/profile/myStuff?tab=claims")}
                                className="flex-1 bg-black text-white py-3 font-dm-mono font-400 text-xs hover:bg-[#333] transition-colors cursor-pointer"
                            >
                                BACK TO CLAIMS
                            </button>
                            <button
                                onClick={() => window.location.reload()}
                                className="flex-1 bg-white border border-black text-black py-3 font-dm-mono font-400 text-xs hover:bg-[#f5f5f5] transition-colors cursor-pointer"
                            >
                                TRY AGAIN
                            </button>
                        </div>
                    </div>
                )}

                {/* Shipment tracking view */}
                {shipment && (
                    <div className="space-y-6">
                        <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-5">
                            <p className="font-400 text-sm text-black font-dm-mono">
                                SHIPMENT READY
                            </p>
                            <p className="font-400 text-xs text-[#666] font-dm-mono mt-1">
                                YOUR SHIPMENT HAS BEEN BOOKED AND IS SCHEDULED FOR PICKUP.
                            </p>
                        </div>

                        {/* Shipment Details */}
                        <div className="border border-[#E5E5E5] p-6">
                            <h2 className="font-400 text-base text-black border-b border-[#E5E5E5] pb-3 mb-5 font-dm-mono">
                                SHIPMENT DETAILS
                            </h2>
                            <div className="space-y-4 font-dm-mono">
                                <div className="flex justify-between items-baseline gap-4">
                                    <p className="text-xs text-[#A8A8A8]">ORDER ID</p>
                                    <p className="font-400 text-sm text-black">
                                        {shipment.order_id}
                                    </p>
                                </div>

                                <div className="flex justify-between items-center gap-4">
                                    <p className="text-xs text-[#A8A8A8]">STATUS</p>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`inline-block w-2 h-2 ${
                                                shipment.status === "completed"
                                                    ? "bg-green-600"
                                                    : shipment.status === "in_transit"
                                                    ? "bg-blue-600"
                                                    : shipment.status === "picked_up"
                                                    ? "bg-yellow-600"
                                                    : "bg-black"
                                            }`}
                                        />
                                        <p className="font-400 text-sm text-black uppercase">
                                            {shipment.status.replace("_", " ")}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex justify-between items-baseline gap-4">
                                    <p className="text-xs text-[#A8A8A8]">COURIER</p>
                                    <p className="font-400 text-sm text-black">
                                        {shipment.courier.name.toUpperCase()}
                                    </p>
                                </div>

                                <div className="flex justify-between items-baseline gap-4">
                                    <p className="text-xs text-[#A8A8A8]">SHIPPING FEE</p>
                                    <p className="font-400 text-sm text-black">
                                        {typeof (
                                            claim?.shippingFeeNaira ??
                                            shipment.payment?.shipping_fee
                                        ) === "number"
                                            ? `NGN ${(
                                                  claim?.shippingFeeNaira ??
                                                  shipment.payment!.shipping_fee
                                              ).toLocaleString()}`
                                            : "PAID"}
                                    </p>
                                </div>

                                {shipment.courier.tracking_code && (
                                    <div className="flex justify-between items-baseline gap-4">
                                        <p className="text-xs text-[#A8A8A8]">TRACKING CODE</p>
                                        <p className="font-400 text-sm text-black">
                                            {shipment.courier.tracking_code}
                                        </p>
                                    </div>
                                )}

                                {shipment.ship_to?.address && (
                                    <div className="pt-3 border-t border-[#E5E5E5]">
                                        <p className="text-xs text-[#A8A8A8] mb-1">
                                            DELIVERY ADDRESS
                                        </p>
                                        <p className="font-400 text-xs text-black">
                                            {shipment.ship_to.address.toUpperCase()}
                                        </p>
                                    </div>
                                )}

                                {shipment.courier.rider_info && (
                                    <div className="pt-3 border-t border-[#E5E5E5]">
                                        <p className="text-xs text-[#A8A8A8] mb-1">RIDER</p>
                                        <p className="font-400 text-sm text-black">
                                            {shipment.courier.rider_info.name}
                                        </p>
                                        <p className="font-400 text-xs text-[#666]">
                                            {shipment.courier.rider_info.phone}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-3">
                            <button
                                onClick={() => router.push("/profile/myStuff?tab=claims")}
                                className="flex-1 bg-black text-white py-3 font-dm-mono font-400 text-xs hover:bg-[#333] transition-colors cursor-pointer"
                            >
                                BACK TO CLAIMS
                            </button>
                            {shipment.tracking_url && (
                                <button
                                    onClick={() =>
                                        window.open(shipment.tracking_url, "_blank")
                                    }
                                    className="flex-1 bg-white border border-black text-black py-3 font-dm-mono font-400 text-xs hover:bg-[#f5f5f5] transition-colors cursor-pointer"
                                >
                                    TRACK SHIPMENT
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Create shipment view */}
                {!shipment && !shipmentFetchError && (
                    <div className="space-y-6">
                        {reference && (
                            <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-5">
                                <p className="font-400 text-sm text-black font-dm-mono">
                                    PAYMENT CONFIRMED
                                </p>
                                <p className="font-400 text-xs text-[#666] font-dm-mono mt-1">
                                    REFERENCE: {reference}
                                </p>
                            </div>
                        )}

                        {claim && (
                            <div className="border border-[#E5E5E5] p-6">
                                <h2 className="font-400 text-base text-black border-b border-[#E5E5E5] pb-3 mb-5 font-dm-mono">
                                    CLAIM DETAILS
                                </h2>
                                <div className="space-y-3 font-dm-mono text-sm">
                                    <div className="flex justify-between gap-4">
                                        <span className="text-xs text-[#A8A8A8]">ITEM</span>
                                        <span className="font-400 text-black">
                                            {claim.product.name.toUpperCase()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <span className="text-xs text-[#A8A8A8]">FROM</span>
                                        <span className="font-400 text-black">
                                            {`${claim.productOwner.firstname || ""} ${
                                                claim.productOwner.lastname || ""
                                            }`
                                                .trim()
                                                .toUpperCase()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <span className="text-xs text-[#A8A8A8]">TO</span>
                                        <span className="font-400 text-black">
                                            {`${claim.claimCreator.firstname || ""} ${
                                                claim.claimCreator.lastname || ""
                                            }`
                                                .trim()
                                                .toUpperCase()}
                                        </span>
                                    </div>
                                    <div className="pt-3 border-t border-[#E5E5E5]">
                                        <span className="block text-xs text-[#A8A8A8] mb-1">
                                            DELIVERY ADDRESS
                                        </span>
                                        <span className="font-400 text-xs text-black">
                                            {[
                                                claim.claimCreator.address,
                                                claim.claimCreator.city,
                                                claim.claimCreator.state,
                                            ]
                                                .filter(Boolean)
                                                .join(", ")
                                                .toUpperCase()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-6">
                            <h2 className="font-400 text-sm text-black mb-2 font-dm-mono">
                                READY TO SHIP
                            </h2>
                            <p className="font-400 text-xs text-[#666] mb-5 font-dm-mono">
                                CREATE YOUR SHIPMENT WITH THE SELECTED COURIER TO GENERATE A TRACKING NUMBER.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => router.push("/profile/myStuff?tab=claims")}
                                    className="flex-1 bg-white border border-black text-black py-3 font-dm-mono font-400 text-xs hover:bg-[#f5f5f5] transition-colors cursor-pointer"
                                >
                                    BACK TO CLAIMS
                                </button>
                                <button
                                    onClick={handleCreateShipment}
                                    disabled={creatingShipment}
                                    className="flex-1 bg-black text-white py-3 font-dm-mono font-400 text-xs hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {creatingShipment
                                        ? "CREATING SHIPMENT..."
                                        : "CREATE SHIPMENT"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default function ShipmentPage() {
    return (
        <Suspense
            fallback={
                <div className="flex items-center justify-center min-h-screen">
                    <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">
                        LOADING...
                    </p>
                </div>
            }
        >
            <ShipmentContent />
        </Suspense>
    )
}
