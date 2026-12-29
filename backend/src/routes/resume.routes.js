import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadResumeMiddleware } from '../middleware/resumeUpload.middleware.js';
import {
  generateResumeQuestions,
  getCurrentResume,
  getResumeStatus,
  removeResume,
  uploadResume,
} from '../controllers/resume.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/current', getCurrentResume);
router.post('/upload', aiRateLimiter, uploadResumeMiddleware, uploadResume);
router.get('/:resumeId/status', getResumeStatus);
router.post('/:resumeId/questions', aiRateLimiter, generateResumeQuestions);
router.delete('/:resumeId', removeResume);

export default router;
