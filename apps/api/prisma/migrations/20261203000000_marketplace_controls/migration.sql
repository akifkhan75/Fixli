-- AlterTable
ALTER TABLE "JobRequest" ADD COLUMN     "answers" JSONB;

-- AlterTable
ALTER TABLE "ServiceCategory" ADD COLUMN     "requiredCredentials" "VerificationType"[] DEFAULT ARRAY[]::"VerificationType"[],
ADD COLUMN     "riskLevel" TEXT NOT NULL DEFAULT 'LOW',
ADD COLUMN     "safetyTips" JSONB;

-- AlterTable
ALTER TABLE "SosDispatch" ADD COLUMN     "acceptSeconds" INTEGER;

-- CreateTable
CREATE TABLE "ServiceQuestion" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "issueCode" TEXT,
    "key" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "label" JSONB NOT NULL,
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ServiceQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceArea" (
    "id" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "radiusKm" INTEGER NOT NULL,
    "categoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceArea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmergencyClass" (
    "kind" TEXT NOT NULL,
    "categoryNames" TEXT[],
    "acceptSeconds" INTEGER,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmergencyClass_pkey" PRIMARY KEY ("kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceQuestion_categoryId_key_key" ON "ServiceQuestion"("categoryId", "key");

-- CreateIndex
CREATE INDEX "ServiceArea_countryCode_isActive_idx" ON "ServiceArea"("countryCode", "isActive");

-- AddForeignKey
ALTER TABLE "ServiceQuestion" ADD CONSTRAINT "ServiceQuestion_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ServiceCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Gas and water SOS requests are offered without asking for required documents.
ALTER TABLE "JobRequest" ADD COLUMN "skipDocuments" BOOLEAN NOT NULL DEFAULT false;

-- Matching looks for open safety reports about a professional on high-risk work.
CREATE INDEX "Incident_targetId_status_idx" ON "Incident"("targetId", "status");
