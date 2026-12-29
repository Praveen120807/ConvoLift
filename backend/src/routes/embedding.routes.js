import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  getResumeSkillMatch,
  matchResumeSkills,
} from '../controllers/embedding.controller.js';

const router = Router();

router.use(requireAuth);

router.post('/match', aiRateLimiter, matchResumeSkills);
router.get('/match/:resumeId', getResumeSkillMatch);

export default router;
