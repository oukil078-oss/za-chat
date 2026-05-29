import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import path from 'path';
import { env } from './config/env';
import { logger } from './lib/logger';
import { apiLimiter } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/error';
import { ok } from './lib/http';
import authRoutes from './modules/auth/auth.routes';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, cb) {
        // allow same-origin / curl (no origin) and configured web origins
        if (!origin || env.CORS_ORIGINS.includes(origin)) return cb(null, true);
        return cb(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));

  // Static media (dev local storage). Authorization for private media added in M4.
  app.use('/uploads', express.static(env.UPLOAD_DIR));

  // Health check (used by Render)
  app.get('/api/health', (_req, res) => ok(res, { status: 'ok', uptime: process.uptime() }));
  app.get('/', (_req, res) => ok(res, { name: 'Za-Chat API', version: '0.1.0' }));

  // API routes
  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);

  // 404 + error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const STATIC_PATH = path.resolve(env.UPLOAD_DIR);
