"use server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { generateToken } from "@/lib/jwt"

const SALT_ROUNDS = 12

export async function login(formData: FormData) {
    try {
        const email = formData.get("email") as string
        const password = formData.get("password") as string

        const user = await prisma.user.findUnique({ where: { email } })
        if (!user) {
            return { success: false, error: "User not found" }
        }

        const isValid = await bcrypt.compare(password, user.password)
        if (!isValid) {
            return { success: false, error: "Invalid password" }
        }

        // Generate JWT token
        const token = generateToken({
            userId: user.id,
            email: user.email,
        })

        // Set HTTP-only cookie with the JWT token
        const cookieStore = await cookies()
        cookieStore.set("auth-token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 7, // 7 days
            path: "/",
        })

        return { success: true }
    } catch (error) {
        console.error("Login error:", error)
        return { success: false, error: "An error occurred during login" }
    }
}

export async function signup(formData: FormData) {
    try {
        const email = formData.get("email") as string
        const password = formData.get("password") as string
        const firstname = formData.get("firstname") as string
        const lastname = formData.get("lastname") as string
        const phone = formData.get("phone") as string
        const country = formData.get("country") as string
        const state = formData.get("state") as string
        const city = formData.get("city") as string
        const postalcode = formData.get("postalcode") as string
        const address = formData.get("address") as string
        const accountNumber = formData.get("accountNumber") as string
        const bankName = formData.get("bankName") as string
        const accountName = formData.get("accountName") as string
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS)

        const user = await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                firstname,
                lastname,
                phone,
                country,
                state,
                city,
                postalcode,
                address,
                accountNumber,
                bankName,
                accountName
            }
        })

        // Generate JWT token for the new user
        const token = generateToken({
            userId: user.id,
            email: user.email,
        })

        // Set HTTP-only cookie with the JWT token
        const cookieStore = await cookies()
        cookieStore.set("auth-token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 7, // 7 days
            path: "/",
        })

        return { success: true }
    } catch (error) {
        console.error("Signup error:", error)
        return { success: false, error: "An error occurred during signup" }
    }
}

export async function ChangePassword(formData: FormData) {
    try {
        const email = formData.get("email") as string
        const oldPassword = formData.get("oldPassword") as string
        const newPassword = formData.get("newPassword") as string
        const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS)

        const user = await prisma.user.findUnique({
            where: { email },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        const isValid = await bcrypt.compare(oldPassword, user.password)
        if (!isValid) {
            return { success: false, error: "Invalid password" }
        }

        await prisma.user.update({
            where: { email },
            data: { password: hashedPassword }
        })

        return { success: true }
    } catch (error) {
        console.error("Change password error:", error)
        return { success: false, error: "An error occurred during password change" }
    }
}

export async function updateAddress(formData: FormData) {
    try {
        const email = formData.get("email") as string
        const phone = formData.get("phone") as string
        const address = formData.get("address") as string
        const city = formData.get("city") as string
        const state = formData.get("state") as string
        const postalcode = formData.get("postalcode") as string
        const country = formData.get("country") as string

        const user = await prisma.user.findUnique({
            where: { email },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        await prisma.user.update({
            where: { email },
            data: { phone, address, city, state, postalcode, country }
        })

        return { success: true }
    } catch (error) {
        console.error("Update address error:", error)
        return { success: false, error: "An error occurred during address update" }
    }
}

export async function updateBankDetails(formData: FormData) {
    try {
        const email = formData.get("email") as string
        const accountNumber = formData.get("accountNumber") as string
        const bankName = formData.get("bankName") as string
        const accountName = formData.get("accountName") as string

        const user = await prisma.user.findUnique({
            where: { email },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        await prisma.user.update({
            where: { email },
            data: { accountNumber, bankName, accountName }
        })

        return { success: true }
    } catch (error) {
        console.error("Update bank details error:", error)
        return { success: false, error: "An error occurred during bank details update" }
    }
}

export async function getBanks() {
    try {
        const res = await fetch("https://nigerianbanks.xyz/")
        const data = await res.json()
        return data
    } catch (error) {
        console.error("Get banks error:", error)
        return { success: false, error: "An error occurred while fetching banks" }
    }
}

export async function verifyBankAccount(accountNumber: string, bankCode: string) {
    try {
        const res = await fetch(`https://api.paystack.co/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            }
        })
        const data = await res.json()
        return data
    } catch (error) {
        console.error("Verify bank account error:", error)
        return { success: false, error: "An error occurred while verifying bank account" }
    }
}


export async function updateProfile(formData: FormData) {
    try {
        const email = formData.get("email") as string
        const newEmail = formData.get("newEmail") as string
        const firstname = formData.get("firstname") as string
        const lastname = formData.get("lastname") as string

        const user = await prisma.user.findUnique({
            where: { email },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        // Check if new email is already in use (if email is being changed)
        if (newEmail !== email) {
            const existingUser = await prisma.user.findUnique({
                where: { email: newEmail },
            })
            if (existingUser) {
                return { success: false, error: "Email is already in use" }
            }
        }

        await prisma.user.update({
            where: { email },
            data: { firstname, lastname, email: newEmail }
        })

        // If email was changed, generate a new JWT token with the updated email
        if (newEmail !== email) {
            const token = generateToken({
                userId: user.id,
                email: newEmail,
            })

            // Update the auth cookie with the new token
            const cookieStore = await cookies()
            cookieStore.set("auth-token", token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                maxAge: 60 * 60 * 24 * 7, // 7 days
                path: "/",
            })
        }

        return { success: true }
    } catch (error) {
        console.error("Update profile error:", error)
        return { success: false, error: "An error occurred during profile update" }
    }
}
