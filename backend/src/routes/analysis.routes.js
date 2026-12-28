import { Router } from 'express';
import { analyzeAnswer } from '../controllers/analysis.controller.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.post('/analyze', aiRateLimiter, analyzeAnswer);

export default router;
