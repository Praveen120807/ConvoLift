import { Router } from 'express';
import { translateFeedback } from '../controllers/translation.controller.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.post('/translate-feedback', aiRateLimiter, translateFeedback);

export default router;
