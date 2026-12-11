"use client"

import SearchFilterBar from "./components/SearchFilterBar"
import Image from "next/image"
import ProductCard from "./components/ProductCard"
import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"

interface Product {
  id: string
  name: string
  description: string | null
  price: number | null
  allowAnyPrice: boolean
  images: string[]
  mainImage: string | null
  quantity: number
  isAvailable: boolean
  createdAt: Date
  updatedAt: Date
  category: {
    id: string
    name: string
    slug: string
  }
  user: {
    id: string
    firstname: string | null
    lastname: string | null
    city: string | null
    state: string | null
  }
}

function HomeContent() {
  const searchParams = useSearchParams()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true)
      setError(null)

      try {
        // Build query string from search params
        const params = new URLSearchParams()

        const search = searchParams.get('q')
        const categoryId = searchParams.get('categoryId')
        const sortBy = searchParams.get('sortBy')
        const sortOrder = searchParams.get('sortOrder')

        if (search) params.set('search', search)
        if (categoryId) params.set('categoryId', categoryId)
        if (sortBy) params.set('sortBy', sortBy)
        if (sortOrder) params.set('sortOrder', sortOrder)

        // Always show available products
        params.set('isAvailable', 'true')

        const response = await fetch(`/api/products?${params.toString()}`)
        const data = await response.json()

        if (data.success) {
          setProducts(data.products)
        } else {
          setError(data.error || 'Failed to fetch products')
        }
      } catch (err) {
        console.error('Error fetching products:', err)
        setError('Failed to load products')
      } finally {
        setLoading(false)
      }
    }

    fetchProducts()
  }, [searchParams])

  return (
    <div className="flex flex-col min-h-screen">
      <div className="flex gap-5 items-center md:px-10 lg:px-10 xl:px-80 2xl:px-100 py-10 px-10">
        <SearchFilterBar />
      </div>
      <div className="flex gap-5 flex-1">
        <div className="hidden xl:flex 2xl:flex flex-col gap-5 px-10 w-80 fixed h-4/5 justify-between">
          <div>
            <h1 className="font-700 text-5xl text-black font-thunder">GET ANYTHING<br />FOR NOTHING</h1>
            <p className="font-400 text-sm text-[#1E1E1E] font-dm-mono">Promoting Generousity and<br />community.</p>
          </div>
          <Image src="/images/side.svg" alt="hero" width={500} height={500} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 flex-1 px-10 md:px-10 lg:px-10 xl:px-80 2xl:px-100 py-6 justify-items-center">
          {loading ? (
            <div className="col-span-full flex items-center justify-center py-20">
              <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">LOADING PRODUCTS...</p>
            </div>
          ) : error ? (
            <div className="col-span-full flex items-center justify-center py-20">
              <p className="font-400 text-sm text-red-500 font-dm-mono">{error}</p>
            </div>
          ) : products.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center py-20 gap-3">
              <p className="font-400 text-lg text-[#A8A8A8] font-dm-mono">NO PRODUCTS FOUND</p>
              <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">Try adjusting your filters or search query</p>
            </div>
          ) : (
            products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <p className="font-400 text-sm text-[#A8A8A8] font-dm-mono">
            LOADING PRODUCTS...
          </p>
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  )
}
