-- CreateEnum
CREATE TYPE "ResumeStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "Resume" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "mimeType" VARCHAR(64) NOT NULL DEFAULT 'application/pdf',
    "sarvamJobId" VARCHAR(128),
    "status" "ResumeStatus" NOT NULL DEFAULT 'PROCESSING',
    "errorMessage" TEXT,
    "candidateName" VARCHAR(255),
    "education" JSONB NOT NULL DEFAULT '[]',
    "technicalSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "programmingLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "projects" JSONB NOT NULL DEFAULT '[]',
    "internships" JSONB NOT NULL DEFAULT '[]',
    "experience" JSONB NOT NULL DEFAULT '[]',
    "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rawSummary" TEXT,
    "jobDescription" TEXT,
    "personalizedQuestions" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resume_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Resume_userId_createdAt_idx" ON "Resume"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Resume" ADD CONSTRAINT "Resume_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
