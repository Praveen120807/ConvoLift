import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import { generateQuestions } from '../controllers/question.controller.js';

const router = Router();

router.use(requireAuth);

router.post('/generate', aiRateLimiter, generateQuestions);

export default router;
