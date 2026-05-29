"use client"

import { useState, FormEvent } from 'react'
import MultiImageUpload from '@/app/components/MultiImageUpload'
import ImageUpload from '@/app/components/ImageUpload'

/**
 * Example Product Listing Form
 * This demonstrates how to use the Cloudinary image upload components
 */
export default function ProductListingExample() {
    const [productImages, setProductImages] = useState<string[]>([])
    const [profileImage, setProfileImage] = useState<string>('')
    const [productName, setProductName] = useState('')
    const [description, setDescription] = useState('')

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()

        const productData = {
            name: productName,
            description,
            images: productImages,
            mainImage: productImages[0] || '',
            profileImage,
        }

        console.log('Product Data:', productData)

        // Here you would send this data to your API
        // Example:
        // const response = await fetch('/api/products', {
        //     method: 'POST',
        //     headers: { 'Content-Type': 'application/json' },
        //     body: JSON.stringify(productData),
        // })

        alert('Product data logged to console. Check the browser console!')
    }

    return (
        <div className="max-w-4xl mx-auto p-8">
            <h1 className="text-3xl font-bold mb-8 font-dm-mono">Product Listing Example</h1>

            <form onSubmit={handleSubmit} className="space-y-8">
                {/* Product Name */}
                <div>
                    <label className="block text-sm font-medium mb-2 font-dm-mono">
                        Product Name
                    </label>
                    <input
                        type="text"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 font-dm-mono"
                        placeholder="Enter product name"
                        required
                    />
                </div>

                {/* Description */}
                <div>
                    <label className="block text-sm font-medium mb-2 font-dm-mono">
                        Description
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-4 py-2 font-dm-mono"
                        placeholder="Enter product description"
                        rows={4}
                        required
                    />
                </div>

                {/* Multiple Product Images */}
                <div>
                    <label className="block text-sm font-medium mb-2 font-dm-mono">
                        Product Images (Max 5)
                    </label>
                    <MultiImageUpload
                        value={productImages}
                        onChange={setProductImages}
                        maxImages={5}
                        folder="products"
                    />
                </div>

                {/* Single Profile Image Example */}
                <div>
                    <label className="block text-sm font-medium mb-2 font-dm-mono">
                        Profile Image (Single Upload Example)
                    </label>
                    <ImageUpload
                        value={profileImage}
                        onChange={setProfileImage}
                        folder="profiles"
                    />
                </div>

                {/* Submit Button */}
                <button
                    type="submit"
                    className="w-full bg-black text-white py-3 rounded-lg font-dm-mono hover:bg-gray-800 transition-colors"
                >
                    Submit Product
                </button>
            </form>

            {/* Display Current Data */}
            <div className="mt-8 p-4 bg-gray-100 rounded-lg">
                <h2 className="font-bold mb-2 font-dm-mono">Current Form Data:</h2>
                <pre className="text-xs overflow-auto">
                    {JSON.stringify(
                        {
                            productName,
                            description,
                            productImages,
                            profileImage,
                        },
                        null,
                        2
                    )}
                </pre>
            </div>
        </div>
    )
}
