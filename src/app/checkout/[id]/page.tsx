"use client"

import { Suspense, useState, useEffect, useCallback, useRef } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useAuth, useToast } from "@/contexts"
import { getClaimById } from "@/app/actions/product"
import { initiateClaimShipping } from "@/app/actions/checkout"
import { initializeOrderPayment } from "@/app/actions/bachs"
import { koboToNaira } from "@/lib/currency"
import Image from "next/image"

// Types for shipping
interface Courier {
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
}

interface ClaimCreator {
    id: string
    email: string
    firstname: string | null
    lastname: string | null
    phone: string | null
    address: string | null
    city: string | null
    state: string | null
    country: string | null
    bankName: string | null
    accountNumber: string | null
    accountName: string | null
    bankCode: string | null
    bachsSubaccountCode: string | null
}

interface ProductOwner {
    id: string
    email: string
    firstname: string | null
    lastname: string | null
    phone: string | null
    address: string | null
    city: string | null
    state: string | null
    country: string | null
    bachsSubaccountCode?: string | null
}

interface Claim {
    id: string
    note: string
    price: number | null
    status: string
    orderId?: string | null
    paymentStatus?: string | null
    createdAt: Date
    updatedAt: Date
    productId: string
    claimCreatorId: string
    productOwnerId: string
    claimCreator: ClaimCreator
}

interface Product {
    id: string
    name: string
    description: string | null
    price: number | null
    allowAnyPrice: boolean
    images: string[]
    mainImage: string | null
    isAvailable: boolean
    weight?: number | null
    height?: number | null
    width?: number | null
    length?: number | null
    createdAt: Date
    updatedAt: Date
    category: {
        id: string
        name: string
        slug: string
    }
}

function CheckoutContent(){
    const params = useParams()
    const router = useRouter()
    const searchParams = useSearchParams()
    const toast = useToast()
    const { isLoggedIn, isLoading } = useAuth()
    const [loading, setLoading] = useState(true)
    const [claim, setClaim] = useState<Claim>()
    const [product, setProduct] = useState<Product>()
    const [productOwner, setProductOwner] = useState<ProductOwner>()
    const [claimCreator, setClaimCreator] = useState<ClaimCreator>()
    const [selectedCourier, setSelectedCourier] = useState<Courier | null>(null)
    const [initiatingShipping, setInitiatingShipping] = useState(false)
    const [shippingCouriers, setShippingCouriers] = useState<Courier[]>([])
    const [processingPayment, setProcessingPayment] = useState(false)
    const hasAutoInitiatedShippingRef = useRef(false)
    const hasShownCancelNoticeRef = useRef(false)

    const PLATFORM_FEE = 100 // ₦100 platform fee (₦50 Bachs fee + ₦50 ZeroNaira fee)

    useEffect(() => {
        if (
            !hasShownCancelNoticeRef.current &&
            searchParams.get("status") === "canceled"
        ) {
            hasShownCancelNoticeRef.current = true
            toast.info("Payment was canceled. Select a courier to try again.")
        }
    }, [searchParams, toast])

    const handleInitiateShipping = useCallback(async () => {
        if (!claim) {
            toast.error("Missing claim information")
            return
        }

        setInitiatingShipping(true)

        try {
            const shippingRates = await initiateClaimShipping(claim.id)
            toast.success("Shipping rates fetched successfully")
            setShippingCouriers(shippingRates.couriers)
        } catch (error) {
            console.error("Error initiating shipping:", error)
            toast.error(error instanceof Error ? error.message : "Failed to initiate shipping")
        } finally {
            setInitiatingShipping(false)
        }
    }, [claim, toast])

    // Fetch claim data on mount
    useEffect(()=>{
        if (isLoading) {
            return
        }
        if (!isLoggedIn) {
            router.push("/auth/login")
            return
        }

        const fetchClaimInfo = async()=>{
            try{
                const data = await getClaimById(params.id as string);
                if(data.success && data.claim){
                    if (
                        data.claim.paymentStatus === "paid" ||
                        data.claim.orderId
                    ) {
                        toast.info("Payment already confirmed — opening shipment setup")
                        router.replace(`/checkout/shipment/${data.claim.id}`)
                        return
                    }
                    setClaim(data.claim)
                    setProduct(data.claim.product)
                    setProductOwner(data.claim.productOwner)
                    setClaimCreator(data.claim.claimCreator)
                }
            }
            catch(error){
                console.error("Error fetching claim:", error)
                toast.error("Failed to load product")
                router.push("/profile/myStuff")
            }
            finally{
                setLoading(false)
            }
        }

        if(params.id){
            fetchClaimInfo()
        }

    },[isLoading, isLoggedIn, params.id, router, toast])

    // Auto-initiate shipping once claim data is loaded
    useEffect(() => {
        if (
            !loading &&
            !hasAutoInitiatedShippingRef.current &&
            claim &&
            product &&
            productOwner &&
            claimCreator
        ) {
            hasAutoInitiatedShippingRef.current = true
            handleInitiateShipping()
        }
    }, [loading, claim, product, productOwner, claimCreator, handleInitiateShipping])

    if (isLoading || loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING...</p>
            </div>
        )
    }

    const handleSelectCourier = (courier: Courier) => {
        setSelectedCourier(courier)
    }

    const calculatePriceBreakdown = () => {
        if (!claim || !selectedCourier) return null

        const productAmountNaira = claim.price ? koboToNaira(claim.price) || 0 : 0
        const deliveryFee = selectedCourier.total
        const platformFee = PLATFORM_FEE
        const total = productAmountNaira + deliveryFee + platformFee

        return {
            productAmount: productAmountNaira,
            deliveryFee,
            platformFee,
            total
        }
    }

    const handleProceedToPayment = async () => {
        if (!selectedCourier) {
            toast.error("Please select a courier")
            return
        }

        if (!claim || !product || !productOwner || !claimCreator) {
            toast.error("Missing claim or product information")
            return
        }

        setProcessingPayment(true)

        try {
            const origin = typeof window !== 'undefined' ? window.location.origin : ''

            // Initialize Bachs hosted checkout session using server-verified courier quote
            const paymentResponse = await initializeOrderPayment({
                claimId: claim.id,
                courierId: String(selectedCourier.courier_id),
                serviceCode: selectedCourier.service_code,
                callbackOrigin: origin,
            })

            if (paymentResponse.alreadyPaid && paymentResponse.redirect_url) {
                toast.success("Payment was already completed!")
                router.replace(paymentResponse.redirect_url)
                return
            }

            if (paymentResponse.checkout_url) {
                window.location.href = paymentResponse.checkout_url
            } else {
                toast.error("Failed to initialize payment")
                setProcessingPayment(false)
            }
        } catch (error) {
            console.error("Error initializing payment:", error)
            toast.error(error instanceof Error ? error.message : "Failed to initialize payment")
            setProcessingPayment(false)
        }
    }

    const breakdown = calculatePriceBreakdown()

    return(
        <div className="min-h-screen bg-white text-black px-6 md:px-10 py-10">
            <div className="max-w-5xl mx-auto">
                <div className="flex items-center justify-between mb-10">
                    <h1 className="font-400 text-2xl text-black font-dm-mono">
                        CHECKOUT
                    </h1>
                    <button
                        type="button"
                        onClick={() => router.push("/profile/myStuff?tab=claims")}
                        className="font-dm-mono font-400 text-sm text-[#A8A8A8] hover:text-black transition-colors cursor-pointer"
                    >
                        ← BACK TO CLAIMS
                    </button>
                </div>

                {initiatingShipping && (
                    <div className="flex items-center justify-center py-12">
                        <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">FETCHING SHIPPING RATES...</p>
                    </div>
                )}

                {!initiatingShipping && shippingCouriers.length > 0 && (
                    <div>
                        <h2 className="font-400 text-base mb-5 font-dm-mono text-black border-b border-[#E5E5E5] pb-2">
                            SELECT A COURIER
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {shippingCouriers.map((courier) => (
                                <div
                                    key={`${courier.courier_id}_${courier.service_code}`}
                                    onClick={() => handleSelectCourier(courier)}
                                    className={`border p-5 cursor-pointer transition-colors text-black ${
                                        selectedCourier?.courier_id === courier.courier_id &&
                                        selectedCourier?.service_code === courier.service_code
                                            ? 'border-black bg-[#FAFAFA]'
                                            : 'border-[#E5E5E5] hover:border-black bg-white'
                                    }`}
                                >
                                    {courier.courier_image && (
                                        <div className="mb-3 h-10 flex items-center">
                                            <Image
                                                src={courier.courier_image}
                                                alt={courier.courier_name}
                                                width={90}
                                                height={40}
                                                className="object-contain"
                                            />
                                        </div>
                                    )}
                                    <h3 className="font-400 text-base mb-3 font-dm-mono text-black">
                                        {courier.courier_name.toUpperCase()}
                                    </h3>
                                    <div className="space-y-1.5 text-xs text-black font-dm-mono">
                                        <p className="text-black">
                                            <span className="text-[#A8A8A8]">SERVICE:</span>{" "}
                                            {courier.service_type.toUpperCase()}
                                        </p>
                                        <p className="text-black">
                                            <span className="text-[#A8A8A8]">PICKUP:</span>{" "}
                                            {courier.pickup_eta.toUpperCase()}
                                        </p>
                                        <p className="text-black">
                                            <span className="text-[#A8A8A8]">DELIVERY:</span>{" "}
                                            {courier.delivery_eta.toUpperCase()}
                                        </p>
                                        <p className="text-base font-400 text-black pt-2">
                                            NGN {courier.total.toLocaleString()}
                                        </p>
                                        {courier.discount.percentage > 0 && (
                                            <p className="text-green-700 text-xs">
                                                {courier.discount.percentage}% DISCOUNT APPLIED
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {selectedCourier && (
                            <div className="mt-8 p-6 bg-[#FAFAFA] text-black border border-[#E5E5E5]">
                                <h3 className="font-400 text-base mb-4 font-dm-mono text-black border-b border-[#E5E5E5] pb-2">
                                    SELECTED COURIER
                                </h3>
                                <div className="grid grid-cols-2 gap-4 mb-6 font-dm-mono">
                                    <div>
                                        <p className="text-xs text-[#A8A8A8]">COURIER</p>
                                        <p className="font-400 text-sm text-black mt-0.5">
                                            {selectedCourier.courier_name.toUpperCase()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#A8A8A8]">DELIVERY COST</p>
                                        <p className="font-400 text-sm text-black mt-0.5">
                                            NGN {selectedCourier.total.toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#A8A8A8]">PICKUP ETA</p>
                                        <p className="font-400 text-sm text-black mt-0.5">
                                            {selectedCourier.pickup_eta.toUpperCase()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#A8A8A8]">DELIVERY ETA</p>
                                        <p className="font-400 text-sm text-black mt-0.5">
                                            {selectedCourier.delivery_eta.toUpperCase()}
                                        </p>
                                    </div>
                                </div>

                                {/* Price Breakdown */}
                                {breakdown && (
                                    <div className="mb-6 border-t border-[#E5E5E5] pt-5 font-dm-mono">
                                        <h4 className="font-400 text-sm mb-4 text-black">
                                            PRICE BREAKDOWN
                                        </h4>
                                        <div className="space-y-2.5 text-sm">
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs text-[#666]">PRODUCT PRICE</span>
                                                <span className="font-400 text-black">
                                                    NGN {breakdown.productAmount.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs text-[#666]">DELIVERY FEE</span>
                                                <span className="font-400 text-black">
                                                    NGN {breakdown.deliveryFee.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs text-[#666]">PLATFORM FEE</span>
                                                <span className="font-400 text-black">
                                                    NGN {breakdown.platformFee.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center border-t border-[#E5E5E5] pt-3 mt-3">
                                                <span className="text-sm font-400 text-black">TOTAL AMOUNT</span>
                                                <span className="text-base font-400 text-black">
                                                    NGN {breakdown.total.toLocaleString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={handleProceedToPayment}
                                    disabled={processingPayment}
                                    className="w-full bg-black text-white py-3 font-400 text-xs hover:bg-[#333] transition-colors disabled:bg-[#999] disabled:cursor-not-allowed font-dm-mono cursor-pointer"
                                >
                                    {processingPayment ? "REDIRECTING TO BACHS..." : "PROCEED TO PAYMENT"}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {!initiatingShipping && shippingCouriers.length === 0 && !loading && (
                    <div className="text-center py-12 border border-[#E5E5E5]">
                        <p className="text-[#666] text-sm mb-4 font-dm-mono">
                            NO COURIERS AVAILABLE FOR THIS SHIPMENT
                        </p>
                        <button
                            onClick={() => handleInitiateShipping()}
                            className="px-6 py-3 bg-black text-white font-400 text-xs hover:bg-[#333] transition-colors font-dm-mono cursor-pointer"
                        >
                            TRY AGAIN
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}

export default function CheckoutPage() {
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
            <CheckoutContent />
        </Suspense>
    )
}
