import { Router } from 'express';
import {
  createSession,
  getAllSessions,
  getRecurringMistakes,
  getSession,
} from '../controllers/session.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);

router.post('/', createSession);
router.get('/', getAllSessions);
router.get('/recurring-mistakes', getRecurringMistakes);
router.get('/:sessionId', getSession);

export default router;
