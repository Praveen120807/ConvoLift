import { prisma } from '../config/prisma.js';
import { createHttpError } from '../utils/validation.util.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const assertValidUuid = (id, label = 'resumeId') => {
  if (!id || typeof id !== 'string' || !UUID_REGEX.test(id)) {
    throw createHttpError(400, 'INVALID_RESUME_ID', `Invalid ${label} format.`);
  }
};

const toResumeDto = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    fileName: row.fileName,
    fileSize: row.fileSize,
    mimeType: row.mimeType,
    sarvamJobId: row.sarvamJobId,
    status: row.status,
    errorMessage: row.errorMessage,
    candidateName: row.candidateName,
    education: Array.isArray(row.education) ? row.education : [],
    technicalSkills: Array.isArray(row.technicalSkills) ? row.technicalSkills : [],
    programmingLanguages: Array.isArray(row.programmingLanguages)
      ? row.programmingLanguages
      : [],
    projects: Array.isArray(row.projects) ? row.projects : [],
    internships: Array.isArray(row.internships) ? row.internships : [],
    experience: Array.isArray(row.experience) ? row.experience : [],
    certifications: Array.isArray(row.certifications) ? row.certifications : [],
    rawSummary: row.rawSummary,
    jobDescription: row.jobDescription,
    personalizedQuestions:
      row.personalizedQuestions && typeof row.personalizedQuestions === 'object'
        ? row.personalizedQuestions
        : {},
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const createResumeRecord = async ({
  userId,
  fileName,
  fileSize,
  mimeType,
  sarvamJobId,
}) => {
  // Replace strategy: keep a single active resume per user cleanly in a transaction
  const created = await prisma.$transaction(async (tx) => {
    await tx.resume.deleteMany({ where: { userId } });
    return tx.resume.create({
      data: {
        userId,
        fileName,
        fileSize,
        mimeType,
        sarvamJobId,
        status: 'PROCESSING',
      },
    });
  });

  return toResumeDto(created);
};

export const getCurrentResumeForUser = async (userId) => {
  const row = await prisma.resume.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
  return toResumeDto(row);
};

export const getOwnedResumeById = async ({ resumeId, userId }) => {
  assertValidUuid(resumeId);
  const row = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
  });
  if (!row) {
    throw createHttpError(404, 'RESUME_NOT_FOUND', 'Resume not found.');
  }
  return toResumeDto(row);
};

export const markResumeCompleted = async ({ resumeId, userId, extractedData }) => {
  const existing = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'RESUME_NOT_FOUND', 'Resume not found.');
  }

  const updated = await prisma.resume.update({
    where: { id: resumeId },
    data: {
      status: 'COMPLETED',
      errorMessage: null,
      candidateName: extractedData.candidateName,
      education: extractedData.education,
      technicalSkills: extractedData.technicalSkills,
      programmingLanguages: extractedData.programmingLanguages,
      projects: extractedData.projects,
      internships: extractedData.internships,
      experience: extractedData.experience,
      certifications: extractedData.certifications,
      rawSummary: extractedData.rawSummary,
    },
  });

  return toResumeDto(updated);
};

export const markResumeFailed = async ({ resumeId, userId, errorMessage }) => {
  const existing = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'RESUME_NOT_FOUND', 'Resume not found.');
  }

  const updated = await prisma.resume.update({
    where: { id: resumeId },
    data: {
      status: 'FAILED',
      errorMessage: String(errorMessage || 'Document processing failed.').slice(0, 400),
    },
  });

  return toResumeDto(updated);
};

export const savePersonalizedQuestions = async ({
  resumeId,
  userId,
  jobDescription,
  questions,
}) => {
  const existing = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    select: { id: true },
  });
  if (!existing) {
    throw createHttpError(404, 'RESUME_NOT_FOUND', 'Resume not found.');
  }

  const updated = await prisma.resume.update({
    where: { id: resumeId },
    data: {
      jobDescription: jobDescription || null,
      personalizedQuestions: questions,
    },
  });

  return toResumeDto(updated);
};

export const deleteOwnedResume = async ({ resumeId, userId }) => {
  assertValidUuid(resumeId);
  const deleted = await prisma.resume.deleteMany({
    where: { id: resumeId, userId },
  });
  if (deleted.count === 0) {
    throw createHttpError(404, 'RESUME_NOT_FOUND', 'Resume not found.');
  }
  return { deleted: true, id: resumeId };
};
