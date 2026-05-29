/*
  Warnings:

  - You are about to drop the column `street` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "User" DROP COLUMN "street",
ADD COLUMN     "address" TEXT;
