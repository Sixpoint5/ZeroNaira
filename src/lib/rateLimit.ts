import { headers } from "next/headers"

const buckets = new Map<string, { count: number; resetAt: number }>()
let lastCleanupAt = 0
const CLEANUP_INTERVAL_MS = 60_000

function cleanupExpiredBuckets(now: number) {
    if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return
    lastCleanupAt = now
    for (const [key, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
            buckets.delete(key)
        }
    }
}

/**
 * Fixed-window rate limiter for Next.js API routes and Server Actions.
 */
export function checkRateLimit(
    key: string,
    limit: number,
    windowMs: number
): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now()
    cleanupExpiredBuckets(now)

    const entry = buckets.get(key)
    if (!entry || entry.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs })
        return { allowed: true, retryAfterSec: 0 }
    }

    if (entry.count >= limit) {
        return {
            allowed: false,
            retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        }
    }

    entry.count += 1
    return { allowed: true, retryAfterSec: 0 }
}

/**
 * Extracts best-effort client IP from request headers for rate limiting.
 */
export async function getClientIp(): Promise<string> {
    try {
        const hdrs = await headers()
        const forwarded = hdrs.get("x-forwarded-for")
        if (forwarded) {
            const first = forwarded.split(",")[0]?.trim()
            if (first) return first
        }
        return hdrs.get("x-real-ip")?.trim() || "unknown"
    } catch {
        return "unknown"
    }
}
