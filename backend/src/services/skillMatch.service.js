import { prisma } from '../config/prisma.js';
import { createHttpError } from '../utils/validation.util.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const assertValidUuid = (id, label = 'resumeId') => {
  if (!id || typeof id !== 'string' || !UUID_REGEX.test(id)) {
    throw createHttpError(400, 'INVALID_RESUME_ID', `Invalid ${label} format.`);
  }
};

const toSkillMatchDto = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    resumeId: row.resumeId,
    jobDescription: row.jobDescription,
    matchedSkills: Array.isArray(row.matchedSkills) ? row.matchedSkills : [],
    partiallyMatchedSkills: Array.isArray(row.partiallyMatchedSkills)
      ? row.partiallyMatchedSkills
      : [],
    missingRequirements: Array.isArray(row.missingRequirements)
      ? row.missingRequirements
      : [],
    practiceTopics: Array.isArray(row.practiceTopics) ? row.practiceTopics : [],
    questionRelevance: Array.isArray(row.questionRelevance)
      ? row.questionRelevance
      : [],
    model: row.model,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const getOwnedResumeForMatching = async ({ resumeId, userId }) => {
  assertValidUuid(resumeId);
  const resume = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    include: { skillMatch: true },
  });
  if (!resume) {
    throw createHttpError(404, 'RESUME_NOT_FOUND', 'Resume not found.');
  }
  return resume;
};

export const saveSkillMatchForResume = async ({
  resumeId,
  userId,
  jobDescription,
  result,
  model,
}) => {
  await getOwnedResumeForMatching({ resumeId, userId });

  const saved = await prisma.skillMatchResult.upsert({
    where: { resumeId },
    create: {
      resumeId,
      jobDescription,
      matchedSkills: result.matchedSkills,
      partiallyMatchedSkills: result.partiallyMatchedSkills,
      missingRequirements: result.missingRequirements,
      practiceTopics: result.practiceTopics,
      questionRelevance: result.questionRelevance,
      model,
    },
    update: {
      jobDescription,
      matchedSkills: result.matchedSkills,
      partiallyMatchedSkills: result.partiallyMatchedSkills,
      missingRequirements: result.missingRequirements,
      practiceTopics: result.practiceTopics,
      questionRelevance: result.questionRelevance,
      model,
    },
  });

  return toSkillMatchDto(saved);
};

export const getSkillMatchForResume = async ({ resumeId, userId }) => {
  const resume = await getOwnedResumeForMatching({ resumeId, userId });
  return toSkillMatchDto(resume.skillMatch || null);
};
