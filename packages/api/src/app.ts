import express from 'express';
import cors from 'cors';
import { getEnv, getLogger } from '@poxter/core';
import { initDatabase } from '@poxter/db';
import scheduleRoutes from './routes/schedule.js';
import postRoutes from './routes/post.js';
import analyticsRoutes from './routes/analytics.js';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';

const logger = getLogger();

export function createApp(): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api/schedule', scheduleRoutes);
  app.use('/api/post', postRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/auth', authRoutes);

  app.get('/api', (_req, res) => {
    res.json({
      name: 'Poxter API',
      version: '0.1.0',
      endpoints: [
        'GET  /api/health',
        'GET  /api/schedule',
        'GET  /api/schedule/pending',
        'POST /api/schedule',
        'DELETE /api/schedule/:id',
        'POST /api/post',
        'POST /api/post/generate',
        'GET  /api/analytics',
        'POST /api/analytics/refresh',
      ],
    });
  });

  return app;
}

export async function startServer(): Promise<void> {
  const env = getEnv();
  const app = createApp();

  await initDatabase();

  app.listen(env.PORT, () => {
    logger.info(`API server running on http://localhost:${env.PORT}`);
    logger.info(`API docs at http://localhost:${env.PORT}/api`);
  });
}
