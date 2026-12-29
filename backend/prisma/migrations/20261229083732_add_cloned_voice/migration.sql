-- CreateTable
CREATE TABLE "ClonedVoice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sarvamVoiceId" VARCHAR(128) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "language" VARCHAR(16) NOT NULL DEFAULT 'en-IN',
    "consentConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClonedVoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClonedVoice_userId_key" ON "ClonedVoice"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ClonedVoice_sarvamVoiceId_key" ON "ClonedVoice"("sarvamVoiceId");

-- AddForeignKey
ALTER TABLE "ClonedVoice" ADD CONSTRAINT "ClonedVoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
