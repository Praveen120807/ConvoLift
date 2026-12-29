-- CreateEnum
CREATE TYPE "InterviewCategory" AS ENUM ('Introduction', 'Technical', 'Behavioural', 'HR');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('CREATED', 'TRANSCRIBED', 'COMPLETED', 'NEEDS_RETRY', 'ANALYSIS_FAILED');

-- CreateEnum
CREATE TYPE "RelevanceStatus" AS ENUM ('RELEVANT', 'PARTIALLY_RELEVANT', 'IRRELEVANT', 'INSUFFICIENT_INFORMATION');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "question" VARCHAR(500) NOT NULL,
    "category" "InterviewCategory" NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'CREATED',
    "durationSeconds" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transcription" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "transcript" TEXT NOT NULL,
    "languageCode" VARCHAR(16),
    "provider" TEXT NOT NULL DEFAULT 'Sarvam Saaras v4',
    "requestId" TEXT,
    "audioMime" VARCHAR(64),
    "audioSize" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transcription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewReport" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "relevanceStatus" "RelevanceStatus" NOT NULL,
    "relevanceScore" INTEGER NOT NULL,
    "relevanceReason" TEXT NOT NULL,
    "addressedPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "missingPoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "overallScore" INTEGER,
    "grammarScore" INTEGER,
    "vocabularyScore" INTEGER,
    "clarityScore" INTEGER,
    "relevanceCatScore" INTEGER,
    "structureScore" INTEGER,
    "completenessScore" INTEGER,
    "message" TEXT,
    "strengths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "grammarCorrections" JSONB NOT NULL DEFAULT '[]',
    "vocabularySuggestions" JSONB NOT NULL DEFAULT '[]',
    "weakSentences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "improvedAnswer" TEXT NOT NULL DEFAULT '',
    "recommendations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "provider" TEXT NOT NULL DEFAULT 'Sarvam 105B',
    "model" TEXT NOT NULL DEFAULT 'sarvam-105b',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportTranslation" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "targetLanguage" VARCHAR(16) NOT NULL,
    "sourceText" TEXT NOT NULL,
    "sourceHash" VARCHAR(64) NOT NULL,
    "translatedText" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'Sarvam Mayura v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "InterviewSession_userId_createdAt_idx" ON "InterviewSession"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "InterviewSession_category_createdAt_idx" ON "InterviewSession"("category", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "InterviewSession_createdAt_idx" ON "InterviewSession"("createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Transcription_sessionId_key" ON "Transcription"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewReport_sessionId_key" ON "InterviewReport"("sessionId");

-- CreateIndex
CREATE INDEX "InterviewReport_relevanceStatus_createdAt_idx" ON "InterviewReport"("relevanceStatus", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ReportTranslation_reportId_targetLanguage_idx" ON "ReportTranslation"("reportId", "targetLanguage");

-- CreateIndex
CREATE UNIQUE INDEX "ReportTranslation_reportId_targetLanguage_sourceHash_key" ON "ReportTranslation"("reportId", "targetLanguage", "sourceHash");

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transcription" ADD CONSTRAINT "Transcription_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewReport" ADD CONSTRAINT "InterviewReport_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTranslation" ADD CONSTRAINT "ReportTranslation_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "InterviewReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
