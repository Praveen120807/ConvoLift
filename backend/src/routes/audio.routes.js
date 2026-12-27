import { Router } from 'express';
import { uploadAudioMiddleware } from '../middleware/upload.middleware.js';
import {
  speakText,
  transcribeAudio,
  uploadAudio,
} from '../controllers/audio.controller.js';

const router = Router();

router.post('/upload', uploadAudioMiddleware, uploadAudio);
router.post('/transcribe', uploadAudioMiddleware, transcribeAudio);
router.post('/speak', speakText);

export default router;
