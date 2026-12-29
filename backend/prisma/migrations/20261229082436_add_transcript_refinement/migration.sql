-- CreateTable
CREATE TABLE "TranscriptRefinement" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "originalTranscript" TEXT NOT NULL,
    "refinedText" TEXT NOT NULL,
    "languageCode" VARCHAR(16),
    "degraded" TEXT,
    "corrections" JSONB NOT NULL DEFAULT '[]',
    "usage" JSONB,
    "provider" TEXT NOT NULL DEFAULT 'Sarvam Dictate',
    "model" VARCHAR(64),
    "requestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TranscriptRefinement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TranscriptRefinement_sessionId_key" ON "TranscriptRefinement"("sessionId");

-- AddForeignKey
ALTER TABLE "TranscriptRefinement" ADD CONSTRAINT "TranscriptRefinement_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
