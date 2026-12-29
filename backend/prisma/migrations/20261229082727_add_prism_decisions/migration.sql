-- CreateTable
CREATE TABLE "PrismDecision" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "model" VARCHAR(64) NOT NULL DEFAULT 'sarvam-prism',
    "relevanceChoice" VARCHAR(32) NOT NULL,
    "relevanceConfidence" DOUBLE PRECISION,
    "relevanceProbabilities" JSONB NOT NULL DEFAULT '{}',
    "addressesQuestion" JSONB NOT NULL DEFAULT '{}',
    "containsEvidence" JSONB NOT NULL DEFAULT '{}',
    "containsExamples" JSONB NOT NULL DEFAULT '{}',
    "specificityScore" DOUBLE PRECISION,
    "specificityLevel" VARCHAR(32),
    "specificityProbabilities" JSONB NOT NULL DEFAULT '{}',
    "isLowConfidence" BOOLEAN NOT NULL DEFAULT false,
    "needsReview" BOOLEAN NOT NULL DEFAULT false,
    "rawAnswers" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrismDecision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrismDecision_reportId_key" ON "PrismDecision"("reportId");

-- AddForeignKey
ALTER TABLE "PrismDecision" ADD CONSTRAINT "PrismDecision_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "InterviewReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
