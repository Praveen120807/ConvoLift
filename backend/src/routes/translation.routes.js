import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { translateFeedback } from '../controllers/translation.controller.js';
import {
  listFormalLanguages,
  translateFormalFeedback,
} from '../controllers/formalTranslate.controller.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.post('/translate-feedback', requireAuth, aiRateLimiter, translateFeedback);
router.get('/formal-languages', requireAuth, listFormalLanguages);
router.post('/translate-formal', requireAuth, aiRateLimiter, translateFormalFeedback);

export default router;
