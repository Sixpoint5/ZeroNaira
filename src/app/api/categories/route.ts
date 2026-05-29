import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
    try {
        const categories = await prisma.category.findMany({
            orderBy: {
                name: 'asc'
            },
            select: {
                id: true,
                name: true,
                slug: true,
                description: true,
                _count: {
                    select: {
                        products: true
                    }
                }
            }
        })

        return NextResponse.json({
            success: true,
            categories
        })
    } catch (error) {
        console.error('Error fetching categories:', error)
        return NextResponse.json(
            {
                success: false,
                error: 'Failed to fetch categories',
                details: error instanceof Error ? error.message : 'Unknown error'
            },
            { status: 500 }
        )
    }
}
