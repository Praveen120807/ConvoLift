-- CreateEnum
CREATE TYPE "TestAssessmentStatus" AS ENUM ('CONFIGURED', 'IN_PROGRESS', 'COMPLETING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "TestAssessment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "language" VARCHAR(16) NOT NULL DEFAULT 'en-IN',
    "proficiency" VARCHAR(32) NOT NULL,
    "category" VARCHAR(64) NOT NULL,
    "interviewType" VARCHAR(64) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "personality" VARCHAR(64) NOT NULL,
    "status" "TestAssessmentStatus" NOT NULL DEFAULT 'CONFIGURED',
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "elapsedSeconds" INTEGER NOT NULL DEFAULT 0,
    "overallScore" INTEGER,
    "assessedProficiency" VARCHAR(64),
    "skillScores" JSONB NOT NULL DEFAULT '{}',
    "strongestResponses" JSONB NOT NULL DEFAULT '[]',
    "weakestResponses" JSONB NOT NULL DEFAULT '[]',
    "grammarMistakes" JSONB NOT NULL DEFAULT '[]',
    "vocabularySuggestions" JSONB NOT NULL DEFAULT '[]',
    "pronunciationObservations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "communicationWeaknesses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "structureImprovements" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "recommendations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "closingStatement" TEXT,
    "summaryMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TestAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestTurn" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "turnIndex" INTEGER NOT NULL,
    "interviewerQuestion" TEXT NOT NULL,
    "candidateTranscript" TEXT,
    "detectedLanguage" VARCHAR(16),
    "audioDurationSeconds" INTEGER,
    "speechMetrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "TestTurn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TestAssessment_userId_createdAt_idx" ON "TestAssessment"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "TestAssessment_userId_status_idx" ON "TestAssessment"("userId", "status");

-- CreateIndex
CREATE INDEX "TestTurn_assessmentId_createdAt_idx" ON "TestTurn"("assessmentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TestTurn_assessmentId_turnIndex_key" ON "TestTurn"("assessmentId", "turnIndex");

-- AddForeignKey
ALTER TABLE "TestAssessment" ADD CONSTRAINT "TestAssessment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestTurn" ADD CONSTRAINT "TestTurn_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "TestAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
