"use client"

import { useEffect, useState } from "react"
import { createClaim } from "@/app/actions/product"
import type { CreateClaimData } from "@/app/actions/product"
import { useParams, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import Image from "next/image"
import Link from "next/link"
import { useToast } from "@/contexts"
import { koboToNaira } from "@/lib/currency"

interface Claims {
    id: string
    note: string
    price: number | null
    status: string
    claimCreatorId: string
    productOwnerId: string
    createdAt: Date
    updatedAt: Date
    productId: string
    product: Product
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
    category: {
        id: string
        name: string
        slug: string
    }
    user: {
        id: string
        firstname: string | null
        lastname: string | null
        email?: string
        city: string | null
        state: string | null
        country: string | null
    }
    claims: Claims[]
}

export default function ProductPage() {
    const params = useParams()
    const router = useRouter()
    const toast = useToast()
    const [product, setProduct] = useState<Product | null>(null)
    const [loading, setLoading] = useState(true)
    const [isClaiming, setIsClaiming] = useState(false)
    const [selectedImage, setSelectedImage] = useState<string>("")
    const [offerPrice, setOfferPrice] = useState("")
    const [note, setNote] = useState<string>("")
    const { isLoggedIn, user, isLoading: isAuthLoading } = useAuth()

    useEffect(() => {
        const fetchProduct = async () => {
            try {
                const response = await fetch(`/api/products/${params.id}`)
                const data = await response.json()

                if (data.success) {
                    setProduct(data.product)
                    setSelectedImage(data.product.mainImage || data.product.images[0])
                } else {
                    toast.error("Product not found")
                    router.push("/")
                }
            } catch (error) {
                console.error("Error fetching product:", error)
                toast.error("Failed to load product")
                router.push("/")
            } finally {
                setLoading(false)
            }
        }

        if (params.id) {
            fetchProduct()
        }
    }, [params.id, router, toast])

    const isOwner = Boolean(user?.id && product?.user.id === user.id)
    const hasExistingClaim = Boolean(
        user?.id && product?.claims?.some((claim) => claim.claimCreatorId === user.id)
    )

    const handleClaim = async () => {
        if (!product) return

        if (!isLoggedIn || !user) {
            toast.info("Login to claim an item")
            return
        }

        if (product.user.id === user.id) {
            toast.error("You cannot create a claim on your own product")
            return
        }

        if (hasExistingClaim) {
            toast.info("You have already submitted a claim for this item")
            return
        }

        if (product.allowAnyPrice && !offerPrice) {
            toast.error("Please enter your offer price")
            return
        }

        if (!note.trim()) {
            toast.error("Please add a note to your claim")
            return
        }

        setIsClaiming(true)

        try {
            const claimData: CreateClaimData = {
                note: note.trim(),
                price: Number(offerPrice),
                claimCreatorId: user.id,
                productOwnerId: product.user.id,
                productId: product.id,
            }

            const result = await createClaim(claimData)

            if (result.success) {
                toast.success("Claim created successfully")
                router.push("/")
            } else {
                toast.error(result.error || "Failed to create claim")
            }
        } catch (error) {
            console.error("Error creating claim:", error)
            toast.error("Failed to create claim")
        } finally {
            setIsClaiming(false)
        }
    }

    if (loading || isAuthLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING...</p>
            </div>
        )
    }

    if (!product) {
        return null
    }

    const displayName =
        [product.user.firstname, product.user.lastname]
            .filter(Boolean)
            .join(" ") || "ZERONAIRA GIFTER"

    return (
        <div className="flex flex-col min-h-screen px-10 md:px-10 lg:px-10 xl:px-80 2xl:px-100 py-10">
            <h1 className="font-400 text-2xl text-black font-dm-mono mb-10">ITEM</h1>

            <div className="flex flex-col lg:flex-row gap-10 lg:gap-20">
                {/* Left Column - Images */}
                <div className="flex-1">
                    {/* Main Image */}
                    <div className="w-full aspect-square bg-[#E5E5E5] mb-5 rounded relative overflow-hidden">
                        <Image
                            src={selectedImage}
                            alt={product.name}
                            fill
                            className="object-cover"
                        />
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

                {/* Right Column - Product Details */}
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

                    {/* Posted By */}
                    <div>
                        <p className="font-400 text-sm text-black font-dm-mono">
                            POSTED BY: <span className="text-[#A8A8A8]">🔥 {displayName.toUpperCase()}</span>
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
                    </div>

                    {/* Description */}
                    {product.description && (
                        <div>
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

                    {/* Owner View vs Claim Creation Form */}
                    {isOwner ? (
                        <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-4 flex flex-col gap-3">
                            <p className="font-400 text-xs text-[#666] font-dm-mono">
                                YOU LISTED THIS ITEM. PRODUCT CREATORS CANNOT SUBMIT CLAIMS ON THEIR OWN ITEMS.
                            </p>
                            <Link
                                href={`/profile/myStuff/${product.id}`}
                                className="w-full bg-black text-white py-3 font-dm-mono text-sm text-center hover:bg-gray-800 transition-colors"
                            >
                                MANAGE PRODUCT ({product.claims?.length ?? 0} CLAIMS)
                            </Link>
                        </div>
                    ) : (
                        <>
                            {/* Offer Price Input (only if allowAnyPrice) */}
                            {product.allowAnyPrice && !hasExistingClaim && (
                                <div>
                                    <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                                        NAME A FAIR PRICE
                                    </label>
                                    <input
                                        type="number"
                                        value={offerPrice}
                                        onChange={(e) => setOfferPrice(e.target.value)}
                                        placeholder="0"
                                        min="0"
                                        className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                                    />
                                </div>
                            )}

                            {!hasExistingClaim && (
                                <div>
                                    <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                                        NOTE TO GIFTER
                                    </label>
                                    <textarea
                                        value={note}
                                        onChange={(e) => setNote(e.target.value)}
                                        placeholder="Enter your note"
                                        className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                                    />
                                </div>
                            )}

                            {/* Claim Button */}
                            <button
                                onClick={handleClaim}
                                disabled={!product.isAvailable || hasExistingClaim || isClaiming}
                                className="w-full bg-black text-white py-3 font-dm-mono text-sm hover:bg-gray-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {!product.isAvailable
                                    ? "UNAVAILABLE"
                                    : hasExistingClaim
                                    ? "ALREADY CLAIMED"
                                    : isClaiming
                                    ? "CLAIMING..."
                                    : "CLAIM"}
                            </button>

                            {/* Delivery Info */}
                            <p className="font-400 text-xs text-[#A8A8A8] font-dm-mono text-center">
                                DELIVERY CHARGES ARE PAID AT CHECKOUT
                            </p>
                        </>
                    )}

                    {/* Location */}
                    {(product.user.city || product.user.state) && (
                        <div className="mt-4">
                            <p className="font-400 text-sm text-black font-dm-mono">
                                LOCATION: <span className="text-[#A8A8A8]">
                                    {[product.user.city, product.user.state, product.user.country]
                                        .filter(Boolean)
                                        .join(", ")
                                        .toUpperCase()}
                                </span>
                            </p>
                        </div>
                    )}

                    {/* Quantity */}
                    <div>
                        <p className="font-400 text-sm text-black font-dm-mono">
                            QUANTITY AVAILABLE: <span className="text-[#A8A8A8]">{product.quantity}</span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}
