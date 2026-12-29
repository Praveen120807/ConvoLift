import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import audioRoutes from './routes/audio.routes.js';
import sessionRoutes from './routes/session.routes.js';
import reportRoutes from './routes/report.routes.js';
import analysisRoutes from './routes/analysis.routes.js';
import translationRoutes from './routes/translation.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import dictateRoutes from './routes/dictate.routes.js';
import prismRoutes from './routes/prism.routes.js';
import questionRoutes from './routes/question.routes.js';
import embeddingRoutes from './routes/embedding.routes.js';
import voiceRoutes from './routes/voice.routes.js';
import testRoutes from './routes/test.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { requestLogger } from './middleware/requestLogger.middleware.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.trustProxy);
app.use(requestLogger);

const allowedOrigins = new Set(env.corsAllowedOrigins);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
    maxAge: 3600,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/translation', translationRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/dictate', dictateRoutes);
app.use('/api/prism', prismRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/embeddings', embeddingRoutes);
app.use('/api/voices', voiceRoutes);
app.use('/api/test-assessments', testRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
