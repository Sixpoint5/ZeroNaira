"use client"

import { useState } from 'react'
import Image from 'next/image'
import { Plus, X } from 'lucide-react'

interface ProductImageUploadProps {
    images: string[]
    onChange: (images: string[]) => void
    maxImages?: number
    setMainImage: (image: string | null) => void
}

export default function ProductImageUpload({
    images,
    onChange,
    maxImages = 4,
    setMainImage
}: ProductImageUploadProps) {
    const [isUploading, setIsUploading] = useState(false)

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files
        if (!files || images.length >= maxImages) return

        setIsUploading(true)

        try {
            const uploadPromises = Array.from(files).slice(0, maxImages - images.length).map(async (file) => {
                const formData = new FormData()
                formData.append('file', file)
                formData.append('folder', 'ZeroNaira')

                const response = await fetch('/api/upload', {
                    method: 'POST',
                    body: formData,
                })

                const data = await response.json()
                if (!response.ok) throw new Error(data.error)
                return data.url
            })

            const uploadedUrls = await Promise.all(uploadPromises)
            onChange([...images, ...uploadedUrls])
        } catch (error) {
            console.error('Upload error:', error)
            alert('Failed to upload images')
        } finally {
            setIsUploading(false)
        }
    }

    const removeImage = (index: number) => {
        onChange(images.filter((_, i) => i !== index))
    }

    const slots = Array.from({ length: maxImages }, (_, i) => i)

    return (
        <div>
            <p className="font-400 text-sm text-black font-dm-mono mb-2">
                PHOTOS {images.length}
            </p>
            <div className="grid grid-cols-4 gap-3">
                {slots.map((index) => {
                    const hasImage = images[index]

                    if (hasImage) {
                        return (
                            <div key={index} className="relative aspect-square border border-[#D9D9D9] rounded group">
                                <Image
                                    src={hasImage}
                                    alt={`Product ${index + 1}`}
                                    fill
                                    className="object-cover rounded"
                                    onClick={() => setMainImage(hasImage)}
                                />
                                <button
                                    type="button"
                                    onClick={() => removeImage(index)}
                                    className="absolute top-1 right-1 bg-black bg-opacity-70 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        )
                    }

                    if (index === images.length && images.length < maxImages) {
                        return (
                            <label
                                key={index}
                                className="aspect-square border border-[#D9D9D9] rounded flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors"
                            >
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                    disabled={isUploading}
                                    multiple
                                />
                                <Plus size={24} className="text-gray-400" />
                            </label>
                        )
                    }

                    return (
                        <div
                            key={index}
                            className="aspect-square border border-[#D9D9D9] rounded bg-gray-100"
                        />
                    )
                })}
            </div>
        </div>
    )
}
