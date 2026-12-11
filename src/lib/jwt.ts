import jwt from "jsonwebtoken"
import { cookies } from "next/headers"

const JWT_EXPIRES_IN = "7d" // Token expires in 7 days

const INSECURE_PLACEHOLDERS = new Set([
    "your-secret-key-change-this-in-production",
    "your-super-secret-jwt-key-change-this-in-production-use-a-long-random-string",
])

function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET
    if (!secret) {
        throw new Error(
            "CRITICAL: JWT_SECRET environment variable is not set."
        )
    }

    if (
        process.env.NODE_ENV === "production" &&
        (secret.length < 32 || INSECURE_PLACEHOLDERS.has(secret))
    ) {
        throw new Error(
            "CRITICAL: JWT_SECRET is weak or uses a placeholder value in production. Use a random 32+ byte secret."
        )
    }

    return secret
}

export interface JWTPayload {
    userId: string
    email: string
}

/**
 * Generate a signed JWT token for a user.
 */
export function generateToken(payload: JWTPayload): string {
    return jwt.sign(payload, getJwtSecret(), {
        expiresIn: JWT_EXPIRES_IN,
        algorithm: "HS256",
    })
}

/**
 * Verify and decode a JWT token.
 */
export function verifyToken(token: string): JWTPayload | null {
    try {
        const decoded = jwt.verify(token, getJwtSecret(), {
            algorithms: ["HS256"],
        }) as JWTPayload
        if (!decoded?.userId) return null
        return decoded
    } catch {
        return null
    }
}

/**
 * Reads and verifies the HTTP-only `auth-token` cookie from the current request.
 */
export async function getSessionPayload(): Promise<JWTPayload | null> {
    const cookieStore = await cookies()
    const token = cookieStore.get("auth-token")?.value
    if (!token) return null
    return verifyToken(token)
}
