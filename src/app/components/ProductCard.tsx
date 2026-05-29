"use client"
import Image from "next/image"
import { useRouter } from "next/navigation"

interface ProductCardProps {
    product: {
        id: string
        name: string
        description: string | null
        images: string[]
        mainImage: string | null
        isAvailable: boolean
        category: {
            id: string
            name: string
            slug: string
        }
    }
}

export default function ProductCard({ product }: ProductCardProps) {
    const displayImage = product.mainImage || product.images[0] || "/images/placeholder.svg"
    const router = useRouter()

    return (
        <div className="flex flex-col w-full rounded-sm cursor-pointer hover:opacity-80 transition-opacity" onClick={() => router.push(`/product/${product.id}`)}>
            <div className="bg-[#F0F0F0] flex flex-col items-center justify-center rounded-lg relative aspect-square">
                <p className={product.isAvailable ? "opacity-0 py-4  top-0" : "opacity-100 py-4 text-black font-dm-mono font-600 top-0"}>
                    {product.isAvailable ? "AVAILABLE" : "UNAVAILABLE"}
                </p>
                <div className="relative w-11/12 h-11/12">
                    <Image
                        src={displayImage}
                        alt={product.name}
                        fill
                        className="object-cover rounded"
                    />
                </div>
            </div>
            <div>
                <p className={product.isAvailable ? "opacity-100 py-2 text-black font-dm-mono font-600" : "opacity-30 py-2 text-black font-dm-mono font-600"}>
                    {product.name.toUpperCase()}
                </p>
                <div className="flex gap-2">
                    <p className="text-[#A8A8A8] font-dm-mono font-600">
                        #{product.category.name.toUpperCase()}
                    </p>
                </div>
            </div>
        </div>
    )
}
