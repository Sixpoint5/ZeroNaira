import { prisma } from "@/lib/prisma"

const categories = [
    {
        name: 'Electronics',
        slug: 'electronics',
        description: 'Electronic devices, gadgets, and accessories'
    },
    {
        name: 'Clothing',
        slug: 'clothing',
        description: 'Apparel, fashion items, and accessories'
    },
    {
        name: 'Home & Garden',
        slug: 'home-garden',
        description: 'Home decor, furniture, and gardening items'
    },
    {
        name: 'Sports & Outdoors',
        slug: 'sports-outdoors',
        description: 'Sports equipment and outdoor gear'
    },
    {
        name: 'Books',
        slug: 'books',
        description: 'Books, magazines, and reading materials'
    },
    {
        name: 'Toys & Games',
        slug: 'toys-games',
        description: 'Toys, games, and entertainment items'
    },
    {
        name: 'Health & Beauty',
        slug: 'health-beauty',
        description: 'Health products, cosmetics, and beauty items'
    },
    {
        name: 'Automotive',
        slug: 'automotive',
        description: 'Car parts, accessories, and automotive items'
    },
    {
        name: 'Other',
        slug: 'other',
        description: 'Miscellaneous items'
    }
]

async function main() {
    console.log('Start seeding categories...')

    for (const category of categories) {
        const result = await prisma.category.upsert({
            where: { slug: category.slug },
            update: {},
            create: category,
        })
        console.log(`Created/Updated category: ${result.name}`)
    }

    console.log('Seeding finished.')
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
