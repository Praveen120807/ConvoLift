import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  evaluatePrism,
  getPrismDecision,
} from '../controllers/prism.controller.js';

const router = Router();

router.use(requireAuth);

router.post('/evaluate', aiRateLimiter, evaluatePrism);
router.get('/:sessionId', getPrismDecision);

export default router;
