"use server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { generateToken, getSessionPayload } from "@/lib/jwt"
import { checkRateLimit, getClientIp } from "@/lib/rateLimit"
import {
    fetchUpdatedBankList,
    resolveBankAccount,
} from "@/lib/bankVerification"
import {
    ensureUserSubAccount,
    ensureBachsPayoutDestination,
} from "@/lib/bachs"

const SALT_ROUNDS = 12

function buildPhoneVariants(rawPhone: string): string[] {
    const trimmed = rawPhone.trim()
    if (!trimmed) return []

    const compact = trimmed.replace(/[\s\-()]/g, "")
    const variants = new Set<string>([trimmed, compact])

    const ngMatch = compact.match(/^(?:\+?234|0)([789]\d{9})$/)
    if (ngMatch) {
        const subscriber = ngMatch[1]
        variants.add(`0${subscriber}`)
        variants.add(`+234${subscriber}`)
        variants.add(`234${subscriber}`)
    }

    return Array.from(variants).filter(Boolean)
}

/**
 * Checks unique constraints for each signup step before allowing the user to proceed.
 */
export async function validateSignupStep(params: {
    step: 1 | 2 | 3
    email?: string
    phone?: string
    accountNumber?: string
    bankCode?: string
    bankName?: string
}): Promise<{ valid: boolean; error?: string }> {
    const ip = await getClientIp()
    const rl = checkRateLimit(`signup_step:${ip}`, 20, 60_000)
    if (!rl.allowed) {
        return {
            valid: false,
            error: `Too many verification requests. Please wait ${rl.retryAfterSec}s.`,
        }
    }

    try {
        if (params.step === 1) {
            const normalizedEmail = (params.email || "").trim().toLowerCase()
            if (
                !normalizedEmail ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
            ) {
                return {
                    valid: false,
                    error: "Please enter a valid email address",
                }
            }

            const existingEmail = await prisma.user.findFirst({
                where: {
                    email: { equals: normalizedEmail, mode: "insensitive" },
                },
                select: { id: true },
            })

            if (existingEmail) {
                return {
                    valid: false,
                    error: "An account with this email address already exists",
                }
            }

            return { valid: true }
        }

        if (params.step === 2) {
            const phoneVariants = buildPhoneVariants(params.phone || "")
            if (phoneVariants.length === 0) {
                return {
                    valid: false,
                    error: "Please enter a valid phone number",
                }
            }

            const existingPhone = await prisma.user.findFirst({
                where: {
                    phone: { in: phoneVariants },
                },
                select: { id: true },
            })

            if (existingPhone) {
                return {
                    valid: false,
                    error: "This phone number is already linked to an existing account",
                }
            }

            return { valid: true }
        }

        if (params.step === 3) {
            const cleanAccount = (params.accountNumber || "")
                .trim()
                .replace(/\D/g, "")
            const cleanBankCode = (params.bankCode || "").trim()
            const cleanBankName = (params.bankName || "").trim()

            if (!cleanAccount || cleanAccount.length !== 10) {
                return {
                    valid: false,
                    error: "Account number must be 10 digits",
                }
            }

            const bankFilters = [
                ...(cleanBankCode ? [{ bankCode: cleanBankCode }] : []),
                ...(cleanBankName
                    ? [
                          {
                              bankName: {
                                  equals: cleanBankName,
                                  mode: "insensitive" as const,
                              },
                          },
                      ]
                    : []),
            ]

            const existingBank = await prisma.user.findFirst({
                where: {
                    accountNumber: cleanAccount,
                    ...(bankFilters.length > 0 ? { OR: bankFilters } : {}),
                },
                select: { id: true },
            })

            if (existingBank) {
                return {
                    valid: false,
                    error: "This bank account is already linked to an existing account",
                }
            }

            return { valid: true }
        }

        return { valid: true }
    } catch (error) {
        console.error("Validate signup step error:", error)
        return {
            valid: false,
            error: "Could not verify details right now. Please try again.",
        }
    }
}

async function syncUserBachsDestination(params: {
    userId: string
    bankCode?: string | null
    bankName?: string | null
    accountNumber?: string | null
    accountName?: string | null
}) {
    if (!process.env.BACHS_API_KEY) return

    try {
        const subAccountRes = await ensureUserSubAccount(params.userId)
        if (
            subAccountRes.success &&
            subAccountRes.subAccountCode &&
            params.bankCode &&
            params.bankName &&
            params.accountNumber &&
            params.accountName
        ) {
            await ensureBachsPayoutDestination({
                accountId: subAccountRes.subAccountCode,
                bankCode: params.bankCode,
                bankName: params.bankName,
                accountNumber: params.accountNumber,
                accountName: params.accountName,
            })
        }
    } catch (err) {
        console.warn("Bachs subaccount/destination sync warning:", err)
    }
}

export async function login(formData: FormData) {
    try {
        const email = ((formData.get("email") as string) || "").trim()
        const password = (formData.get("password") as string) || ""

        if (!email || !password) {
            return { success: false, error: "Email and password are required" }
        }

        const ip = await getClientIp()
        const rl = checkRateLimit(
            `login:${ip}:${email.toLowerCase()}`,
            5,
            15 * 60_000
        )
        if (!rl.allowed) {
            return {
                success: false,
                error: `Too many login attempts. Try again in ${Math.ceil(
                    rl.retryAfterSec / 60
                )} min.`,
            }
        }

        const user = await prisma.user.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
        })
        if (!user) {
            return { success: false, error: "Invalid email or password" }
        }

        const isValid = await bcrypt.compare(password, user.password)
        if (!isValid) {
            return { success: false, error: "Invalid email or password" }
        }

        const token = generateToken({
            userId: user.id,
            email: user.email,
        })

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
        const ip = await getClientIp()
        const rl = checkRateLimit(`signup:${ip}`, 5, 15 * 60_000)
        if (!rl.allowed) {
            return {
                success: false,
                error: `Too many signup attempts. Try again in ${Math.ceil(
                    rl.retryAfterSec / 60
                )} min.`,
            }
        }

        const email = ((formData.get("email") as string) || "")
            .trim()
            .toLowerCase()
        const password = (formData.get("password") as string) || ""
        const firstname = ((formData.get("firstname") as string) || "").trim()
        const lastname = ((formData.get("lastname") as string) || "").trim()
        const phone = ((formData.get("phone") as string) || "").trim()
        const country = ((formData.get("country") as string) || "").trim()
        const state = ((formData.get("state") as string) || "").trim()
        const city = ((formData.get("city") as string) || "").trim()
        const postalcode = ((formData.get("postalcode") as string) || "").trim()
        const address = ((formData.get("address") as string) || "").trim()
        const accountNumber = (
            (formData.get("accountNumber") as string) || ""
        )
            .trim()
            .replace(/\D/g, "")
        const bankName = ((formData.get("bankName") as string) || "").trim()
        const bankCode =
            ((formData.get("bankCode") as string) || "").trim() || null
        let accountName = (
            (formData.get("accountName") as string) || ""
        ).trim()

        if (!password || password.length < 8) {
            return {
                success: false,
                error: "Password must be at least 8 characters long",
            }
        }

        // Re-verify all unique constraints server-side before creating account
        const step1Check = await validateSignupStep({ step: 1, email })
        if (!step1Check.valid) {
            return { success: false, error: step1Check.error }
        }

        const step2Check = await validateSignupStep({ step: 2, phone })
        if (!step2Check.valid) {
            return { success: false, error: step2Check.error }
        }

        const step3Check = await validateSignupStep({
            step: 3,
            accountNumber,
            bankCode: bankCode || undefined,
            bankName,
        })
        if (!step3Check.valid) {
            return { success: false, error: step3Check.error }
        }

        // Re-verify bank account holder name on server when Bachs is configured
        if (process.env.BACHS_API_KEY && bankCode) {
            const resolved = await resolveBankAccount(accountNumber, bankCode)
            if (!resolved.verified || !resolved.accountName) {
                return {
                    success: false,
                    error:
                        resolved.error ||
                        "Could not verify bank account details",
                }
            }
            accountName = resolved.accountName
        }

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
                bankCode,
                accountName,
            },
        })

        await syncUserBachsDestination({
            userId: user.id,
            bankCode,
            bankName,
            accountNumber,
            accountName,
        })

        const token = generateToken({
            userId: user.id,
            email: user.email,
        })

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
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Authentication required" }
        }

        const oldPassword = (formData.get("oldPassword") as string) || ""
        const newPassword = (formData.get("newPassword") as string) || ""

        if (!oldPassword || !newPassword) {
            return {
                success: false,
                error: "Both current and new passwords are required",
            }
        }

        if (newPassword.length < 8) {
            return {
                success: false,
                error: "New password must be at least 8 characters long",
            }
        }

        const user = await prisma.user.findUnique({
            where: { id: session.userId },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        const isValid = await bcrypt.compare(oldPassword, user.password)
        if (!isValid) {
            return { success: false, error: "Current password is incorrect" }
        }

        const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS)

        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword },
        })

        return { success: true }
    } catch (error) {
        console.error("Change password error:", error)
        return {
            success: false,
            error: "An error occurred during password change",
        }
    }
}

export async function updateAddress(formData: FormData) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Authentication required" }
        }

        const phone = ((formData.get("phone") as string) || "").trim()
        const address = ((formData.get("address") as string) || "").trim()
        const city = ((formData.get("city") as string) || "").trim()
        const state = ((formData.get("state") as string) || "").trim()
        const postalcode = ((formData.get("postalcode") as string) || "").trim()
        const country = ((formData.get("country") as string) || "").trim()

        if (!phone || !address || !country || !state) {
            return {
                success: false,
                error: "Please fill in all required address fields",
            }
        }

        const phoneVariants = buildPhoneVariants(phone)
        if (phoneVariants.length > 0) {
            const existingPhone = await prisma.user.findFirst({
                where: {
                    phone: { in: phoneVariants },
                    NOT: { id: session.userId },
                },
                select: { id: true },
            })
            if (existingPhone) {
                return {
                    success: false,
                    error: "This phone number is already linked to another account",
                }
            }
        }

        await prisma.user.update({
            where: { id: session.userId },
            data: { phone, address, city, state, postalcode, country },
        })

        return { success: true }
    } catch (error) {
        console.error("Update address error:", error)
        return {
            success: false,
            error: "An error occurred during address update",
        }
    }
}

export async function updateBankDetails(formData: FormData) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Authentication required" }
        }

        const accountNumber = (
            (formData.get("accountNumber") as string) || ""
        )
            .trim()
            .replace(/\D/g, "")
        const bankName = ((formData.get("bankName") as string) || "").trim()
        const bankCode =
            ((formData.get("bankCode") as string) || "").trim() || null
        let accountName = (
            (formData.get("accountName") as string) || ""
        ).trim()

        if (!accountNumber || accountNumber.length !== 10 || !bankName) {
            return {
                success: false,
                error: "Valid 10-digit account number and bank are required",
            }
        }

        const user = await prisma.user.findUnique({
            where: { id: session.userId },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        const bankFilters = [
            ...(bankCode ? [{ bankCode }] : []),
            { bankName: { equals: bankName, mode: "insensitive" as const } },
        ]
        const duplicateBank = await prisma.user.findFirst({
            where: {
                accountNumber,
                OR: bankFilters,
                NOT: { id: user.id },
            },
            select: { id: true },
        })
        if (duplicateBank) {
            return {
                success: false,
                error: "This bank account is already linked to another account",
            }
        }

        const effectiveBankCode = bankCode || user.bankCode
        if (process.env.BACHS_API_KEY && effectiveBankCode) {
            const resolved = await resolveBankAccount(
                accountNumber,
                effectiveBankCode
            )
            if (!resolved.verified || !resolved.accountName) {
                return {
                    success: false,
                    error:
                        resolved.error ||
                        "Bank account could not be verified with Bachs",
                }
            }
            accountName = resolved.accountName
        }

        await prisma.user.update({
            where: { id: user.id },
            data: {
                accountNumber,
                bankName,
                ...(bankCode ? { bankCode } : {}),
                accountName,
            },
        })

        await syncUserBachsDestination({
            userId: user.id,
            bankCode: effectiveBankCode,
            bankName,
            accountNumber,
            accountName,
        })

        return { success: true }
    } catch (error) {
        console.error("Update bank details error:", error)
        return {
            success: false,
            error: "An error occurred during bank details update",
        }
    }
}

export async function getBanks() {
    try {
        return await fetchUpdatedBankList()
    } catch (error) {
        console.error("Get banks error:", error)
        return []
    }
}

export async function verifyBankAccount(
    accountNumber: string,
    bankCode: string,
    options?: { checkUniqueForSignup?: boolean; bankName?: string }
) {
    try {
        const ip = await getClientIp()
        const rl = checkRateLimit(`bank_verify:${ip}`, 15, 60_000)
        if (!rl.allowed) {
            return {
                status: false,
                message: `Too many bank verification attempts. Try again in ${rl.retryAfterSec}s.`,
            }
        }

        if (options?.checkUniqueForSignup) {
            const uniqueCheck = await validateSignupStep({
                step: 3,
                accountNumber,
                bankCode,
                bankName: options.bankName,
            })
            if (!uniqueCheck.valid) {
                return {
                    status: false,
                    message:
                        uniqueCheck.error ||
                        "This bank account is already linked to an existing account",
                }
            }
        }

        const resolved = await resolveBankAccount(accountNumber, bankCode)
        if (resolved.verified && resolved.accountName) {
            return {
                status: true,
                data: {
                    account_name: resolved.accountName,
                    account_number: resolved.accountNumber,
                    bank_code: resolved.bankCode,
                    bank_name: resolved.bankName,
                },
            }
        }
        return {
            status: false,
            message: resolved.error || "Failed to verify bank account",
        }
    } catch (error) {
        console.error("Verify bank account error:", error)
        return {
            status: false,
            message: "An error occurred while verifying bank account",
        }
    }
}

export async function updateProfile(formData: FormData) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return { success: false, error: "Authentication required" }
        }

        const newEmail = ((formData.get("newEmail") as string) || "")
            .trim()
            .toLowerCase()
        const firstname = ((formData.get("firstname") as string) || "").trim()
        const lastname = ((formData.get("lastname") as string) || "").trim()

        if (
            !newEmail ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail) ||
            !firstname ||
            !lastname
        ) {
            return {
                success: false,
                error: "Valid first name, last name, and email are required",
            }
        }

        const user = await prisma.user.findUnique({
            where: { id: session.userId },
        })

        if (!user) {
            return { success: false, error: "User not found" }
        }

        if (newEmail.toLowerCase() !== user.email.toLowerCase()) {
            const existingUser = await prisma.user.findFirst({
                where: {
                    email: { equals: newEmail, mode: "insensitive" },
                    NOT: { id: user.id },
                },
            })
            if (existingUser) {
                return { success: false, error: "Email is already in use" }
            }
        }

        await prisma.user.update({
            where: { id: user.id },
            data: { firstname, lastname, email: newEmail },
        })

        if (newEmail !== user.email) {
            const token = generateToken({
                userId: user.id,
                email: newEmail,
            })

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
        return {
            success: false,
            error: "An error occurred during profile update",
        }
    }
}
