-- AlterTable
ALTER TABLE "User" ADD COLUMN     "accountName" TEXT,
ADD COLUMN     "accountNumber" TEXT,
ADD COLUMN     "bankName" TEXT;

-- CreateTable
CREATE TABLE "Claims" (
    "id" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "productId" TEXT NOT NULL,
    "claimCreatorId" TEXT NOT NULL,
    "productOwnerId" TEXT NOT NULL,

    CONSTRAINT "Claims_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Claims_productId_idx" ON "Claims"("productId");

-- CreateIndex
CREATE INDEX "Claims_claimCreatorId_idx" ON "Claims"("claimCreatorId");

-- CreateIndex
CREATE INDEX "Claims_productOwnerId_idx" ON "Claims"("productOwnerId");

-- CreateIndex
CREATE INDEX "Claims_status_idx" ON "Claims"("status");

-- AddForeignKey
ALTER TABLE "Claims" ADD CONSTRAINT "Claims_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claims" ADD CONSTRAINT "Claims_claimCreatorId_fkey" FOREIGN KEY ("claimCreatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claims" ADD CONSTRAINT "Claims_productOwnerId_fkey" FOREIGN KEY ("productOwnerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
