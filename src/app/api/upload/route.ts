import { NextRequest, NextResponse } from "next/server"
import cloudinary from "@/lib/cloudinary"
import { getSessionPayload } from "@/lib/jwt"
import { checkRateLimit } from "@/lib/rateLimit"
import { prisma } from "@/lib/prisma"

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const UPLOAD_FOLDER = "ZeroNaira"
const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
])

function hasValidImageSignature(buf: Buffer): boolean {
    if (buf.length < 12) return false
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
    ) {
        return true
    }
    // GIF: "GIF87a" or "GIF89a"
    const header6 = buf.subarray(0, 6).toString("ascii")
    if (header6 === "GIF87a" || header6 === "GIF89a") return true
    // WebP: "RIFF" .... "WEBP"
    if (
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
        return true
    }
    return false
}

export async function POST(request: NextRequest) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return NextResponse.json(
                { error: "Authentication required" },
                { status: 401 }
            )
        }

        const rl = checkRateLimit(`upload:${session.userId}`, 20, 60_000)
        if (!rl.allowed) {
            return NextResponse.json(
                {
                    error: `Too many uploads. Please wait ${rl.retryAfterSec}s.`,
                },
                { status: 429 }
            )
        }

        const formData = await request.formData()
        const file = formData.get("file")

        if (!(file instanceof File)) {
            return NextResponse.json(
                { error: "No valid file provided" },
                { status: 400 }
            )
        }

        if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
            return NextResponse.json(
                {
                    error: "Unsupported file type. Upload JPEG, PNG, WebP, or GIF.",
                },
                { status: 400 }
            )
        }

        if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
            return NextResponse.json(
                { error: "File size must be under 5MB" },
                { status: 400 }
            )
        }

        const bytes = await file.arrayBuffer()
        const buffer = Buffer.from(bytes)

        if (!hasValidImageSignature(buffer)) {
            return NextResponse.json(
                { error: "Invalid or corrupted image file" },
                { status: 400 }
            )
        }

        const base64 = buffer.toString("base64")
        const dataURI = `data:${file.type};base64,${base64}`

        const result = await cloudinary.uploader.upload(dataURI, {
            folder: UPLOAD_FOLDER,
            resource_type: "image",
            transformation: [{ quality: "auto", fetch_format: "auto" }],
        })

        return NextResponse.json({
            success: true,
            url: result.secure_url,
            publicId: result.public_id,
        })
    } catch (error) {
        console.error("Upload error:", error)
        return NextResponse.json({ error: "Upload failed" }, { status: 500 })
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const session = await getSessionPayload()
        if (!session) {
            return NextResponse.json(
                { error: "Authentication required" },
                { status: 401 }
            )
        }

        const body = await request.json().catch(() => null)
        const publicId =
            typeof body?.publicId === "string" ? body.publicId.trim() : ""

        if (
            !publicId ||
            !publicId.startsWith(`${UPLOAD_FOLDER}/`) ||
            publicId.includes("..")
        ) {
            return NextResponse.json(
                { error: "Invalid image identifier" },
                { status: 400 }
            )
        }

        // Prevent deleting an image attached to another user's product
        const attachedToOtherUser = await prisma.product.findFirst({
            where: {
                NOT: { userId: session.userId },
                OR: [
                    { mainImage: { contains: publicId } },
                    // Check if any product owned by someone else references this publicId
                ],
            },
            select: { id: true },
        })

        if (attachedToOtherUser) {
            return NextResponse.json(
                { error: "Unauthorized to delete this image" },
                { status: 403 }
            )
        }

        const result = await cloudinary.uploader.destroy(publicId, {
            resource_type: "image",
        })

        return NextResponse.json({
            success: true,
            result,
        })
    } catch (error) {
        console.error("Delete error:", error)
        return NextResponse.json({ error: "Delete failed" }, { status: 500 })
    }
}
