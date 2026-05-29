"use client"

import { useState, FormEvent } from "react"
import ProductImageUpload from "@/app/components/ProductImageUpload"
import { useAuth, useToast } from "@/contexts"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import Image from "next/image"
import { createProduct } from "@/app/actions/product"

interface Category {
    id: string
    name: string
    slug: string
    description: string | null
    _count: {
        products: number
    }
}

const ListItemPage = () => {
    const { isLoggedIn, isLoading } = useAuth()
    const router = useRouter()
    const toast = useToast()

    const [images, setImages] = useState<string[]>([])
    const [mainImage, setMainImage] = useState<string | null>(images[0] || null)
    const [title, setTitle] = useState("")
    const [description, setDescription] = useState("")
    const [categoryId, setCategoryId] = useState("")
    const [price, setPrice] = useState("")
    const [allowAnyPrice, setAllowAnyPrice] = useState(false)
    const [quantity, setQuantity] = useState("")
    const [weight, setWeight] = useState("")
    const [height, setHeight] = useState("")
    const [width, setWidth] = useState("")
    const [length, setLength] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [categories, setCategories] = useState<Category[]>([])
    const [categoriesLoading, setCategoriesLoading] = useState(true)


    useEffect(() => {
        if (!isLoading && !isLoggedIn) {
            router.push("/auth/login")
        }
    }, [isLoggedIn, isLoading, router])

    // Fetch categories from database
    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const response = await fetch('/api/categories')
                const data = await response.json()

                if (data.success) {
                    setCategories(data.categories)
                } else {
                    console.error('Failed to fetch categories:', data.error)
                }
            } catch (error) {
                console.error('Error fetching categories:', error)
            } finally {
                setCategoriesLoading(false)
            }
        }

        fetchCategories()
    }, [])

    if (isLoading) {
        return (
            <div className="flex flex-col min-h-screen w-full items-center justify-center">
                <p className="font-400 text-l text-[#A8A8A8] font-dm-mono">Loading...</p>
            </div>
        )
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)

        try {
            // Validate that we have at least one image
            if (images.length === 0) {
                toast.error("Please upload at least one image")
                setIsSubmitting(false)
                return
            }

            // Validate category is selected
            if (!categoryId) {
                toast.error("Please select a category")
                setIsSubmitting(false)
                return
            }

            // Create product data
            const productData = {
                name: title,
                description,
                categoryId,
                price: allowAnyPrice ? null : (price ? parseFloat(price) : null),
                allowAnyPrice,
                quantity: parseInt(quantity),
                weight: weight ? parseFloat(weight) : undefined,
                height: height ? parseFloat(height) : undefined,
                width: width ? parseFloat(width) : undefined,
                length: length ? parseFloat(length) : undefined,
                images,
                mainImage: mainImage || images[0]
            }

            // Call server action
            const result = await createProduct(productData)

            if (result.success) {
                toast.success("Product listed successfully!")
                router.push("/")
            } else {
                toast.error(result.error || "Failed to list product")
                setIsSubmitting(false)
            }
        } catch (error) {
            console.error("Error:", error)
            toast.error("Failed to list product")
            setIsSubmitting(false)
        }
    }

    return (
        <div className="flex flex-col min-h-screen w-full md:px-10 lg:px-10 xl:px-80 2xl:px-100 py-10 px-10">
            <h1 className="font-400 text-2xl text-black font-dm-mono mb-10">LIST AN ITEM</h1>

            <form onSubmit={handleSubmit} className="flex flex-col lg:flex-row gap-10 lg:gap-20">
                {/* Left Column - Images */}
                <div className="flex-1">
                    {/* Main Image Preview */}
                    <div className="w-full aspect-square bg-[#E5E5E5] mb-5 rounded relative overflow-hidden">
                        {mainImage ? (
                            <Image
                                src={mainImage}
                                alt="Main product image"
                                fill
                                className="object-cover"
                            />
                        ) : (
                            <div className="flex items-center justify-center h-full">
                                <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">NO IMAGE SELECTED</p>
                            </div>
                        )}
                    </div>

                    {mainImage && (
                        <p className="font-400 text-xs text-[#A8A8A8] font-dm-mono mb-5">
                            MAIN IMAGE
                        </p>
                    )}

                    {/* Image Upload Grid */}
                    <ProductImageUpload
                        images={images}
                        onChange={setImages}
                        maxImages={4}
                        setMainImage={setMainImage}
                    />
                </div>

                {/* Right Column - Form Fields */}
                <div className="flex-1 flex flex-col gap-6">
                    {/* Item Title */}
                    <div>
                        <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                            ITEM TITLE
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="TITLE"
                            className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            required
                        />
                    </div>

                    {/* Short Description */}
                    <div>
                        <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                            SHORT DESCRIPTION
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="SAY SOMETHING ABOUT THIS ITEM"
                            className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black resize-none"
                            rows={4}
                            required
                        />
                    </div>

                    {/* Category */}
                    <div>
                        <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                            CATEGORY
                        </label>
                        <select
                            value={categoryId}
                            onChange={(e) => setCategoryId(e.target.value)}
                            className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm bg-white cursor-pointer text-black"
                            required
                            disabled={categoriesLoading}
                        >
                            <option value="" className="text-black">
                                {categoriesLoading ? "LOADING CATEGORIES..." : "SELECT A CATEGORY"}
                            </option>
                            {categories.map((cat) => (
                                <option key={cat.id} className="text-black" value={cat.id}>{cat.name.toUpperCase()}</option>
                            ))}
                        </select>
                    </div>

                    {/* Price */}
                    <div>
                        {/* <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                            PRICE (OPTIONAL)
                        </label>
                        <input
                            type="number"
                            value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            placeholder="NGN"
                            className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            disabled={allowAnyPrice}
                        /> */}
                        <label className="flex items-center gap-2 mt-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={allowAnyPrice}
                                onChange={(e) => setAllowAnyPrice(e.target.checked)}
                                className="cursor-pointer"
                            />
                            <span className="font-400 text-sm text-black font-dm-mono">
                                ALLOW ANY PRICE
                            </span>
                        </label>
                    </div>

                    {/* Quantity */}
                    <div>
                        <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                            QUANTITY
                        </label>
                        <input
                            type="number"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            placeholder="0"
                            min="1"
                            className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            required
                        />
                    </div>

                    {/* Dimensions Section */}
                    <div className="border-t border-[#CFCFCF] pt-4">
                        <p className="font-400 text-sm text-black font-dm-mono mb-4">DIMENSIONS (OPTIONAL)</p>
                        
                        {/* Weight */}
                        <div className="mb-4">
                            <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                                WEIGHT (KG)
                            </label>
                            <input
                                type="number"
                                value={weight}
                                onChange={(e) => setWeight(e.target.value)}
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            />
                        </div>

                        {/* Height */}
                        <div className="mb-4">
                            <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                                HEIGHT (CM)
                            </label>
                            <input
                                type="number"
                                value={height}
                                onChange={(e) => setHeight(e.target.value)}
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            />
                        </div>

                        {/* Width */}
                        <div className="mb-4">
                            <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                                WIDTH (CM)
                            </label>
                            <input
                                type="number"
                                value={width}
                                onChange={(e) => setWidth(e.target.value)}
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            />
                        </div>

                        {/* Length */}
                        <div>
                            <label className="font-400 text-sm text-black font-dm-mono block mb-2">
                                LENGTH (CM)
                            </label>
                            <input
                                type="number"
                                value={length}
                                onChange={(e) => setLength(e.target.value)}
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className="w-full border border-[#CFCFCF] px-3 py-2 outline-none font-dm-mono text-sm placeholder:text-[#CFCFCF] text-black"
                            />
                        </div>
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={isSubmitting || images.length === 0}
                        className="w-full bg-black text-white py-3 font-dm-mono text-sm hover:bg-gray-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed mt-4"
                    >
                        {isSubmitting ? "LISTING..." : "FINISH"}
                    </button>
                </div>
            </form>
        </div>
    )
}

export default ListItemPage