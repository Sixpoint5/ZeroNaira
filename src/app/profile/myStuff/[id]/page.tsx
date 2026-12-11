"use client"
import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useAuth, useToast } from "@/contexts"
import { getProductByIdForOwner, deleteProduct, updateClaimStatus } from "@/app/actions/product"
import { koboToNaira } from "@/lib/currency"
import Image from "next/image"

interface ClaimCreator {
    id: string
    email: string
    firstname: string | null
    lastname: string | null
    city: string | null
    state: string | null
    country: string | null
}

interface Claim {
    id: string
    note: string
    price: number | null
    status: string
    shippingFeeNaira?: number | null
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
    quantity: number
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
    claims: Claim[]
}

export default function ProductManagementPage() {
    const params = useParams()
    const router = useRouter()
    const toast = useToast()
    const { isLoggedIn, isLoading } = useAuth()
    const [product, setProduct] = useState<Product | null>(null)
    const [loading, setLoading] = useState(true)
    const [deleting, setDeleting] = useState(false)
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [selectedImage, setSelectedImage] = useState<string>("")

    useEffect(() => {
        if (isLoading) {
            return
        }
        if (!isLoggedIn) {
            router.push("/login")
            return
        }

        const fetchProduct = async () => {
            try {
                const result = await getProductByIdForOwner(params.id as string)
                if (result.success && result.product) {
                    setProduct(result.product)
                    setSelectedImage(result.product.mainImage || result.product.images[0] || "")
                } else {
                    toast.error(result.error || "Failed to load product")
                    router.push("/profile/myStuff")
                }
            } catch (error) {
                console.error("Error fetching product:", error)
                toast.error("Failed to load product")
                router.push("/profile/myStuff")
            } finally {
                setLoading(false)
            }
        }

        if (params.id) {
            fetchProduct()
        }
    }, [params.id, isLoggedIn, isLoading, router, toast])

    const handleDelete = async () => {
        if (!product) return

        setDeleting(true)
        try {
            const result = await deleteProduct(product.id)
            if (result.success) {
                toast.success("Product deleted successfully")
                router.push("/profile/myStuff")
            } else {
                toast.error(result.error || "Failed to delete product")
            }
        } catch (error) {
            console.error("Error deleting product:", error)
            toast.error("Failed to delete product")
        } finally {
            setDeleting(false)
            setShowDeleteConfirm(false)
        }
    }

    const getStatusColor = (status: string) => {
        switch (status.toLowerCase()) {
            case "pending":
                return "bg-yellow-500"
            case "approved":
                return "bg-green-500"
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

    if (isLoading || loading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING...</p>
            </div>
        )
    }

    if (!product) {
        return null
    }

    const handleUpdateClaimStatus = async (claimId: string, status: string) => {
        const result = await updateClaimStatus(claimId, status)
        if (result.success) {
            setProduct((prev) => {
                if (!prev) return prev
                const nextQuantity =
                    status === "approved"
                        ? Math.max(0, prev.quantity - 1)
                        : prev.quantity
                return {
                    ...prev,
                    quantity: nextQuantity,
                    isAvailable:
                        status === "approved" ? nextQuantity > 0 : prev.isAvailable,
                    claims: prev.claims.map((c) =>
                        c.id === claimId ? { ...c, status } : c
                    ),
                }
            })
            toast.success("Claim status updated successfully")
        } else {
            toast.error(result.error || "Failed to update claim status")
        }
    }

    return (
        <div className="flex flex-col min-h-screen px-6 md:px-10 lg:px-20 xl:px-40 2xl:px-60 py-10">
            {/* Header */}
            <div className="flex items-center justify-between mb-10">
                <h1 className="font-400 text-2xl text-black font-dm-mono">MANAGE PRODUCT</h1>
                <button
                    onClick={() => router.push("/profile/myStuff")}
                    className="font-dm-mono text-sm text-[#A8A8A8] hover:text-black transition-colors"
                >
                    ← BACK TO MY STUFF
                </button>
            </div>

            {/* Product Details Section */}
            <div className="flex flex-col lg:flex-row gap-10 mb-10 pb-10 border-b border-[#E5E5E5]">
                {/* Left Column - Images */}
                <div className="flex-1">
                    {/* Main Image */}
                    <div className="w-full aspect-square bg-[#E5E5E5] mb-5 rounded relative overflow-hidden">
                        {selectedImage && (
                            <Image
                                src={selectedImage}
                                alt={product.name}
                                fill
                                className="object-cover"
                            />
                        )}
                    </div>

                    {/* Thumbnail Images */}
                    <div className="flex gap-3">
                        <p className="font-400 text-sm text-black font-dm-mono mb-2">
                            PHOTOS {product.images.length}
                        </p>
                    </div>
                    <div className="flex gap-3 flex-wrap">
                        {product.images.map((image, index) => (
                            <div
                                key={index}
                                onClick={() => setSelectedImage(image)}
                                className={`w-20 h-20 bg-[#E5E5E5] rounded cursor-pointer relative overflow-hidden ${selectedImage === image ? "ring-2 ring-black" : ""
                                    }`}
                            >
                                <Image
                                    src={image}
                                    alt={`${product.name} ${index + 1}`}
                                    fill
                                    className="object-cover"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Column - Product Info */}
                <div className="flex-1 flex flex-col gap-6">
                    {/* Product Name */}
                    <div>
                        <h2 className="font-400 text-2xl text-black font-dm-mono mb-2">
                            {product.name.toUpperCase()}
                        </h2>
                        <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">
                            #{product.category.name.toUpperCase()}
                        </p>
                    </div>

                    {/* Price */}
                    <div>
                        <p className="font-400 text-3xl text-black font-dm-mono mb-2">
                            {product.allowAnyPrice
                                ? "NGN 0+"
                                : product.price
                                ? `NGN ${(koboToNaira(product.price) ?? 0).toLocaleString()}`
                                : "FREE"}
                        </p>
                        {product.allowAnyPrice && (
                            <p className="font-400 text-xs text-[#A8A8A8] font-dm-mono">
                                BUYERS CAN NAME THEIR PRICE
                            </p>
                        )}
                    </div>

                    {/* Description */}
                    {product.description && (
                        <div>
                            <p className="font-400 text-sm text-black font-dm-mono mb-1">DESCRIPTION:</p>
                            <p className="font-400 text-sm text-[#1E1E1E] font-dm-mono">
                                {product.description}
                            </p>
                        </div>
                    )}

                    {/* Dimensions */}
                    {(product.weight || product.height || product.width || product.length) && (
                        <div className="border-t border-[#E5E5E5] pt-4">
                            <p className="font-400 text-sm text-black font-dm-mono mb-3">DIMENSIONS:</p>
                            <div className="grid grid-cols-2 gap-3">
                                {product.weight && (
                                    <p className="font-400 text-xs text-[#1E1E1E] font-dm-mono">
                                        WEIGHT: <span className="text-[#A8A8A8]">{product.weight} KG</span>
                                    </p>
                                )}
                                {product.height && (
                                    <p className="font-400 text-xs text-[#1E1E1E] font-dm-mono">
                                        HEIGHT: <span className="text-[#A8A8A8]">{product.height} CM</span>
                                    </p>
                                )}
                                {product.width && (
                                    <p className="font-400 text-xs text-[#1E1E1E] font-dm-mono">
                                        WIDTH: <span className="text-[#A8A8A8]">{product.width} CM</span>
                                    </p>
                                )}
                                {product.length && (
                                    <p className="font-400 text-xs text-[#1E1E1E] font-dm-mono">
                                        LENGTH: <span className="text-[#A8A8A8]">{product.length} CM</span>
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Quantity & Availability */}
                    <div className="flex flex-col gap-2">
                        <p className="font-400 text-sm text-black font-dm-mono">
                            QUANTITY: <span className="text-[#A8A8A8]">{product.quantity}</span>
                        </p>
                        <p className="font-400 text-sm text-black font-dm-mono">
                            STATUS:{" "}
                            <span className={product.isAvailable ? "text-green-600" : "text-red-600"}>
                                {product.isAvailable ? "AVAILABLE" : "UNAVAILABLE"}
                            </span>
                        </p>
                        <p className="font-400 text-sm text-black font-dm-mono">
                            POSTED: <span className="text-[#A8A8A8]">{formatDate(product.createdAt)}</span>
                        </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col gap-3 mt-4">
                        <button
                            onClick={() => setShowDeleteConfirm(true)}
                            className="w-1/4 bg-red-600 text-white py-3 font-dm-mono text-sm cursor-pointer"
                        >
                            DELETE PRODUCT
                        </button>
                    </div>
                </div>
            </div>

            {/* Claims Section */}
            <div>
                <h2 className="font-400 text-xl text-black font-dm-mono mb-6">
                    CLAIMS ({product.claims.length})
                </h2>

                {product.claims.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 border border-[#E5E5E5]">
                        <p className="font-dm-mono text-sm text-[#A8A8A8]">
                            NO CLAIMS YET
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        {product.claims.map((claim) => {
                            const claimerName = claim.claimCreator.firstname && claim.claimCreator.lastname
                                ? `${claim.claimCreator.firstname} ${claim.claimCreator.lastname}`
                                : claim.claimCreator.email

                            const claimerLocation = [
                                claim.claimCreator.city,
                                claim.claimCreator.state,
                                claim.claimCreator.country
                            ]
                                .filter(Boolean)
                                .join(", ")

                            return (
                                <div
                                    key={claim.id}
                                    className="border border-[#E5E5E5] p-6 transition-colors"
                                >
                                    <div className="flex flex-col gap-4">
                                        {/* Header */}
                                        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2">
                                            <div>
                                                <p className="font-dm-mono font-600 text-black text-lg">
                                                    {claimerName.toUpperCase()}
                                                </p>
                                                <p className="font-dm-mono text-sm text-[#A8A8A8]">
                                                    {claim.claimCreator.email}
                                                </p>
                                                {claimerLocation && (
                                                    <p className="font-dm-mono text-xs text-[#A8A8A8] mt-1">
                                                        {claimerLocation.toUpperCase()}
                                                    </p>
                                                )}
                                            </div>
                                            <div className={`${getStatusColor(claim.status)} px-3 py-1 rounded-full`}>
                                                <p className="font-dm-mono text-xs text-white font-600">
                                                    {claim.status.toUpperCase()}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Note */}
                                        {claim.note && (
                                            <div>
                                                <p className="font-dm-mono text-xs text-[#A8A8A8] mb-1">
                                                    NOTE FROM CLAIMER:
                                                </p>
                                                <p className="font-dm-mono text-sm text-black">
                                                    {claim.note}
                                                </p>
                                            </div>
                                        )}

                                        {/* Details */}
                                        <div className="flex flex-wrap gap-4 text-sm font-dm-mono">
                                            {claim.price !== null && (
                                                <p className="text-black">
                                                    OFFERED:{" "}
                                                    <span className="text-[#A8A8A8]">
                                                        NGN{" "}
                                                        {(
                                                            koboToNaira(claim.price) ??
                                                            0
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

                                        {/* Action Buttons */}
                                        {claim.status.toLowerCase() === "pending" && (
                                            <div className="flex gap-3 mt-2">
                                                <button
                                                    onClick={() => handleUpdateClaimStatus(claim.id, "approved")}
                                                    className="flex-1 bg-black text-white py-2 font-dm-mono text-xs hover:bg-[#333] transition-colors cursor-pointer"
                                                >
                                                    APPROVE
                                                </button>
                                                <button
                                                    onClick={() => handleUpdateClaimStatus(claim.id, "rejected")}
                                                    className="flex-1 bg-white text-black border border-black py-2 font-dm-mono text-xs hover:bg-[#f5f5f5] transition-colors cursor-pointer"
                                                >
                                                    REJECT
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-4">
                    <div className="bg-white p-8 max-w-md w-full">
                        <h3 className="font-dm-mono font-600 text-xl text-black mb-4">
                            DELETE PRODUCT?
                        </h3>
                        <p className="font-dm-mono text-sm text-[#A8A8A8] mb-6">
                            This action cannot be undone. All claims associated with this product will also be deleted.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                disabled={deleting}
                                className="flex-1 bg-gray-200 text-black py-3 font-dm-mono text-sm hover:bg-gray-300 transition-colors disabled:opacity-50"
                            >
                                CANCEL
                            </button>
                            <button
                                onClick={handleDelete}
                                disabled={deleting}
                                className="flex-1 bg-red-600 text-white py-3 font-dm-mono text-sm hover:bg-red-700 transition-colors disabled:opacity-50"
                            >
                                {deleting ? "DELETING..." : "DELETE"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
