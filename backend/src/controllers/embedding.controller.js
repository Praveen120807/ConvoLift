import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';
import {
  computeSkillMatch,
  extractRequirementPhrases,
  getOrCreateEmbeddings,
} from '../services/sarvamEmbeddings.service.js';
import {
  getOwnedResumeForMatching,
  getSkillMatchForResume,
  saveSkillMatchForResume,
} from '../services/skillMatch.service.js';

export const matchResumeSkills = async (req, res, next) => {
  try {
    const resumeId =
      typeof req.body?.resumeId === 'string' ? req.body.resumeId.trim() : '';
    const jobDescription =
      typeof req.body?.jobDescription === 'string'
        ? req.body.jobDescription.trim()
        : '';
    const questions = Array.isArray(req.body?.questions)
      ? req.body.questions.filter((q) => typeof q === 'string' && q.trim()).slice(0, 12)
      : [];

    if (!jobDescription) {
      throw createHttpError(
        400,
        'MISSING_JOB_DESCRIPTION',
        'A non-empty "jobDescription" is required for semantic skill matching.'
      );
    }

    const resume = await getOwnedResumeForMatching({
      resumeId,
      userId: req.user.id,
    });

    if (resume.status !== 'COMPLETED') {
      throw createHttpError(
        409,
        'RESUME_NOT_READY',
        'Wait until resume extraction completes before running skill matching.'
      );
    }

    const candidateSkills = Array.from(
      new Set([
        ...(Array.isArray(resume.technicalSkills) ? resume.technicalSkills : []),
        ...(Array.isArray(resume.programmingLanguages)
          ? resume.programmingLanguages
          : []),
      ])
    ).filter(Boolean);

    if (candidateSkills.length === 0) {
      throw createHttpError(
        422,
        'NO_RESUME_SKILLS',
        'No technical skills or programming languages were found in your resume.'
      );
    }

    const requirements = extractRequirementPhrases(jobDescription);
    if (requirements.length === 0) {
      throw createHttpError(
        400,
        'EMPTY_REQUIREMENTS',
        'Could not extract requirement phrases from the provided job description.'
      );
    }

    const embeddingsMap = await getOrCreateEmbeddings([
      ...candidateSkills,
      ...requirements,
      ...questions,
    ]);

    const computed = computeSkillMatch({
      candidateSkills,
      requirements,
      questions,
      embeddingsMap,
    });

    const skillMatch = await saveSkillMatchForResume({
      resumeId,
      userId: req.user.id,
      jobDescription,
      result: computed,
      model: env.sarvamEmbeddingsModel,
    });

    res.status(200).json({
      success: true,
      skillMatch,
      provider: 'Sarvam Token Factory (EmbeddingGemma 2)',
    });
  } catch (err) {
    next(err);
  }
};

export const getResumeSkillMatch = async (req, res, next) => {
  try {
    const skillMatch = await getSkillMatchForResume({
      resumeId: req.params.resumeId,
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      skillMatch,
    });
  } catch (err) {
    next(err);
  }
};
