"use client"
import { Suspense, useState, useEffect } from "react"
import { useAuth } from "@/contexts"
import { getProductsByUserId, getUserClaims } from "@/app/actions/product"
import { useRouter, useSearchParams } from "next/navigation"
import { useToast } from "@/contexts"
import { koboToNaira } from "@/lib/currency"
import Image from "next/image"

interface Product {
    id: string
    name: string
    description: string | null
    price: number | null
    allowAnyPrice: boolean
    images: string[]
    mainImage: string | null
    quantity: number
    isAvailable: boolean
    category: {
        id: string
        name: string
        slug: string
    }
}

interface Claims {
    id: string
    note: string
    price: number | null
    status: string
    orderId: string | null
    paymentStatus?: string | null
    shippingFeeNaira?: number | null
    createdAt: Date
    updatedAt: Date
    productId: string
    product: Product
}

function MyStuffContent() {
    const searchParams = useSearchParams()
    const initialTab =
        searchParams.get("tab") === "claims" ? "claims" : "products"
    const [products, setProducts] = useState<Product[]>([])
    const [claims, setClaims] = useState<Claims[]>([])
    const [activeTab, setActiveTab] = useState<"products" | "claims">(initialTab)
    const [fetchingProduct, setFetchingProduct] = useState(false)
    const { isLoggedIn, isLoading } = useAuth()
    const toast = useToast()
    const router = useRouter()

    useEffect(() => {
        if (isLoading) {
            return
        }
        if (!isLoggedIn) {
            router.push("/auth/login")
            return
        }
        const fetchProductsAndClaims = async () => {
            try {
                setFetchingProduct(true)
                const result = await getProductsByUserId()
                if (result.success && result.products) {
                    setProducts(result.products)
                }

                const claimsResult = await getUserClaims()
                if (claimsResult.success && claimsResult.claims) {
                    setClaims(claimsResult.claims)
                }

            }
            catch (error) {
                toast.error("Error getting your products and claims")
                console.error("Error fetching products and claims:", error)
                router.push("/profile")
            }
            finally {
                setFetchingProduct(false)
            }
        }

        fetchProductsAndClaims()
    }, [isLoggedIn, isLoading, router, toast])


    if (isLoading || fetchingProduct) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING...</p>
            </div>
        )
    }


    const getStatusColor = (status: string) => {
        switch (status.toLowerCase()) {
            case "pending":
                return "bg-yellow-500"
            case "approved":
                return "bg-green-500"
            case "shipped":
                return "bg-blue-500"
            case "completed":
                return "bg-purple-500"
            case "rejected":
                return "bg-red-500"
            default:
                return "bg-gray-500"
        }
    }

    const formatDate = (date: Date) => {
        return new Date(date).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric"
        })
    }

    return (
        <div className="flex flex-col min-h-screen px-6 md:px-10 lg:px-20 xl:px-40 2xl:px-60 py-10">
            {/* Header */}
            <h1 className="font-400 text-2xl text-black font-dm-mono mb-10">MY STUFF</h1>

            {/* Tabs */}
            <div className="flex gap-6 mb-8 border-b border-[#E5E5E5]">
                <button
                    onClick={() => setActiveTab("products")}
                    className={`font-dm-mono text-sm pb-3 transition-all ${activeTab === "products"
                        ? "text-black border-b-2 border-black font-600"
                        : "text-[#A8A8A8] font-400"
                        }`}
                >
                    MY PRODUCTS ({products.length})
                </button>
                <button
                    onClick={() => setActiveTab("claims")}
                    className={`font-dm-mono text-sm pb-3 transition-all ${activeTab === "claims"
                        ? "text-black border-b-2 border-black font-600"
                        : "text-[#A8A8A8] font-400"
                        }`}
                >
                    MY CLAIMS ({claims.length})
                </button>
            </div>

            {/* Tab Content */}
            {activeTab === "products" ? (
                <div>
                    {products.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <p className="font-dm-mono text-sm text-[#A8A8A8] mb-4">
                                NO PRODUCTS YET
                            </p>
                            <button
                                onClick={() => router.push("/listItem")}
                                className="bg-black text-white px-6 py-3 font-dm-mono text-sm hover:bg-gray-800 transition-colors"
                            >
                                ADD YOUR FIRST PRODUCT
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((product) => (
                                <div
                                    key={product.id}
                                    className="flex flex-col w-full rounded-sm cursor-pointer hover:opacity-80 transition-opacity"
                                    onClick={() => router.push(`/profile/myStuff/${product.id}`)}
                                >
                                    <div className="bg-[#F0F0F0] flex flex-col items-center justify-center rounded-lg relative aspect-square">
                                        <p
                                            className={
                                                product.isAvailable
                                                    ? "opacity-0 py-4 top-0"
                                                    : "opacity-100 py-4 text-black font-dm-mono font-600 top-0"
                                            }
                                        >
                                            {product.isAvailable ? "AVAILABLE" : "UNAVAILABLE"}
                                        </p>
                                        <div className="relative w-11/12 h-11/12">
                                            <Image
                                                src={product.mainImage || product.images[0] || "/images/placeholder.svg"}
                                                alt={product.name}
                                                fill
                                                className="object-cover rounded"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <p
                                            className={
                                                product.isAvailable
                                                    ? "opacity-100 py-2 text-black font-dm-mono font-600"
                                                    : "opacity-30 py-2 text-black font-dm-mono font-600"
                                            }
                                        >
                                            {product.name.toUpperCase()}
                                        </p>
                                        <div className="flex gap-2">
                                            <p className="text-[#A8A8A8] font-dm-mono font-600">
                                                #{product.category.name.toUpperCase()}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                <div>
                    {claims.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <p className="font-dm-mono text-sm text-[#A8A8A8] mb-4">
                                NO CLAIMS YET
                            </p>
                            <button
                                onClick={() => router.push("/")}
                                className="bg-black text-white px-6 py-3 font-dm-mono text-sm hover:bg-gray-800 transition-colors"
                            >
                                BROWSE PRODUCTS
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-4">
                            {claims.map((claim) => (
                                <div
                                    key={claim.id}
                                    className="border border-[#E5E5E5] p-6 transition-colors"
                                >
                                    <div className="flex flex-col md:flex-row gap-6">
                                        {/* Product Image */}
                                        <div
                                            className="w-full md:w-32 h-32 bg-[#F0F0F0] rounded relative flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                                            onClick={() => router.push(`/product/${claim.productId}`)}
                                        >
                                            <Image
                                                src={claim.product.mainImage || claim.product.images[0] || "/images/placeholder.svg"}
                                                alt={claim.product.name}
                                                fill
                                                className="object-cover rounded"
                                            />
                                        </div>

                                        {/* Claim Details */}
                                        <div className="flex-1 flex flex-col gap-3">
                                            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2">
                                                <div>
                                                    <h3
                                                        className="font-dm-mono font-600 text-black text-lg cursor-pointer hover:underline"
                                                        onClick={() => router.push(`/product/${claim.productId}`)}
                                                    >
                                                        {claim.product.name.toUpperCase()}
                                                    </h3>
                                                    <p className="font-dm-mono text-sm text-[#A8A8A8]">
                                                        #{claim.product.category.name.toUpperCase()}
                                                    </p>
                                                </div>
                                                <div
                                                    className={`${
                                                        claim.status.toLowerCase() === "approved" &&
                                                        claim.paymentStatus === "paid"
                                                            ? "bg-black"
                                                            : getStatusColor(claim.status)
                                                    } px-3 py-1 rounded-full`}
                                                >
                                                    <p className="font-dm-mono text-xs text-white font-600">
                                                        {claim.status.toLowerCase() === "approved" &&
                                                        claim.paymentStatus === "paid"
                                                            ? "PAID"
                                                            : claim.status.toUpperCase()}
                                                    </p>
                                                </div>
                                            </div>

                                            {claim.note && (
                                                <div>
                                                    <p className="font-dm-mono text-xs text-[#A8A8A8] mb-1">
                                                        YOUR NOTE:
                                                    </p>
                                                    <p className="font-dm-mono text-sm text-black line-clamp-2">
                                                        {claim.note}
                                                    </p>
                                                </div>
                                            )}

                                            <div className="flex flex-wrap gap-4 text-sm font-dm-mono">
                                                {claim.price !== null && (
                                                    <p className="text-black">
                                                        OFFERED:{" "}
                                                        <span className="text-[#A8A8A8]">
                                                            NGN{" "}
                                                            {(
                                                                koboToNaira(
                                                                    claim.price
                                                                ) ?? 0
                                                            ).toLocaleString()}
                                                        </span>
                                                    </p>
                                                )}
                                                {typeof claim.shippingFeeNaira ===
                                                    "number" &&
                                                    claim.shippingFeeNaira > 0 && (
                                                        <p className="text-black">
                                                            SHIPPING:{" "}
                                                            <span className="text-[#A8A8A8]">
                                                                NGN{" "}
                                                                {claim.shippingFeeNaira.toLocaleString()}
                                                            </span>
                                                        </p>
                                                    )}
                                                <p className="text-black">
                                                    CLAIMED: <span className="text-[#A8A8A8]">{formatDate(claim.createdAt)}</span>
                                                </p>
                                            </div>

                                            {/* Checkout / Complete Shipment Button for Approved Claims */}
                                            {claim.status.toLowerCase() === "approved" && (
                                                <div className="mt-2">
                                                    {claim.paymentStatus === "paid" ? (
                                                        <button
                                                            onClick={() =>
                                                                router.push(
                                                                    `/checkout/shipment/${claim.id}`
                                                                )
                                                            }
                                                            className="px-6 bg-black text-white py-3 font-dm-mono font-400 text-xs cursor-pointer hover:bg-[#333] transition-colors"
                                                        >
                                                            COMPLETE SHIPMENT
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() =>
                                                                router.push(
                                                                    `/checkout/${claim.id}`
                                                                )
                                                            }
                                                            className="px-6 bg-black text-white py-3 font-dm-mono font-400 text-xs cursor-pointer hover:bg-[#333] transition-colors"
                                                        >
                                                            PROCEED TO CHECKOUT
                                                        </button>
                                                    )}
                                                </div>
                                            )}

                                            {/* View Shipment Button for Shipped Claims */}
                                            {claim.status.toLowerCase() === "shipped" && claim.orderId && (
                                                <div className="mt-2">
                                                    <button
                                                        onClick={() => router.push(`/checkout/shipment/${claim.id}`)}
                                                        className="px-6 bg-black text-white py-3 font-dm-mono font-400 text-xs cursor-pointer hover:bg-[#333] transition-colors"
                                                    >
                                                        VIEW SHIPMENT
                                                    </button>
                                                </div>
                                            )}

                                            {/* View Shipment Button for Completed Claims */}
                                            {claim.status.toLowerCase() === "completed" && claim.orderId && (
                                                <div className="mt-2">
                                                    <button
                                                        onClick={() => router.push(`/checkout/shipment/${claim.id}`)}
                                                        className="px-6 bg-black text-white py-3 font-dm-mono font-400 text-xs cursor-pointer hover:bg-[#333] transition-colors"
                                                    >
                                                        VIEW DELIVERY
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export default function MyStuffPage() {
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
            <MyStuffContent />
        </Suspense>
    )
}