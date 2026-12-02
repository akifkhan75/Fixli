-- AlterEnum
ALTER TYPE "VerificationCaseStatus" ADD VALUE 'EXPIRED';

-- AlterTable
ALTER TABLE "Dispute" ADD COLUMN     "appealReason" TEXT,
ADD COLUMN     "appealedAt" TIMESTAMP(3),
ADD COLUMN     "appealedById" TEXT,
ADD COLUMN     "firstResolvedById" TEXT;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "hiddenAt" TIMESTAMP(3),
ADD COLUMN     "hiddenReason" TEXT;

-- AlterTable
ALTER TABLE "VerificationCase" ADD COLUMN     "expiryNotifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Worker" ADD COLUMN     "noShowCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "VerificationCase_status_expiresAt_idx" ON "VerificationCase"("status", "expiresAt");

