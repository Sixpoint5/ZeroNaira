export type Product = {
    id: string
    name: string
    allowPrice: boolean
    description: string
    images: string[]
    category: string[]
    isAvailable: boolean
    createdAt: Date
    updatedAt: Date
    stock: number
    userId: string
}

export type User = {
    id: string
    email: string
    firstname: string
    lastname: string
    country: string
    state: string
    city: string
    postalcode: string
    address: string
    createdAt: Date
    updatedAt: Date
    products: Product[]
}
