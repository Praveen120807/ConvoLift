import { Router } from 'express';
import { analyzeAnswer } from '../controllers/analysis.controller.js';

const router = Router();

router.post('/analyze', analyzeAnswer);

export default router;
