import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params

        const product = await prisma.product.findUnique({
            where: { id },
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
                        email: true,
                        city: true,
                        state: true,
                        country: true,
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
            }
        })

        if (!product) {
            return NextResponse.json(
                { success: false, error: 'Product not found' },
                { status: 404 }
            )
        }

        return NextResponse.json({
            success: true,
            product
        })
    } catch (error) {
        console.error('Error fetching product:', error)
        return NextResponse.json(
            {
                success: false,
                error: 'Failed to fetch product',
                details: error instanceof Error ? error.message : 'Unknown error'
            },
            { status: 500 }
        )
    }
}
