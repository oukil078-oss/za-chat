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
import usersRoutes from './modules/users/users.routes';
import contactsRoutes from './modules/contacts/contacts.routes';
import conversationsRoutes from './modules/conversations/conversations.routes';
import messagesRoutes from './modules/messages/messages.routes';
import groupsRoutes from './modules/groups/groups.routes';
import uploadsRoutes from './modules/uploads/uploads.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import settingsRoutes from './modules/settings/settings.routes';
import searchRoutes from './modules/search/search.routes';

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
        if (!origin || env.CORS_ORIGINS.includes(origin)) return cb(null, true);
        return cb(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger, autoLogging: { ignore: () => true } }));

  app.use('/uploads', express.static(env.UPLOAD_DIR));

  app.get('/api/health', (_req, res) => ok(res, { status: 'ok', uptime: process.uptime() }));
  app.get('/', (_req, res) => ok(res, { name: 'Za-Chat API', version: '0.1.0' }));

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/contacts', contactsRoutes);
  app.use('/api/conversations', conversationsRoutes);
  app.use('/api/messages', messagesRoutes);
  app.use('/api/groups', groupsRoutes);
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/search', searchRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const STATIC_PATH = path.resolve(env.UPLOAD_DIR);
