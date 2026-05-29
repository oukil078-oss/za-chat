import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

function optional(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

const NODE_ENV = optional('NODE_ENV', 'development');
const isProd = NODE_ENV === 'production';

export const env = {
  NODE_ENV,
  isProd,
  PORT: parseInt(optional('PORT', '4000'), 10),

  CORS_ORIGINS: optional('CORS_ORIGINS', 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  DATABASE_URL: required('DATABASE_URL'),

  // In dev we allow fallbacks so the app boots; in prod these MUST be set.
  JWT_ACCESS_SECRET: required('JWT_ACCESS_SECRET', isProd ? undefined : 'dev-access-secret-change-me'),
  JWT_REFRESH_SECRET: required('JWT_REFRESH_SECRET', isProd ? undefined : 'dev-refresh-secret-change-me'),
  JWT_ACCESS_TTL: optional('JWT_ACCESS_TTL', '15m'),
  JWT_REFRESH_TTL: optional('JWT_REFRESH_TTL', '30d'),

  RESET_TOKEN_TTL_MIN: parseInt(optional('RESET_TOKEN_TTL_MIN', '30'), 10),

  UPLOAD_DIR: path.resolve(process.cwd(), optional('UPLOAD_DIR', 'uploads')),
  MAX_UPLOAD_MB: parseInt(optional('MAX_UPLOAD_MB', '25'), 10),

  PUBLIC_API_URL: optional('PUBLIC_API_URL', 'http://localhost:4000'),
} as const;

export type Env = typeof env;
