-- AlterTable
ALTER TABLE "JobAiAnalysis" ADD COLUMN     "costMicros" INTEGER,
ADD COLUMN     "inputTokens" INTEGER,
ADD COLUMN     "outputTokens" INTEGER,
ADD COLUMN     "overridden" BOOLEAN,
ADD COLUMN     "safetyFlag" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "FraudSignal" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "detail" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "dismissedById" TEXT,
    "dismissNote" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FraudSignal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FraudSignal_key_key" ON "FraudSignal"("key");

-- CreateIndex
CREATE INDEX "FraudSignal_status_lastSeenAt_idx" ON "FraudSignal"("status", "lastSeenAt");

-- CreateIndex
CREATE INDEX "FraudSignal_userId_idx" ON "FraudSignal"("userId");

-- CreateIndex
CREATE INDEX "JobAiAnalysis_createdAt_idx" ON "JobAiAnalysis"("createdAt");

