import { prisma } from '../config/prisma.js';

const toVoiceDto = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    language: row.language,
    consentConfirmed: Boolean(row.consentConfirmed),
    consentAt: row.consentAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

/**
 * Internal helper that includes sarvamVoiceId (never returned raw to clients).
 */
export const getRawVoiceForUser = async (userId) => {
  return prisma.clonedVoice.findUnique({
    where: { userId },
  });
};

export const getCurrentVoiceForUser = async (userId) => {
  const row = await getRawVoiceForUser(userId);
  return toVoiceDto(row);
};

export const saveClonedVoiceForUser = async ({
  userId,
  sarvamVoiceId,
  name,
  language,
  consentConfirmed,
}) => {
  const saved = await prisma.clonedVoice.upsert({
    where: { userId },
    create: {
      userId,
      sarvamVoiceId,
      name,
      language,
      consentConfirmed,
      consentAt: new Date(),
    },
    update: {
      sarvamVoiceId,
      name,
      language,
      consentConfirmed,
      consentAt: new Date(),
    },
  });

  return toVoiceDto(saved);
};

export const deleteVoiceRecordForUser = async (userId) => {
  const deleted = await prisma.clonedVoice.deleteMany({
    where: { userId },
  });
  return deleted.count > 0;
};
