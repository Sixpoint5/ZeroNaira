"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useAuth, useToast } from "@/contexts"
import { getClaimById, updateClaimOrderId, updateClaimStatus } from "@/app/actions/product"
import { createShipment, getShipment } from "@/app/actions/checkout"
import Image from "next/image"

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

export default function ShipmentPage() {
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
            router.push("/login")
            return
        }

        const fetchClaimAndShipment = async () => {
            try {
                // Fetch claim data
                const claimData = await getClaimById(claimId)
                if (!claimData.success || !claimData.claim) {
                    setError("Failed to load claim details")
                    toast.error("Failed to load claim details")
                    setLoading(false)
                    return
                }

                setClaim(claimData.claim)

                // If claim already has an order ID, fetch the shipment from Shipbubble
                if ((claimData.claim as any).orderId) {
                    try {
                        const shipmentData = await getShipment((claimData.claim as any).orderId)
                        setShipment(shipmentData as ShipmentInfo)
                        setShipmentFetchError(null)

                        // If shipment is completed, update claim status
                        if (shipmentData.status === "completed" && claimData.claim.status !== "completed") {
                            try {
                                await updateClaimStatus(claimId, "completed")
                                // Update local claim state
                                setClaim(prev => prev ? { ...prev, status: "completed" } : null)
                            } catch (err) {
                                console.error("Error updating claim status:", err)
                                // Don't show error to user, shipment is still displayed
                            }
                        }
                    } catch (err) {
                        console.error("Error fetching shipment:", err)
                        setShipmentFetchError("We are having some issues fetching the shipment")
                        // Don't set error here, just continue - show the error message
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

        setCreatingShipment(true)

        try {
            // Get the stored request token and courier info from session storage
            const storedData = sessionStorage.getItem(`checkout_${claimId}`)
            if (!storedData) {
                toast.error("Shipment data not found. Please go back to checkout.")
                setError("Shipment data not found. Please go back to checkout.")
                setCreatingShipment(false)
                return
            }

            const { requestToken, selectedCourier } = JSON.parse(storedData)

            if (!requestToken || !selectedCourier) {
                toast.error("Missing shipment information")
                setError("Missing shipment information")
                setCreatingShipment(false)
                return
            }

            // Create the shipment
            const result = await createShipment({
                request_token: requestToken,
                service_code: selectedCourier.service_code,
                courier_id: selectedCourier.courier_id,
            })

            // Update claim with order ID
            const updateResult = await updateClaimOrderId(claimId, result.order_id)
            if (!updateResult.success) {
                toast.error("Shipment created but failed to save order ID")
                console.error("Failed to update claim:", updateResult.error)
            }

            setShipment(result)
            toast.success("Shipment created successfully!")

            // Clear session storage
            sessionStorage.removeItem(`checkout_${claimId}`)
        } catch (err) {
            console.error("Error creating shipment:", err)
            const errorMessage = err instanceof Error ? err.message : "Failed to create shipment"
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
            <div className="min-h-screen bg-white p-6">
                <div className="max-w-2xl mx-auto">
                    <div className="text-center py-12">
                        <h1 className="text-2xl font-bold mb-4 text-red-600 font-dm-mono">Error</h1>
                        <p className="text-gray-600 mb-6 font-dm-mono">{error}</p>
                        <button
                            onClick={() => router.back()}
                            className="px-6 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors font-dm-mono"
                        >
                            Go Back
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-white p-6">
            <div className="max-w-2xl mx-auto">
                <h1 className="text-3xl font-bold mb-8 font-dm-mono">Shipment</h1>

                {/* If claim has orderId but we have a fetch error */}
                {claim && (claim as any).orderId && shipmentFetchError && !shipment && (
                    <div className="space-y-6">
                        <div className="border-2 border-red-200 bg-red-50 rounded-lg p-6">
                            <div className="flex items-start gap-4">
                                <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                                    <svg
                                        className="w-5 h-5 text-white"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M6 18L18 6M6 6l12 12"
                                        />
                                    </svg>
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-red-900 font-dm-mono">Error Loading Shipment</h2>
                                    <p className="text-red-800 text-sm font-dm-mono mt-1">
                                        {shipmentFetchError}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <button
                                onClick={() => router.push("/profile/myStuff")}
                                className="flex-1 bg-black text-white py-3 rounded-lg font-bold hover:bg-gray-800 transition-colors font-dm-mono"
                            >
                                Back to Orders
                            </button>
                            <button
                                onClick={() => window.location.reload()}
                                className="flex-1 border-2 border-black text-black py-3 rounded-lg font-bold hover:bg-gray-50 transition-colors font-dm-mono"
                            >
                                Try Again
                            </button>
                        </div>
                    </div>
                )}

                {/* If shipment exists, show tracking view */}
                {shipment && (
                    <div className="space-y-6">
                        <div className="border-2 border-green-200 bg-green-50 rounded-lg p-6">
                            <div className="flex items-start gap-4">
                                <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                                    <svg
                                        className="w-5 h-5 text-white"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-green-900 font-dm-mono">Shipment Created Successfully!</h2>
                                    <p className="text-green-800 text-sm font-dm-mono mt-1">
                                        Your shipment has been created and is ready for pickup.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Shipment Details */}
                        <div className="border-2 border-gray-200 rounded-lg p-6">
                            <h2 className="text-xl font-bold mb-4 font-dm-mono">Shipment Details</h2>
                            <div className="space-y-4">
                                <div>
                                    <p className="text-sm text-gray-600 font-dm-mono">Order ID</p>
                                    <p className="font-bold font-dm-mono text-lg">{shipment.order_id}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600 font-dm-mono">Status</p>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className={`inline-block w-3 h-3 rounded-full ${
                                            shipment.status === "completed" ? "bg-green-600" :
                                            shipment.status === "in_transit" ? "bg-blue-600" :
                                            shipment.status === "picked_up" ? "bg-yellow-600" :
                                            "bg-gray-400"
                                        }`}></span>
                                        <p className="font-bold font-dm-mono capitalize">{shipment.status.replace("_", " ")}</p>
                                    </div>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600 font-dm-mono">Courier</p>
                                    <p className="font-bold font-dm-mono">{shipment.courier.name}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600 font-dm-mono">Shipping Fee</p>
                                    <p className="font-bold font-dm-mono">₦{shipment.payment?.shipping_fee.toLocaleString() || "N/A"}</p>
                                </div>
                                {shipment.courier.tracking_code && (
                                    <div>
                                        <p className="text-sm text-gray-600 font-dm-mono">Tracking Code</p>
                                        <p className="font-bold font-dm-mono">{shipment.courier.tracking_code}</p>
                                    </div>
                                )}
                                {shipment.courier.rider_info && (
                                    <div>
                                        <p className="text-sm text-gray-600 font-dm-mono">Rider</p>
                                        <p className="font-bold font-dm-mono">{shipment.courier.rider_info.name}</p>
                                        <p className="text-sm font-dm-mono">{shipment.courier.rider_info.phone}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-4">
                            <button
                                onClick={() => router.push("/profile/myStuff")}
                                className="flex-1 bg-black text-white py-3 rounded-lg font-bold hover:bg-gray-800 transition-colors font-dm-mono"
                            >
                                Back to Orders
                            </button>
                            {shipment.tracking_url && (
                                <button
                                    onClick={() => window.open(shipment.tracking_url, "_blank")}
                                    className="flex-1 border-2 border-black text-black py-3 rounded-lg font-bold hover:bg-gray-50 transition-colors font-dm-mono"
                                >
                                    Track Shipment
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* If no shipment and no error, show create shipment form */}
                {!shipment && !shipmentFetchError && (
                    <div className="space-y-6">
                        {/* Payment Confirmation */}
                        {reference && (
                            <div className="border-2 border-green-200 bg-green-50 rounded-lg p-6">
                                <div className="flex items-start gap-4">
                                    <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                                        <svg
                                            className="w-5 h-5 text-white"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M5 13l4 4L19 7"
                                            />
                                        </svg>
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-bold text-green-900 font-dm-mono">Payment Confirmed</h2>
                                        <p className="text-green-800 text-sm font-dm-mono mt-1">
                                            Your payment has been successfully verified. Reference: {reference}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Claim Details */}
                        {claim && (
                            <div className="border-2 border-gray-200 rounded-lg p-6">
                                <h2 className="text-xl font-bold mb-4 font-dm-mono">Order Details</h2>
                                <div className="space-y-3">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600 font-dm-mono">Product:</span>
                                        <span className="font-bold font-dm-mono">{claim.product.name}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600 font-dm-mono">From:</span>
                                        <span className="font-bold font-dm-mono">
                                            {claim.productOwner.firstname} {claim.productOwner.lastname}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600 font-dm-mono">To:</span>
                                        <span className="font-bold font-dm-mono">
                                            {claim.claimCreator.firstname} {claim.claimCreator.lastname}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600 font-dm-mono">Delivery Address:</span>
                                        <span className="font-bold font-dm-mono text-right">
                                            {claim.claimCreator.address}, {claim.claimCreator.city}, {claim.claimCreator.state}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Create Shipment Button */}
                        <div className="bg-gray-50 border-2 border-gray-200 rounded-lg p-6">
                            <h2 className="text-lg font-bold mb-4 font-dm-mono">Ready to Ship?</h2>
                            <p className="text-gray-600 mb-6 font-dm-mono text-sm">
                                Click the button below to create the shipment with your selected courier. A tracking number will be generated.
                            </p>
                            <button
                                onClick={handleCreateShipment}
                                disabled={creatingShipment}
                                className="w-full bg-black text-white py-3 rounded-lg font-bold hover:bg-gray-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed font-dm-mono"
                            >
                                {creatingShipment ? "Creating Shipment..." : "Create Shipment"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
