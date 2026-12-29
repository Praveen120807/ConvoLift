import { Router } from 'express';
import { getReport } from '../controllers/report.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);

router.get('/:sessionId', getReport);

export default router;
