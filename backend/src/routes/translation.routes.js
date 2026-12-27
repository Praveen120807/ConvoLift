import { Router } from 'express';
import { translateFeedback } from '../controllers/translation.controller.js';

const router = Router();

router.post('/translate-feedback', translateFeedback);

export default router;
