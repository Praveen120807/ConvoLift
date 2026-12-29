import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { analyzeAnswer } from '../controllers/analysis.controller.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.post('/analyze', requireAuth, aiRateLimiter, analyzeAnswer);

export default router;
