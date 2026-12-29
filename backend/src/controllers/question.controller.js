import { getCurrentResumeForUser } from '../services/resume.service.js';
import {
  generateInterviewQuestionsWithGlm,
  validateGenerateQuestionsInput,
} from '../services/sarvamGlm.service.js';

export const generateQuestions = async (req, res, next) => {
  try {
    const input = validateGenerateQuestionsInput(req.body);

    let resumeSummary = null;
    let usedResume = false;
    if (input.useResume) {
      const resume = await getCurrentResumeForUser(req.user.id);
      if (resume && resume.status === 'COMPLETED') {
        resumeSummary = {
          technicalSkills: resume.technicalSkills,
          programmingLanguages: resume.programmingLanguages,
          education: resume.education,
          projects: resume.projects,
          experience: resume.experience,
          internships: resume.internships,
          certifications: resume.certifications,
          summary: resume.rawSummary,
        };
        usedResume = true;
      }
    }

    const result = await generateInterviewQuestionsWithGlm({
      category: input.category,
      difficulty: input.difficulty,
      count: input.count,
      domain: input.domain,
      skillLevel: input.skillLevel,
      jobDescription: input.jobDescription,
      resumeSummary,
    });

    res.status(200).json({
      success: true,
      usedResume,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
