import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadAudioMiddleware } from '../middleware/upload.middleware.js';
import {
  completeTest,
  createTest,
  getTest,
  getTestAnalytics,
  getTestIntelligence,
  getUserAchievements,
  listTests,
  startTest,
  submitTestAnswer,
} from '../controllers/test.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/', listTests);
router.get('/analytics', getTestAnalytics);
router.get('/intelligence', getTestIntelligence);
router.get('/achievements', getUserAchievements);
router.post('/', createTest);
router.get('/:assessmentId', getTest);
router.post('/:assessmentId/start', aiRateLimiter, startTest);
router.post(
  '/:assessmentId/answer',
  aiRateLimiter,
  uploadAudioMiddleware,
  submitTestAnswer
);
router.post('/:assessmentId/complete', aiRateLimiter, completeTest);

export default router;
