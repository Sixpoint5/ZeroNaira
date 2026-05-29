"use client"

import { useState } from 'react'
import ImageUpload from './ImageUpload'
import Image from 'next/image'
import { X } from 'lucide-react'

interface MultiImageUploadProps {
    value: string[]
    onChange: (urls: string[]) => void
    maxImages?: number
    folder?: string
    disabled?: boolean
}

export default function MultiImageUpload({
    value,
    onChange,
    maxImages = 5,
    folder = 'ZeroNaira',
    disabled = false
}: MultiImageUploadProps) {
    const [tempUrl, setTempUrl] = useState('')

    const handleImageUpload = (url: string) => {
        if (url && value.length < maxImages) {
            onChange([...value, url])
            setTempUrl('') // Reset temp URL after adding
        }
    }

    const removeImage = (index: number) => {
        onChange(value.filter((_, i) => i !== index))
    }

    const canAddMore = value.length < maxImages

    return (
        <div className="w-full">
            {/* Display uploaded images */}
            {value.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-4">
                    {value.map((url, index) => (
                        <div key={index} className="relative aspect-square border-2 border-gray-300 rounded-lg overflow-hidden group">
                            <Image
                                src={url}
                                alt={`Product image ${index + 1}`}
                                fill
                                className="object-cover"
                            />
                            {!disabled && (
                                <button
                                    onClick={() => removeImage(index)}
                                    type="button"
                                    className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                                    aria-label={`Remove image ${index + 1}`}
                                >
                                    <X size={16} />
                                </button>
                            )}
                            {index === 0 && (
                                <div className="absolute bottom-2 left-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded font-dm-mono">
                                    Main
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Upload new image */}
            {canAddMore && !disabled && (
                <div>
                    <ImageUpload
                        value={tempUrl}
                        onChange={handleImageUpload}
                        folder={folder}
                        disabled={disabled}
                    />
                    <p className="text-xs text-gray-500 font-dm-mono mt-2">
                        {value.length} of {maxImages} images uploaded
                        {value.length === 0 && ' (First image will be the main product image)'}
                    </p>
                </div>
            )}

            {!canAddMore && (
                <p className="text-sm text-gray-600 font-dm-mono">
                    Maximum number of images ({maxImages}) reached
                </p>
            )}
        </div>
    )
}
