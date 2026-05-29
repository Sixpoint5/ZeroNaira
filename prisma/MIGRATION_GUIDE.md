# Database Schema Migration Guide

This guide will help you migrate your database to the new schema with Category table and updated Product model.

## Changes Made

### 1. **Category Model (New)**
- Added a new `Category` table with:
  - `id`: Unique identifier
  - `name`: Category name (unique)
  - `slug`: URL-friendly slug (unique, indexed)
  - `description`: Optional description
  - Timestamps (createdAt, updatedAt)

### 2. **Product Model Updates**
- **Added Fields:**
  - `price`: Float (nullable) - Product price
  - `mainImage`: String (nullable) - Main product image URL
  - `categoryId`: String - Foreign key to Category
  - `category`: Relation to Category model

- **Renamed Fields:**
  - `allowPrice` → `allowAnyPrice` (for clarity)
  - `stock` → `quantity` (for consistency)

- **Removed Fields:**
  - `category`: String[] (replaced with relation to Category table)

- **Added Indexes:**
  - `userId` - For faster user product queries
  - `categoryId` - For faster category filtering
  - `isAvailable` - For filtering available products
  - `createdAt` - For sorting by date

- **Added Cascade Delete:**
  - When a user is deleted, their products are also deleted

## Migration Steps

### Step 1: Update package.json

Add the seed script to your `package.json`:

```json
{
  "prisma": {
    "seed": "ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts"
  }
}
```

### Step 2: Install ts-node (if not already installed)

```bash
npm install -D ts-node
```

### Step 3: Create Migration

Run the following command to create a migration:

```bash
npx prisma migrate dev --name add-category-and-update-product
```

This will:
- Create a new migration file
- Apply the migration to your database
- Regenerate Prisma Client

### Step 4: Seed Categories

After the migration, seed the database with initial categories:

```bash
npx prisma db seed
```

### Step 5: Verify Migration

Check that everything worked:

```bash
npx prisma studio
```

This will open Prisma Studio where you can see:
- The new Category table with 9 categories
- The updated Product table structure

## Important Notes

### ⚠️ Breaking Changes

1. **Existing Products**: If you have existing products in your database, you'll need to:
   - Manually assign them to categories, OR
   - Delete existing products before migration

2. **Category Field**: The old `category: String[]` field is replaced with a relation to the Category table.

### Migration Strategies

#### Option A: Fresh Database (Recommended for Development)
If you're in development and can reset your database:

```bash
npx prisma migrate reset
```

This will:
- Drop the database
- Create a new database
- Run all migrations
- Run the seed file

#### Option B: Keep Existing Data
If you need to keep existing data, you'll need to:

1. Create a custom migration script to:
   - Map old category strings to new Category IDs
   - Update existing products with categoryId

2. Example migration script (create in `prisma/migrations/custom-data-migration.ts`):

```typescript
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function migrateProducts() {
  // Get all categories
  const categories = await prisma.category.findMany()
  
  // Get all products (this will fail if categoryId is required)
  // You may need to make categoryId optional temporarily
  const products = await prisma.product.findMany()
  
  for (const product of products) {
    // Map old category to new category
    const categoryName = product.category[0] // Assuming first category
    const category = categories.find(c => c.name === categoryName)
    
    if (category) {
      await prisma.product.update({
        where: { id: product.id },
        data: { categoryId: category.id }
      })
    }
  }
}

migrateProducts()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
```

## Testing the Changes

After migration, test the following:

1. **Create a Product**:
```typescript
const product = await prisma.product.create({
  data: {
    name: "Test Product",
    description: "Test description",
    price: 1000,
    allowAnyPrice: false,
    quantity: 10,
    images: ["https://example.com/image.jpg"],
    mainImage: "https://example.com/image.jpg",
    userId: "user-id",
    categoryId: "category-id"
  }
})
```

2. **Query Products by Category**:
```typescript
const products = await prisma.product.findMany({
  where: {
    categoryId: "category-id"
  },
  include: {
    category: true,
    user: true
  }
})
```

3. **Get All Categories with Product Count**:
```typescript
const categories = await prisma.category.findMany({
  include: {
    _count: {
      select: { products: true }
    }
  }
})
```

## Rollback

If you need to rollback the migration:

```bash
npx prisma migrate resolve --rolled-back <migration-name>
```

Then manually revert the schema changes.

## Next Steps

1. Update your API routes to use the new schema
2. Update the listItem page to fetch categories from the database
3. Update product queries to include category relations
4. Add category filtering to your product list page

For more information, see the [Prisma Migration Documentation](https://www.prisma.io/docs/concepts/components/prisma-migrate)
