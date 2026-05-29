"use client"

import { useState, useRef, ChangeEvent } from 'react'
import Image from 'next/image'
import { Upload, X, Loader2 } from 'lucide-react'

interface ImageUploadProps {
    value: string
    onChange: (url: string) => void
    folder?: string
    disabled?: boolean
    className?: string
}

export default function ImageUpload({
    value,
    onChange,
    folder = 'ZeroNaira',
    disabled = false,
    className = ''
}: ImageUploadProps) {
    const [isUploading, setIsUploading] = useState(false)
    const [error, setError] = useState<string>('')
    const fileInputRef = useRef<HTMLInputElement>(null)

    const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        // Validate file type
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
        if (!validTypes.includes(file.type)) {
            setError('Please upload a valid image file (JPEG, PNG, WebP, or GIF)')
            return
        }

        // Validate file size (max 5MB)
        const maxSize = 5 * 1024 * 1024 // 5MB
        if (file.size > maxSize) {
            setError('File size must be less than 5MB')
            return
        }

        setError('')
        setIsUploading(true)

        try {
            const formData = new FormData()
            formData.append('file', file)
            formData.append('folder', folder)

            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || 'Upload failed')
            }

            onChange(data.url)
        } catch (err) {
            console.error('Upload error:', err)
            setError(err instanceof Error ? err.message : 'Upload failed')
        } finally {
            setIsUploading(false)
            // Reset file input
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
        }
    }

    const handleRemove = () => {
        onChange('')
        setError('')
    }

    const handleClick = () => {
        if (!disabled && !isUploading) {
            fileInputRef.current?.click()
        }
    }

    return (
        <div className={`w-full ${className}`}>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={disabled || isUploading}
                className="hidden"
            />

            {value ? (
                <div className="relative w-full h-64 border-2 border-gray-300 rounded-lg overflow-hidden group">
                    <Image
                        src={value}
                        alt="Uploaded image"
                        fill
                        className="object-cover"
                    />
                    {!disabled && (
                        <button
                            onClick={handleRemove}
                            type="button"
                            className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-2 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                            aria-label="Remove image"
                        >
                            <X size={20} />
                        </button>
                    )}
                </div>
            ) : (
                <button
                    onClick={handleClick}
                    type="button"
                    disabled={disabled || isUploading}
                    className="w-full h-64 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center gap-3 hover:border-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isUploading ? (
                        <>
                            <Loader2 size={48} className="text-gray-400 animate-spin" />
                            <p className="text-sm text-gray-500 font-dm-mono">Uploading...</p>
                        </>
                    ) : (
                        <>
                            <Upload size={48} className="text-gray-400" />
                            <div className="text-center">
                                <p className="text-sm text-gray-600 font-dm-mono">Click to upload image</p>
                                <p className="text-xs text-gray-400 font-dm-mono mt-1">PNG, JPG, WebP or GIF (max 5MB)</p>
                            </div>
                        </>
                    )}
                </button>
            )}

            {error && (
                <p className="text-sm text-red-500 font-dm-mono mt-2">{error}</p>
            )}
        </div>
    )
}
