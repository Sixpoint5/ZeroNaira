"use server"

import { prisma } from "@/lib/prisma"
import { getSessionPayload } from "@/lib/jwt"
import { nairaToKobo } from "@/lib/currency"
import {
    syncClaimPaymentIfPending,
    syncPendingClaimsForBuyer,
} from "@/lib/payments"

interface CreateProductData {
    name: string
    description: string
    categoryId: string
    price: number | null
    allowAnyPrice: boolean
    quantity: number
    weight?: number
    height?: number
    width?: number
    length?: number
    images: string[]
    mainImage: string
}

export interface CreateClaimData {
    productId: string
    note: string
    price?: number
    claimCreatorId: string
    productOwnerId: string
}

function isAllowedImageUrl(url: string): boolean {
    if (!url || typeof url !== "string") return false
    if (url.startsWith("/images/")) return true
    try {
        const parsed = new URL(url)
        return (
            parsed.protocol === "https:" &&
            parsed.hostname === "res.cloudinary.com"
        )
    } catch {
        return false
    }
}

export async function createProduct(data: CreateProductData) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const name = (data.name || "").trim().slice(0, 120)
        const description = (data.description || "").trim().slice(0, 2000)

        if (!name || !data.categoryId || !Array.isArray(data.images) || !data.images.length) {
            return { success: false, error: "Missing required fields" }
        }

        if (
            data.images.length > 10 ||
            !data.images.every(isAllowedImageUrl) ||
            !isAllowedImageUrl(data.mainImage)
        ) {
            return {
                success: false,
                error: "Invalid product image URL provided",
            }
        }

        const quantity = Math.floor(Number(data.quantity) || 0)
        if (quantity < 1 || quantity > 10_000) {
            return {
                success: false,
                error: "Quantity must be between 1 and 10,000",
            }
        }

        if (data.price !== null && (Number(data.price) < 0 || !Number.isFinite(Number(data.price)))) {
            return { success: false, error: "Invalid price amount" }
        }

        const category = await prisma.category.findUnique({
            where: { id: data.categoryId },
        })

        if (!category) {
            return { success: false, error: "Invalid category" }
        }

        const product = await prisma.product.create({
            data: {
                name,
                description,
                categoryId: data.categoryId,
                price: nairaToKobo(data.price),
                allowAnyPrice: Boolean(data.allowAnyPrice),
                quantity,
                weight: data.weight && data.weight > 0 ? data.weight : undefined,
                height: data.height && data.height > 0 ? data.height : undefined,
                width: data.width && data.width > 0 ? data.width : undefined,
                length: data.length && data.length > 0 ? data.length : undefined,
                images: data.images,
                mainImage: data.mainImage,
                userId: session.userId,
                isAvailable: true,
            },
            include: {
                category: true,
                user: {
                    select: {
                        id: true,
                        email: true,
                        firstname: true,
                        lastname: true,
                    },
                },
            },
        })

        return {
            success: true,
            product: {
                id: product.id,
                name: product.name,
                description: product.description,
                price: product.price,
                category: product.category.name,
                images: product.images,
                mainImage: product.mainImage,
            },
        }
    } catch (error) {
        console.error("Create product error:", error)
        return {
            success: false,
            error: "Failed to create product",
        }
    }
}

export async function getUserProducts() {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const products = await prisma.product.findMany({
            where: {
                userId: session.userId,
            },
            include: {
                category: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        })

        return { success: true, products }
    } catch (error) {
        console.error("Get user products error:", error)
        return {
            success: false,
            error: "Failed to fetch products",
        }
    }
}

export async function updateProduct(
    productId: string,
    data: Partial<CreateProductData>
) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const existingProduct = await prisma.product.findUnique({
            where: { id: productId },
        })

        if (!existingProduct) {
            return { success: false, error: "Product not found" }
        }

        if (existingProduct.userId !== session.userId) {
            return { success: false, error: "Unauthorized" }
        }

        if (
            data.images &&
            (data.images.length > 10 || !data.images.every(isAllowedImageUrl))
        ) {
            return { success: false, error: "Invalid product image URL" }
        }

        if (data.mainImage && !isAllowedImageUrl(data.mainImage)) {
            return { success: false, error: "Invalid main image URL" }
        }

        const product = await prisma.product.update({
            where: { id: productId },
            data: {
                ...(data.name && { name: data.name.trim().slice(0, 120) }),
                ...(data.description !== undefined && {
                    description: data.description.trim().slice(0, 2000),
                }),
                ...(data.categoryId && { categoryId: data.categoryId }),
                ...(data.price !== undefined && {
                    price: nairaToKobo(data.price),
                }),
                ...(data.allowAnyPrice !== undefined && {
                    allowAnyPrice: Boolean(data.allowAnyPrice),
                }),
                ...(data.quantity !== undefined && {
                    quantity: Math.max(0, Math.floor(Number(data.quantity) || 0)),
                }),
                ...(data.weight !== undefined && { weight: data.weight }),
                ...(data.height !== undefined && { height: data.height }),
                ...(data.width !== undefined && { width: data.width }),
                ...(data.length !== undefined && { length: data.length }),
                ...(data.images && { images: data.images }),
                ...(data.mainImage && { mainImage: data.mainImage }),
            },
            include: {
                category: true,
            },
        })

        return { success: true, product }
    } catch (error) {
        console.error("Update product error:", error)
        return {
            success: false,
            error: "Failed to update product",
        }
    }
}

export async function deleteProduct(productId: string) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const existingProduct = await prisma.product.findUnique({
            where: { id: productId },
        })

        if (!existingProduct) {
            return { success: false, error: "Product not found" }
        }

        if (existingProduct.userId !== session.userId) {
            return { success: false, error: "Unauthorized" }
        }

        await prisma.product.delete({
            where: { id: productId },
        })

        return { success: true }
    } catch (error) {
        console.error("Delete product error:", error)
        return {
            success: false,
            error: "Failed to delete product",
        }
    }
}

export const getProductsByUserId = async () => {
    return getUserProducts()
}

export const createClaim = async (data: CreateClaimData) => {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const trimmedNote = (data.note || "").trim().slice(0, 1000)
        if (!trimmedNote) {
            return { success: false, error: "Claim note is required" }
        }

        const product = await prisma.product.findUnique({
            where: { id: data.productId },
            select: {
                id: true,
                userId: true,
                isAvailable: true,
                quantity: true,
                allowAnyPrice: true,
                price: true,
            },
        })

        if (!product) {
            return { success: false, error: "Product not found" }
        }

        if (product.userId === session.userId) {
            return {
                success: false,
                error: "You cannot create a claim on your own product",
            }
        }

        if (!product.isAvailable || product.quantity <= 0) {
            return {
                success: false,
                error: "This product is no longer available",
            }
        }

        const existingClaim = await prisma.claims.findFirst({
            where: {
                productId: product.id,
                claimCreatorId: session.userId,
            },
        })

        if (existingClaim) {
            return {
                success: false,
                error: "You have already submitted a claim for this product",
            }
        }

        const offerNaira = Math.max(0, Number(data.price) || 0)
        const resolvedPriceKobo = product.allowAnyPrice
            ? nairaToKobo(offerNaira)
            : product.price ?? 0

        const claim = await prisma.claims.create({
            data: {
                note: trimmedNote,
                price: resolvedPriceKobo,
                claimCreatorId: session.userId,
                productOwnerId: product.userId,
                productId: product.id,
            },
        })

        return { success: true, claim }
    } catch (error) {
        console.error("Create claim error:", error)
        return {
            success: false,
            error: "Failed to create claim",
        }
    }
}

export const getUserClaims = async () => {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        // Reconcile any in-flight Bachs sessions in case the user closed checkout before redirect
        await syncPendingClaimsForBuyer(session.userId)

        const claims = await prisma.claims.findMany({
            where: {
                claimCreatorId: session.userId,
            },
            include: {
                product: {
                    include: {
                        category: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        })

        return { success: true, claims }
    } catch (error) {
        console.error("Getting claims error:", error)
        return {
            success: false,
            error: "Failed to get claims",
        }
    }
}

export const getProductByIdForOwner = async (productId: string) => {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const product = await prisma.product.findUnique({
            where: { id: productId },
            include: {
                category: true,
                claims: {
                    include: {
                        claimCreator: {
                            select: {
                                id: true,
                                email: true,
                                firstname: true,
                                lastname: true,
                                city: true,
                                state: true,
                                country: true,
                            },
                        },
                    },
                    orderBy: {
                        createdAt: "desc",
                    },
                },
            },
        })

        if (!product) {
            return { success: false, error: "Product not found" }
        }

        if (product.userId !== session.userId) {
            return {
                success: false,
                error: "Unauthorized - You don't own this product",
            }
        }

        return { success: true, product }
    } catch (error) {
        console.error("Get product by ID for owner error:", error)
        return {
            success: false,
            error: "Failed to get product",
        }
    }
}

export async function updateClaimStatus(claimId: string, status: string) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const normalizedStatus = (status || "").trim().toLowerCase()
        if (!["approved", "rejected", "completed"].includes(normalizedStatus)) {
            return { success: false, error: "Invalid claim status" }
        }

        if (normalizedStatus === "approved") {
            const result = await prisma.$transaction(async (tx) => {
                const existingClaim = await tx.claims.findUnique({
                    where: { id: claimId },
                    include: { product: true },
                })

                if (!existingClaim) {
                    throw new Error("Claim not found")
                }

                if (existingClaim.productOwnerId !== session.userId) {
                    throw new Error("Unauthorized to approve this claim")
                }

                if (existingClaim.status.toLowerCase() !== "pending") {
                    throw new Error("Only pending claims can be approved")
                }

                if (existingClaim.product.quantity <= 0) {
                    throw new Error("Product is out of stock")
                }

                const updatedClaim = await tx.claims.update({
                    where: { id: claimId },
                    data: { status: "approved" },
                })

                await tx.product.update({
                    where: { id: existingClaim.productId },
                    data: {
                        quantity: { decrement: 1 },
                        isAvailable: existingClaim.product.quantity - 1 > 0,
                    },
                })

                return updatedClaim
            })

            return { success: true, claim: result }
        }

        const existingClaim = await prisma.claims.findUnique({
            where: { id: claimId },
        })

        if (!existingClaim) {
            return { success: false, error: "Claim not found" }
        }

        if (normalizedStatus === "rejected") {
            if (existingClaim.productOwnerId !== session.userId) {
                return {
                    success: false,
                    error: "Unauthorized to reject this claim",
                }
            }
            if (existingClaim.status.toLowerCase() !== "pending") {
                return {
                    success: false,
                    error: "Only pending claims can be rejected",
                }
            }
        } else if (normalizedStatus === "completed") {
            const isParticipant =
                existingClaim.productOwnerId === session.userId ||
                existingClaim.claimCreatorId === session.userId
            if (!isParticipant) {
                return {
                    success: false,
                    error: "Unauthorized to update this claim",
                }
            }
            if (existingClaim.status.toLowerCase() !== "shipped") {
                return {
                    success: false,
                    error: "Only shipped claims can be marked completed",
                }
            }
        }

        const claim = await prisma.claims.update({
            where: { id: claimId },
            data: { status: normalizedStatus },
        })

        return { success: true, claim }
    } catch (error) {
        console.error("Update claim status error:", error)
        return {
            success: false,
            error:
                error instanceof Error
                    ? error.message
                    : "Failed to update claim status",
        }
    }
}

export async function getClaimById(claimId: string) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const claim = await prisma.claims.findUnique({
            where: { id: claimId },
            include: {
                product: {
                    include: {
                        category: true,
                    },
                },
                claimCreator: {
                    select: {
                        id: true,
                        address: true,
                        email: true,
                        city: true,
                        state: true,
                        country: true,
                        firstname: true,
                        lastname: true,
                        phone: true,
                        bankName: true,
                        accountNumber: true,
                        accountName: true,
                        bankCode: true,
                        bachsSubaccountCode: true,
                    },
                },
                productOwner: {
                    select: {
                        id: true,
                        address: true,
                        email: true,
                        city: true,
                        state: true,
                        country: true,
                        firstname: true,
                        lastname: true,
                        phone: true,
                        bachsSubaccountCode: true,
                    },
                },
            },
        })

        if (!claim) {
            return { success: false, error: "Claim not found" }
        }

        if (
            claim.claimCreatorId !== session.userId &&
            claim.productOwnerId !== session.userId
        ) {
            return { success: false, error: "Unauthorized" }
        }

        // Reconcile pending Bachs session live before returning claim details
        if (claim.paymentStatus === "pending" && claim.bachsSessionId) {
            const synced = await syncClaimPaymentIfPending(claim)
            if (synced) {
                claim.paymentStatus = synced
            }
        }

        return { success: true, claim }
    } catch (error) {
        console.error("Getting claim status error:", error)
        return {
            success: false,
            error: "Failed to fetch claim details",
        }
    }
}

export async function updateClaimOrderId(claimId: string, orderId: string) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Not authenticated" }
        }

        const existingClaim = await prisma.claims.findUnique({
            where: { id: claimId },
        })

        if (!existingClaim) {
            return { success: false, error: "Claim not found" }
        }

        if (
            existingClaim.claimCreatorId !== session.userId &&
            existingClaim.productOwnerId !== session.userId
        ) {
            return { success: false, error: "Unauthorized" }
        }

        if (existingClaim.paymentStatus !== "paid") {
            return {
                success: false,
                error: "Payment must be completed before recording shipment",
            }
        }

        const claim = await prisma.claims.update({
            where: { id: claimId },
            data: {
                orderId,
                status: "shipped",
            },
        })

        return { success: true, claim }
    } catch (error) {
        console.error("Update claim order ID error:", error)
        return {
            success: false,
            error: "Failed to update claim",
        }
    }
}
