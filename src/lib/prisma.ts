import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { Pool } from "pg"

// Bump when schema models/fields change so HMR in `next dev` drops stale cached clients
const SCHEMA_REVISION = "2026-12-07-bachs-shipping-v2"

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined
    pgPool: Pool | undefined
    prismaSchemaRev: string | undefined
}

const pool =
    globalForPrisma.pgPool ??
    new Pool({
        connectionString: process.env.DATABASE_URL,
    })

function createPrismaClient() {
    const adapter = new PrismaPg(pool)
    return new PrismaClient({
        adapter,
        log: ["query", "error", "warn"],
    })
}

const isStaleClient =
    Boolean(globalForPrisma.prisma) &&
    globalForPrisma.prismaSchemaRev !== SCHEMA_REVISION

export const prisma =
    !isStaleClient && globalForPrisma.prisma
        ? globalForPrisma.prisma
        : createPrismaClient()

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pgPool = pool
    globalForPrisma.prisma = prisma
    globalForPrisma.prismaSchemaRev = SCHEMA_REVISION
}
