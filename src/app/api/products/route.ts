import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import type { Prisma } from "@prisma/client"

const ALLOWED_SORT_FIELDS = new Set(["createdAt", "price", "name"])

export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams
        const search = (searchParams.get("search") || "").trim().slice(0, 120)
        const categoryId = (searchParams.get("categoryId") || "").trim()
        const isAvailable = searchParams.get("isAvailable")
        const rawSortBy = searchParams.get("sortBy") || "createdAt"
        const sortBy = ALLOWED_SORT_FIELDS.has(rawSortBy)
            ? rawSortBy
            : "createdAt"
        const sortOrder: Prisma.SortOrder =
            searchParams.get("sortOrder") === "asc" ? "asc" : "desc"
        const parsedLimit = parseInt(searchParams.get("limit") || "50", 10)
        const limit = Number.isFinite(parsedLimit)
            ? Math.min(Math.max(parsedLimit, 1), 50)
            : 50
        const parsedOffset = parseInt(searchParams.get("offset") || "0", 10)
        const offset = Number.isFinite(parsedOffset)
            ? Math.max(parsedOffset, 0)
            : 0

        const where: Prisma.ProductWhereInput = {}

        if (search) {
            where.OR = [
                { name: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
            ]
        }

        if (categoryId) {
            where.categoryId = categoryId
        }

        if (isAvailable !== null && isAvailable !== undefined) {
            where.isAvailable = isAvailable === "true"
        }

        const orderBy: Prisma.ProductOrderByWithRelationInput = {
            [sortBy]: sortOrder,
        }

        const [products, total] = await Promise.all([
            prisma.product.findMany({
                where,
                include: {
                    category: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                        },
                    },
                    user: {
                        select: {
                            id: true,
                            firstname: true,
                            lastname: true,
                            city: true,
                            state: true,
                        },
                    },
                    claims: {
                        select: {
                            id: true,
                            claimCreatorId: true,
                            status: true,
                            productId: true,
                            createdAt: true,
                        },
                    },
                },
                orderBy,
                take: limit,
                skip: offset,
            }),
            prisma.product.count({ where }),
        ])

        return NextResponse.json({
            success: true,
            products,
            pagination: {
                total,
                limit,
                offset,
                hasMore: offset + limit < total,
            },
        })
    } catch (error) {
        console.error("Error fetching products:", error)
        return NextResponse.json(
            {
                success: false,
                error: "Failed to fetch products",
            },
            { status: 500 }
        )
    }
}
