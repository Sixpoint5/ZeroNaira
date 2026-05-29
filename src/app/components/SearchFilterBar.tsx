"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useState, useEffect } from "react"
import { Search, SlidersHorizontal } from "lucide-react"

interface Category {
    id: string
    name: string
    slug: string
}

export default function SearchFilterBar() {
    const router = useRouter()
    const params = useSearchParams()

    const [value, setValue] = useState(params.get("q") ?? "")
    const [open, setOpen] = useState(false)
    const [categories, setCategories] = useState<Category[]>([])
    const [selectedCategory, setSelectedCategory] = useState(params.get("categoryId") ?? "")

    // Fetch categories
    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const response = await fetch('/api/categories')
                const data = await response.json()
                if (data.success) {
                    setCategories(data.categories)
                }
            } catch (error) {
                console.error('Error fetching categories:', error)
            }
        }
        fetchCategories()
    }, [])

    function submit() {
        const p = new URLSearchParams(params.toString())
        value ? p.set("q", value) : p.delete("q")
        router.push(`?${p.toString()}`)
    }

    function handleCategoryChange(categoryId: string) {
        const p = new URLSearchParams(params.toString())
        if (categoryId) {
            p.set("categoryId", categoryId)
        } else {
            p.delete("categoryId")
        }
        setSelectedCategory(categoryId)
        router.push(`?${p.toString()}`)
    }

    return (
        <div className="flex items-center gap-3 flex-wrap">
            {/* Search */}
            <div className="relative flex items-center">
                <input
                    value={value}
                    onChange={(e) => {
                        if (e.target.value === "") {
                            setValue("")
                            submit()
                        }
                        setValue(e.target.value)
                    }}
                    onKeyDown={(e) => e.key === "Enter" && submit()}
                    placeholder="Search"
                    className="
            w-40
            focus:w-64
            transition-all
            duration-300
            rounded-full
            border
            border-solid
            border-black
            text-black
            px-10
            py-2
            text-sm
            outline-none
          "
                />

                <button
                    onClick={submit}
                    className="absolute left-3 text-black hover:text-gray-600 transition-colors cursor-pointer"
                    aria-label="Search"
                    type="button"
                >
                    <Search size={16} />
                </button>
            </div>

            {/* Category Filter */}
            <select
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="
                    border border-solid border-black
                    rounded-full
                    px-4
                    py-2
                    text-sm
                    text-black
                    bg-white
                    outline-none
                    cursor-pointer
                "
            >
                <option value="">ALL CATEGORIES</option>
                {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                        {cat.name.toUpperCase()}
                    </option>
                ))}
            </select>

            {/* Sort Filter */}
            <div className="relative">
                <button
                    onClick={() => setOpen((v) => !v)}
                    className="
            flex items-center gap-2
            border border-solid border-black
            rounded-full
            px-4
            py-2
            text-sm
            text-black
          "
                >
                    <SlidersHorizontal size={16} />
                    SORT
                </button>

                {open && <SortDropdown close={() => setOpen(false)} />}
            </div>
        </div>
    )
}

function SortDropdown({ close }: { close: () => void }) {
    const router = useRouter()
    const params = useSearchParams()

    function handleSort(sortBy: string, sortOrder: string) {
        const p = new URLSearchParams(params.toString())
        p.set("sortBy", sortBy)
        p.set("sortOrder", sortOrder)
        router.push(`?${p.toString()}`)
        close()
    }

    return (
        <div className="absolute right-0 mt-2 w-48 rounded-lg border border-solid border-black bg-white shadow-md z-10">
            <button
                onClick={() => handleSort("createdAt", "desc")}
                className="block w-full px-4 py-2 text-left hover:bg-gray-100 text-black text-sm font-dm-mono"
            >
                NEWEST FIRST
            </button>
            <button
                onClick={() => handleSort("createdAt", "asc")}
                className="block w-full px-4 py-2 text-left hover:bg-gray-100 text-black text-sm font-dm-mono"
            >
                OLDEST FIRST
            </button>
            <button
                onClick={() => handleSort("name", "asc")}
                className="block w-full px-4 py-2 text-left hover:bg-gray-100 text-black text-sm font-dm-mono"
            >
                NAME (A-Z)
            </button>
            <button
                onClick={() => handleSort("name", "desc")}
                className="block w-full px-4 py-2 text-left hover:bg-gray-100 text-black text-sm font-dm-mono"
            >
                NAME (Z-A)
            </button>
        </div>
    )
}
