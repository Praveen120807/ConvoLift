import { Router } from 'express';
import { uploadAudioMiddleware } from '../middleware/upload.middleware.js';
import { uploadAudio } from '../controllers/audio.controller.js';

const router = Router();

router.post('/upload', uploadAudioMiddleware, uploadAudio);

export default router;
