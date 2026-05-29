import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams
        const search = searchParams.get('search') || ''
        const categoryId = searchParams.get('categoryId') || ''
        const isAvailable = searchParams.get('isAvailable')
        const sortBy = searchParams.get('sortBy') || 'createdAt'
        const sortOrder = searchParams.get('sortOrder') || 'desc'
        const limit = parseInt(searchParams.get('limit') || '50')
        const offset = parseInt(searchParams.get('offset') || '0')

        // Build where clause
        const where: any = {}

        // Search filter (searches in name and description)
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } }
            ]
        }

        // Category filter
        if (categoryId) {
            where.categoryId = categoryId
        }

        // Availability filter
        if (isAvailable !== null && isAvailable !== undefined) {
            where.isAvailable = isAvailable === 'true'
        }

        // Build orderBy clause
        const orderBy: any = {}
        orderBy[sortBy] = sortOrder

        // Fetch products
        const [products, total] = await Promise.all([
            prisma.product.findMany({
                where,
                include: {
                    category: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                        }
                    },
                    user: {
                        select: {
                            id: true,
                            firstname: true,
                            lastname: true,
                            city: true,
                            state: true,
                        }
                    },
                    claims: {
                        select: {
                            id: true,
                            note: true,
                            price: true,
                            claimCreatorId: true,
                            productOwnerId: true,
                            status: true,
                            productId: true,
                            createdAt: true,
                            updatedAt: true,
                        }
                    }
                },
                orderBy,
                take: limit,
                skip: offset,
            }),
            prisma.product.count({ where })
        ])

        return NextResponse.json({
            success: true,
            products,
            pagination: {
                total,
                limit,
                offset,
                hasMore: offset + limit < total
            }
        })
    } catch (error) {
        console.error('Error fetching products:', error)
        return NextResponse.json(
            {
                success: false,
                error: 'Failed to fetch products',
                details: error instanceof Error ? error.message : 'Unknown error'
            },
            { status: 500 }
        )
    }
}
