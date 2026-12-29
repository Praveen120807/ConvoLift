-- CreateTable
CREATE TABLE "TextEmbedding" (
    "id" TEXT NOT NULL,
    "model" VARCHAR(64) NOT NULL DEFAULT 'embeddinggemma-2',
    "textHash" VARCHAR(64) NOT NULL,
    "text" VARCHAR(1000) NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "vector" DOUBLE PRECISION[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TextEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillMatchResult" (
    "id" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "jobDescription" TEXT NOT NULL,
    "matchedSkills" JSONB NOT NULL DEFAULT '[]',
    "partiallyMatchedSkills" JSONB NOT NULL DEFAULT '[]',
    "missingRequirements" JSONB NOT NULL DEFAULT '[]',
    "practiceTopics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "questionRelevance" JSONB NOT NULL DEFAULT '[]',
    "model" VARCHAR(64) NOT NULL DEFAULT 'embeddinggemma-2',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SkillMatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TextEmbedding_model_idx" ON "TextEmbedding"("model");

-- CreateIndex
CREATE UNIQUE INDEX "TextEmbedding_model_textHash_key" ON "TextEmbedding"("model", "textHash");

-- CreateIndex
CREATE UNIQUE INDEX "SkillMatchResult_resumeId_key" ON "SkillMatchResult"("resumeId");

-- AddForeignKey
ALTER TABLE "SkillMatchResult" ADD CONSTRAINT "SkillMatchResult_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;
