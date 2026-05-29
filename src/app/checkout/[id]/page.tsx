"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useAuth, useToast } from "@/contexts"
import { getClaimById } from "@/app/actions/product"
import { initiateShipping } from "@/app/actions/checkout"
import { initializeOrderPayment } from "@/app/actions/paystack"
import { koboToNaira } from "@/lib/currency"
import Image from "next/image"

// Types for shipping
interface PackageItem {
  name: string
  description: string
  unit_weight: number
  unit_amount: number
  quantity: number
}

interface PackageDimension {
  length: number
  width: number
  height: number
}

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
    paystackSubaccountCode: string | null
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
}

interface Claim {
    id: string
    note: string
    price: number | null
    status: string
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

export default function CheckoutPage(){
    const params = useParams()
    const router = useRouter()
    const toast = useToast()
    const { isLoggedIn, isLoading } = useAuth()
    const [loading, setLoading] = useState(true)
    const [claim, setClaim] = useState<Claim>()
    const [product, setProduct] = useState<Product>()
    const [productOwner, setProductOwner] = useState<ProductOwner>()
    const [claimCreator, setClaimCreator] = useState<ClaimCreator>()
    const [selectedCourier, setSelectedCourier] = useState<Courier | null>(null)
    const [initiatingShipping, setInitiatingShipping] = useState(false)
    const [requestToken, setRequestToken] = useState("")
    const [checkoutData, setCheckoutData] = useState<any>(null)
    const [shippingCouriers, setShippingCouriers] = useState<Courier[]>([])
    const [processingPayment, setProcessingPayment] = useState(false)

    const PLATFORM_FEE = 50 // ₦50 platform fee

    // Define handleInitiateShipping with useCallback to avoid recreating it on every render
    const handleInitiateShipping = useCallback(async () => {
        if (!claim || !product || !productOwner || !claimCreator) {
            toast.error("Missing claim or product information")
            return
        }

        setInitiatingShipping(true)

        try {
            // Validate required address information
            if (!productOwner.phone || !productOwner.address || !productOwner.city || !productOwner.state || !productOwner.country) {
                toast.error("Product owner address information is incomplete")
                return
            }

            if (!claimCreator.phone || !claimCreator.address || !claimCreator.city || !claimCreator.state || !claimCreator.country) {
                toast.error("Claim creator address information is incomplete")
                return
            }

            // Build package items
            const packageItems: PackageItem[] = [
                {
                    name: product.name,
                    description: product.description || "Product item",
                    unit_weight: product.weight || 1,
                    unit_amount: claim.price || 1,
                    quantity: 1,
                }
            ]

            // Build package dimensions (in CM)
            const packageDimension: PackageDimension = {
                length: product.length || 10,
                width: product.width || 10,
                height: product.height || 10,
            }

            // Get today's date in yyyy-mm-dd format for pickup
            const today = new Date()
            const pickupDate = today.toISOString().split('T')[0]

            // Call initiateShipping with sender (product owner) and receiver (claim creator)
            const shippingRates = await initiateShipping({
                sender: {
                    name: `${productOwner.firstname || ''} ${productOwner.lastname || ''}`.trim(),
                    email: productOwner.email,
                    phone: productOwner.phone,
                    address: `${productOwner.address}, ${productOwner.city}, ${productOwner.state}, ${productOwner.country}`
                },
                receiver: {
                    name: `${claimCreator.firstname || ''} ${claimCreator.lastname || ''}`.trim(),
                    email: claimCreator.email,
                    phone: claimCreator.phone,
                    address: `${claimCreator.address}, ${claimCreator.city}, ${claimCreator.state}, ${claimCreator.country}`,
                },
                categorySlug: product.category.slug,
                pickup_date: pickupDate,
                package_items: packageItems,
                package_dimension: packageDimension,
                service_type: "pickup",
            })

            toast.success("Shipping rates fetched successfully")
            setShippingCouriers(shippingRates.couriers)
            setRequestToken(shippingRates.request_token)
            setCheckoutData(shippingRates.checkout_data)
            
            // Store request token in session storage for shipment page
            if (claim) {
                sessionStorage.setItem(`checkout_${claim.id}`, JSON.stringify({
                    requestToken: shippingRates.request_token,
                    checkoutData: shippingRates.checkout_data
                }))
            }

        } catch (error) {
            console.error("Error initiating shipping:", error)
            toast.error(error instanceof Error ? error.message : "Failed to initiate shipping")
        } finally {
            setInitiatingShipping(false)
        }
    }, [claim, product, productOwner, claimCreator, toast])

    // Fetch claim data on mount
    useEffect(()=>{
        if (isLoading) {
            return
        }
        if (!isLoggedIn) {
            router.push("/login")
            return
        }

        const fetchClaimInfo = async()=>{
            try{
                const data = await getClaimById(params.id as string);
                if(data.success){
                    setClaim(data.claim!)
                    setProduct(data.claim?.product)
                    setProductOwner(data.claim?.productOwner)
                    setClaimCreator(data.claim?.claimCreator)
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

    },[isLoading, isLoggedIn, params, router, toast])

    // Auto-initiate shipping when claim data is loaded
    useEffect(() => {
        if (!loading && claim && product && productOwner && claimCreator && shippingCouriers.length === 0) {
            handleInitiateShipping()
        }
    }, [])

    if (isLoading || loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING...</p>
            </div>
        )
    }

    const handleSelectCourier = (courier: Courier) => {
        setSelectedCourier(courier)
        // Store selected courier in session storage for shipment page
        if (claim) {
            const storedData = sessionStorage.getItem(`checkout_${claim.id}`)
            if (storedData) {
                const data = JSON.parse(storedData)
                sessionStorage.setItem(`checkout_${claim.id}`, JSON.stringify({
                    ...data,
                    selectedCourier: courier
                }))
            }
        }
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
            // Get the current origin for callback URL
            const origin = typeof window !== 'undefined' ? window.location.origin : ''
            const callbackUrl = `${origin}/checkout/callback`

            // Convert prices from kobo to Naira for the payment function
            // Use claim.price (the approved offer price) instead of product.price
            const productAmountNaira = claim.price ? koboToNaira(claim.price) || 0 : 0
            const shippingAmountNaira = selectedCourier.total // Shipbubble returns in Naira
            // const platformFeeNaira = PLATFORM_FEE

            // Initialize the payment
            const paymentResponse = await initializeOrderPayment({
                sellerId: productOwner.id,
                buyerEmail: claimCreator.email,
                claimId: claim.id,
                productAmountNaira,
                shippingAmountNaira: shippingAmountNaira, // Include platform fee in transaction charge
                callback_url: callbackUrl,
            })

            // Redirect to Paystack payment page
            if (paymentResponse.authorization_url) {
                window.location.href = paymentResponse.authorization_url
            } else {
                toast.error("Failed to initialize payment")
            }
        } catch (error) {
            console.error("Error initializing payment:", error)
            toast.error(error instanceof Error ? error.message : "Failed to initialize payment")
        } finally {
            setProcessingPayment(false)
        }
    }

    return(
        <div className="min-h-screen bg-white p-6">
            <div className="max-w-6xl mx-auto">
                <h1 className="text-3xl font-bold mb-8 font-dm-mono">Checkout</h1>

                {initiatingShipping && (
                    <div className="flex items-center justify-center py-12">
                        <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">FETCHING SHIPPING RATES...</p>
                    </div>
                )}

                {!initiatingShipping && shippingCouriers.length > 0 && (
                    <div>
                        <h2 className="text-2xl font-bold mb-6 font-dm-mono">Select a Courier</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {shippingCouriers.map((courier) => (
                                <div
                                    key={courier.courier_id}
                                    onClick={() => handleSelectCourier(courier)}
                                    className={`border-2 rounded-lg p-4 cursor-pointer transition-all ${
                                        selectedCourier?.courier_id === courier.courier_id
                                            ? 'border-black bg-gray-50'
                                            : 'border-gray-200 hover:border-gray-300'
                                    }`}
                                >
                                    {courier.courier_image && (
                                        <div className="mb-3 h-12 flex items-center">
                                            <Image
                                                src={courier.courier_image}
                                                alt={courier.courier_name}
                                                width={100}
                                                height={50}
                                                className="object-contain"
                                            />
                                        </div>
                                    )}
                                    <h3 className="font-bold text-lg mb-2 font-dm-mono">{courier.courier_name}</h3>
                                    <div className="space-y-2 text-sm">
                                        <p className="font-dm-mono"><span className="font-semibold font-dm-mono">Service:</span> {courier.service_type}</p>
                                        <p className="font-dm-mono"><span className="font-semibold font-dm-mono">Pickup:</span> {courier.pickup_eta}</p>
                                        <p className="font-dm-mono"><span className="font-semibold font-dm-mono">Delivery:</span> {courier.delivery_eta}</p>
                                        <p className="text-lg font-bold text-black mt-3 font-dm-mono">
                                            ₦{courier.total.toLocaleString()}
                                        </p>
                                        {courier.discount.percentage > 0 && (
                                            <p className="text-green-600 text-sm font-dm-mono">
                                                {courier.discount.percentage}% discount applied
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {selectedCourier && (
                            <div className="mt-8 p-6 bg-gray-50 rounded-lg">
                                <h3 className="text-xl font-bold mb-4 font-dm-mono">Selected Courier</h3>
                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div>
                                        <p className="text-sm text-gray-600 font-dm-mono">Courier</p>
                                        <p className="font-bold font-dm-mono">{selectedCourier.courier_name}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600 font-dm-mono">Total Cost</p>
                                        <p className="font-bold text-lg font-dm-mono">₦{selectedCourier.total.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600 font-dm-mono">Pickup ETA</p>
                                        <p className="font-bold font-dm-mono">{selectedCourier.pickup_eta}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600 font-dm-mono">Delivery ETA</p>
                                        <p className="font-bold font-dm-mono">{selectedCourier.delivery_eta}</p>
                                    </div>
                                </div>

                                {/* Price Breakdown */}
                                {calculatePriceBreakdown() && (
                                    <div className="mb-6 border-t border-gray-300 pt-6">
                                        <h4 className="text-lg font-bold mb-4 font-dm-mono">Price Breakdown</h4>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <span className="text-gray-700 font-dm-mono">Product Price:</span>
                                                <span className="font-bold font-dm-mono">₦{calculatePriceBreakdown()!.productAmount.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-gray-700 font-dm-mono">Delivery Fee:</span>
                                                <span className="font-bold font-dm-mono">₦{calculatePriceBreakdown()!.deliveryFee.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-gray-700 font-dm-mono">Platform Fee:</span>
                                                <span className="font-bold font-dm-mono">₦{calculatePriceBreakdown()!.platformFee.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between items-center border-t border-gray-300 pt-3 mt-3">
                                                <span className="text-lg font-bold font-dm-mono">Total Amount:</span>
                                                <span className="text-lg font-bold text-black font-dm-mono">₦{calculatePriceBreakdown()!.total.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <button
                                    onClick={handleProceedToPayment}
                                    disabled={processingPayment}
                                    className="w-full bg-black text-white py-3 rounded-lg font-bold hover:bg-gray-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed font-dm-mono"
                                >
                                    {processingPayment ? "Processing Payment..." : "Proceed to Payment"}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {!initiatingShipping && shippingCouriers.length === 0 && !loading && (
                    <div className="text-center py-12">
                        <p className="text-gray-600 mb-4 font-dm-mono">No couriers available for this shipment</p>
                        <button
                            onClick={() => handleInitiateShipping()}
                            className="px-6 py-2 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors font-dm-mono"
                        >
                            Try Again
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
