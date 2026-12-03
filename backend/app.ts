import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { blockNoSqlInjection, errorHandler } from './middleware/errorHandler.ts';
import { apiRateLimiter } from './middleware/rateLimiter.ts';
import alertRoutes from './routes/alertRoutes.ts';
import analyticsRoutes from './routes/analyticsRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import cameraRoutes from './routes/cameraRoutes.ts';
import detectionRoutes from './routes/detectionRoutes.ts';
import healthRoutes from './routes/healthRoutes.ts';
import heatmapRoutes from './routes/heatmapRoutes.ts';
import settingsRoutes from './routes/settingsRoutes.ts';

export function getAllowedOrigins(): string[] {
  const list = ['http://localhost:3000', 'http://localhost:5173'];
  if (env.appUrl) list.push(env.appUrl);
  if (env.frontendUrl) list.push(env.frontendUrl);
  return list;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          allowedOrigins.includes(origin) ||
          origin.includes('localhost') ||
          origin.endsWith('.run.app')
        ) {
          return cb(null, true);
        }
        return cb(new Error('Origin not permitted by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use('/api', apiRateLimiter, blockNoSqlInjection);

  app.use('/api/auth', authRoutes);
  app.use('/api', cameraRoutes);
  app.use('/api/detection', detectionRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/heatmap', heatmapRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/health', healthRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found' });
  });

  app.use(errorHandler);
  return app;
}
