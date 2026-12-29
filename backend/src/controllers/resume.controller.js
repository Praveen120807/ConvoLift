import { createHttpError } from '../utils/validation.util.js';
import {
  hasPdfMagicBytes,
  sanitizePdfFilename,
} from '../middleware/resumeUpload.middleware.js';
import {
  extractStructuredResumeFromText,
  fetchDocAiResultText,
  generatePersonalizedQuestionsWithSarvam,
  getDocAiJobStatus,
  submitResumeParseJob,
} from '../services/sarvamDocAi.service.js';
import {
  createResumeRecord,
  deleteOwnedResume,
  getCurrentResumeForUser,
  getOwnedResumeById,
  markResumeCompleted,
  markResumeFailed,
  savePersonalizedQuestions,
} from '../services/resume.service.js';

export const uploadResume = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      throw createHttpError(
        400,
        'MISSING_RESUME_FILE',
        'A PDF resume file is required under the "resume" field.'
      );
    }

    if (!file.buffer || file.size === 0 || file.buffer.length === 0) {
      throw createHttpError(
        400,
        'EMPTY_RESUME_FILE',
        'The uploaded resume file is empty.'
      );
    }

    if (!hasPdfMagicBytes(file.buffer)) {
      throw createHttpError(
        415,
        'INVALID_PDF_FILE',
        'The uploaded file is not a valid PDF document.'
      );
    }

    const safeFileName = sanitizePdfFilename(file.originalname);

    const job = await submitResumeParseJob({
      buffer: file.buffer,
      fileName: safeFileName,
      mimeType: 'application/pdf',
    });

    const resume = await createResumeRecord({
      userId: req.user.id,
      fileName: safeFileName,
      fileSize: file.size,
      mimeType: 'application/pdf',
      sarvamJobId: job.jobId,
    });

    res.status(202).json({
      success: true,
      message: 'Resume uploaded and submitted for Document AI processing.',
      resume,
      jobStatus: job.status,
    });
  } catch (err) {
    next(err);
  }
};

export const getCurrentResume = async (req, res, next) => {
  try {
    const resume = await getCurrentResumeForUser(req.user.id);
    res.status(200).json({
      success: true,
      resume,
    });
  } catch (err) {
    next(err);
  }
};

export const getResumeStatus = async (req, res, next) => {
  try {
    const { resumeId } = req.params;
    const resume = await getOwnedResumeById({ resumeId, userId: req.user.id });

    // Already terminal in PostgreSQL — return immediately with zero extra API calls
    if (resume.status === 'COMPLETED' || resume.status === 'FAILED') {
      res.status(200).json({
        success: true,
        resume,
        jobStatus: resume.status.toLowerCase(),
      });
      return;
    }

    if (!resume.sarvamJobId) {
      const failed = await markResumeFailed({
        resumeId,
        userId: req.user.id,
        errorMessage: 'Missing Document AI job identifier.',
      });
      res.status(200).json({
        success: true,
        resume: failed,
        jobStatus: 'failed',
      });
      return;
    }

    const job = await getDocAiJobStatus(resume.sarvamJobId);

    if (job.isFailed) {
      const failed = await markResumeFailed({
        resumeId,
        userId: req.user.id,
        errorMessage: 'Sarvam Document AI failed to process this PDF resume.',
      });
      res.status(200).json({
        success: true,
        resume: failed,
        jobStatus: job.status,
      });
      return;
    }

    if (!job.isCompleted) {
      res.status(200).json({
        success: true,
        resume,
        jobStatus: job.status,
      });
      return;
    }

    // Completed: download extracted markdown/text and structure with Sarvam 105B
    try {
      const rawText = await fetchDocAiResultText(resume.sarvamJobId);
      const extractedData = await extractStructuredResumeFromText(rawText);
      const completed = await markResumeCompleted({
        resumeId,
        userId: req.user.id,
        extractedData,
      });

      res.status(200).json({
        success: true,
        resume: completed,
        jobStatus: 'completed',
      });
    } catch (processingErr) {
      const failed = await markResumeFailed({
        resumeId,
        userId: req.user.id,
        errorMessage:
          processingErr?.message || 'Could not extract structured resume fields.',
      });
      res.status(200).json({
        success: true,
        resume: failed,
        jobStatus: 'failed',
      });
    }
  } catch (err) {
    next(err);
  }
};

export const generateResumeQuestions = async (req, res, next) => {
  try {
    const { resumeId } = req.params;
    const jobDescription =
      typeof req.body?.jobDescription === 'string'
        ? req.body.jobDescription.trim()
        : '';

    const resume = await getOwnedResumeById({ resumeId, userId: req.user.id });
    if (resume.status !== 'COMPLETED') {
      throw createHttpError(
        409,
        'RESUME_NOT_READY',
        'Wait until resume extraction completes before generating interview questions.'
      );
    }

    const result = await generatePersonalizedQuestionsWithSarvam({
      resumeData: resume,
      jobDescription,
    });

    const updated = await savePersonalizedQuestions({
      resumeId,
      userId: req.user.id,
      jobDescription: result.jobDescription,
      questions: result.questions,
    });

    res.status(200).json({
      success: true,
      resume: updated,
      questions: updated.personalizedQuestions,
    });
  } catch (err) {
    next(err);
  }
};

export const removeResume = async (req, res, next) => {
  try {
    const { resumeId } = req.params;
    const result = await deleteOwnedResume({ resumeId, userId: req.user.id });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
