import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { uploadAudioMiddleware } from '../middleware/upload.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  speakText,
  transcribeAudio,
  uploadAudio,
} from '../controllers/audio.controller.js';

const router = Router();

router.use(requireAuth);

router.post('/upload', uploadAudioMiddleware, uploadAudio);
router.post('/transcribe', aiRateLimiter, uploadAudioMiddleware, transcribeAudio);
router.post('/speak', aiRateLimiter, speakText);

export default router;
