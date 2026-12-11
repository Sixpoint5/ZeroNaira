"use server"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"
import { verifyToken } from "@/lib/jwt"

export async function GET() {
    const cookieStore = await cookies()
    const token = cookieStore.get("auth-token")?.value

    if (!token) {
        return NextResponse.json({ user: null })
    }

    // Verify JWT token
    const payload = verifyToken(token)
    if (!payload) {
        return NextResponse.json({ user: null })
    }

    // Fetch user from database
    const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: {
            id: true,
            email: true,
            firstname: true,
            lastname: true,
            phone: true,
            country: true,
            state: true,
            city: true,
            postalcode: true,
            address: true,
            products: true,
            bankName: true,
            bankCode: true,
            accountName: true,
            accountNumber: true,
        },
    })

    return NextResponse.json({ user })
}
