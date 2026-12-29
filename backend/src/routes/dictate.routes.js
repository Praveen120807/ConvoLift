import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { uploadAudioMiddleware } from '../middleware/upload.middleware.js';
import {
  getRefinement,
  refineTranscript,
} from '../controllers/dictate.controller.js';

const router = Router();

router.use(requireAuth);

router.post('/refine', aiRateLimiter, uploadAudioMiddleware, refineTranscript);
router.get('/:sessionId', getRefinement);

export default router;
