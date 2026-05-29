"use server"

import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { verifyToken } from "@/lib/jwt"
import { nairaToKobo } from "@/lib/currency"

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

export async function createProduct(data: CreateProductData) {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Validate required fields
        if (!data.name || !data.categoryId || !data.images.length) {
            return { success: false, error: "Missing required fields" }
        }

        // Validate category exists
        const category = await prisma.category.findUnique({
            where: { id: data.categoryId }
        })

        if (!category) {
            return { success: false, error: "Invalid category" }
        }

        // Create the product
        const product = await prisma.product.create({
            data: {
                name: data.name,
                description: data.description,
                categoryId: data.categoryId,
                price: nairaToKobo(data.price), // Convert Naira to kobo
                allowAnyPrice: data.allowAnyPrice,
                quantity: data.quantity,
                weight: data.weight,
                height: data.height,
                width: data.width,
                length: data.length,
                images: data.images,
                mainImage: data.mainImage,
                userId: decoded.userId,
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
                    }
                }
            }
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
            }
        }
    } catch (error) {
        console.error("Create product error:", error)
        return {
            success: false,
            error: "Failed to create product",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export async function getUserProducts() {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Get user's products
        const products = await prisma.product.findMany({
            where: {
                userId: decoded.userId
            },
            include: {
                category: true,
            },
            orderBy: {
                createdAt: 'desc'
            }
        })

        return { success: true, products }
    } catch (error) {
        console.error("Get user products error:", error)
        return {
            success: false,
            error: "Failed to fetch products",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export async function updateProduct(productId: string, data: Partial<CreateProductData>) {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Check if product exists and belongs to user
        const existingProduct = await prisma.product.findUnique({
            where: { id: productId }
        })

        if (!existingProduct) {
            return { success: false, error: "Product not found" }
        }

        if (existingProduct.userId !== decoded.userId) {
            return { success: false, error: "Unauthorized" }
        }

        // Update the product
        const product = await prisma.product.update({
            where: { id: productId },
            data: {
                ...(data.name && { name: data.name }),
                ...(data.description !== undefined && { description: data.description }),
                ...(data.categoryId && { categoryId: data.categoryId }),
                ...(data.price !== undefined && { price: nairaToKobo(data.price) }), // Convert Naira to kobo
                ...(data.allowAnyPrice !== undefined && { allowAnyPrice: data.allowAnyPrice }),
                ...(data.quantity !== undefined && { quantity: data.quantity }),
                ...(data.weight !== undefined && { weight: data.weight }),
                ...(data.height !== undefined && { height: data.height }),
                ...(data.width !== undefined && { width: data.width }),
                ...(data.length !== undefined && { length: data.length }),
                ...(data.images && { images: data.images }),
                ...(data.mainImage && { mainImage: data.mainImage }),
            },
            include: {
                category: true,
            }
        })

        return { success: true, product }
    } catch (error) {
        console.error("Update product error:", error)
        return {
            success: false,
            error: "Failed to update product",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export async function deleteProduct(productId: string) {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Check if product exists and belongs to user
        const existingProduct = await prisma.product.findUnique({
            where: { id: productId }
        })

        if (!existingProduct) {
            return { success: false, error: "Product not found" }
        }

        if (existingProduct.userId !== decoded.userId) {
            return { success: false, error: "Unauthorized" }
        }

        // Delete the product
        await prisma.product.delete({
            where: { id: productId }
        })

        return { success: true }
    } catch (error) {
        console.error("Delete product error:", error)
        return {
            success: false,
            error: "Failed to delete product",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export const getProductsByUserId = async () => {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Get user's products
        const products = await prisma.product.findMany({
            where: {
                userId: decoded.userId
            },
            include: {
                category: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        })

        return { success: true, products }
    } catch (error) {
        console.error("Get user products error:", error)
        return {
            success: false,
            error: "Failed to fetch products",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export const createClaim = async (data: CreateClaimData) => {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        const claim = await prisma.claims.create({
            data: {
                note: data.note,
                price: nairaToKobo(data.price), // Convert Naira to kobo
                claimCreatorId: data.claimCreatorId,
                productOwnerId: data.productOwnerId,
                productId: data.productId
            }
        })

        return { success: true, claim }
    } catch (error) {
        console.error("Create claim error:", error)
        return {
            success: false,
            error: "Failed to create claim",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export const getUserClaims = async () => {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }


        const claims = await prisma.claims.findMany({
            where: {
                claimCreatorId: decoded.userId
            },
            include: {
                product: {
                    include: {
                        category: true
                    }
                }
            }
        })

        return { success: true, claims }
    }
    catch (error) {
        console.error("Getting claims error:", error)
        return {
            success: false,
            error: "Failed to get claims",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export const getProductByIdForOwner = async (productId: string) => {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Get the product with claims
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
                            }
                        }
                    },
                    orderBy: {
                        createdAt: 'desc'
                    }
                }
            }
        })

        if (!product) {
            return { success: false, error: "Product not found" }
        }

        // Verify the user is the owner
        if (product.userId !== decoded.userId) {
            return { success: false, error: "Unauthorized - You don't own this product" }
        }

        return { success: true, product }
    } catch (error) {
        console.error("Get product by ID for owner error:", error)
        return {
            success: false,
            error: "Failed to get product",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export async function updateClaimStatus(claimId: string, status: string) {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // If approving a claim, we need to reduce product quantity
        if (status === "approved") {
            // Use a transaction to ensure both operations succeed or fail together
            const result = await prisma.$transaction(async (tx) => {
                // First, get the claim to find the product
                const existingClaim = await tx.claims.findUnique({
                    where: { id: claimId },
                    include: { product: true }
                })

                if (!existingClaim) {
                    throw new Error("Claim not found")
                }

                // Check if product quantity is greater than 0
                if (existingClaim.product.quantity <= 0) {
                    throw new Error("Product is out of stock")
                }

                // Update the claim status
                const updatedClaim = await tx.claims.update({
                    where: { id: claimId },
                    data: { status }
                })

                // Reduce product quantity by 1
                await tx.product.update({
                    where: { id: existingClaim.productId },
                    data: {
                        quantity: { decrement: 1 },
                        isAvailable: existingClaim.product.quantity - 1 > 0 ? true : false
                    }
                })

                return updatedClaim
            })

            return { success: true, claim: result }
        } else {
            // For other statuses (rejected, pending, etc.), just update the claim
            const claim = await prisma.claims.update({
                where: { id: claimId },
                data: { status }
            })

            return { success: true, claim }
        }
    } catch (error) {
        console.error("Update claim status error:", error)
        return {
            success: false,
            error: "Failed to update claim status",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export async function getClaimById(claimId: string){
    try{
        const claim = await prisma.claims.findUnique({
            where: {id: claimId},
            include:{
                product: {
                    include:{
                        category: true
                    }
                },
                claimCreator: {
                    select:{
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
                        paystackSubaccountCode: true
                    }
                },
                productOwner: {
                    select:{
                        id: true,
                        address: true,
                        email: true,
                        city: true,
                        state: true,
                        country: true,
                        firstname: true,
                        lastname: true,
                        phone: true
                    }
                }
            }
        })

        return {success: true, claim}
    }
    catch(error){
        console.error("Getting claim status error:", error)
        return {
            success: false,
            error: "Failed to update claim status",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}

export async function updateClaimOrderId(claimId: string, orderId: string) {
    try {
        // Get the auth token from cookies
        const cookieStore = await cookies()
        const token = cookieStore.get("auth-token")

        if (!token) {
            return { success: false, error: "Not authenticated" }
        }

        // Verify the token and get user ID
        const decoded = await verifyToken(token.value)
        if (!decoded || !decoded.userId) {
            return { success: false, error: "Invalid authentication token" }
        }

        // Update the claim with order ID and status to "shipped"
        const claim = await prisma.claims.update({
            where: { id: claimId },
            data: {
                orderId: orderId,
                status: "shipped"
            } as any
        })

        return { success: true, claim }
    } catch (error) {
        console.error("Update claim order ID error:", error)
        return {
            success: false,
            error: "Failed to update claim",
            details: error instanceof Error ? error.message : "Unknown error"
        }
    }
}