import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadAudioMiddleware } from '../middleware/upload.middleware.js';
import {
  createVoice,
  deleteCurrentVoice,
  getCurrentVoice,
  speakWithClonedVoice,
} from '../controllers/voice.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/current', getCurrentVoice);
router.post('/create', aiRateLimiter, uploadAudioMiddleware, createVoice);
router.post('/speak', aiRateLimiter, speakWithClonedVoice);
router.delete('/current', deleteCurrentVoice);

export default router;
