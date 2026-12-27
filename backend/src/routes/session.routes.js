import { Router } from 'express';
import {
  createSession,
  getAllSessions,
  getSession,
} from '../controllers/session.controller.js';

const router = Router();

router.post('/', createSession);
router.get('/', getAllSessions);
router.get('/:sessionId', getSession);

export default router;
