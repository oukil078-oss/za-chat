import { Request, Response } from 'express';
import { env } from '../../config/env';
import { ok } from '../../lib/http';
import * as authService from './auth.service';

const REFRESH_COOKIE = 'zc_refresh';

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
}

function meta(req: Request) {
  return {
    userAgent: req.headers['user-agent'],
    ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip,
  };
}

export async function signup(req: Request, res: Response) {
  const result = await authService.signup(req.body, meta(req));
  setRefreshCookie(res, result.refreshToken);
  return ok(res, result, 201);
}

export async function login(req: Request, res: Response) {
  const { identifier, password } = req.body;
  const result = await authService.login(identifier, password, meta(req));
  setRefreshCookie(res, result.refreshToken);
  return ok(res, result);
}

export async function refresh(req: Request, res: Response) {
  const token = req.cookies?.zc_refresh || req.body?.refreshToken;
  const result = await authService.refresh(token, meta(req));
  setRefreshCookie(res, result.refreshToken);
  return ok(res, result);
}

export async function logout(req: Request, res: Response) {
  const token = req.cookies?.zc_refresh || req.body?.refreshToken;
  await authService.logout(token);
  clearRefreshCookie(res);
  return ok(res, { success: true });
}

export async function me(req: Request, res: Response) {
  const user = await authService.me(req.userId!);
  return ok(res, { user });
}

export async function forgotPassword(req: Request, res: Response) {
  const result = await authService.forgotPassword(req.body.identifier);
  return ok(res, {
    message: 'If an account matches, a reset link has been sent.',
    ...(result.devToken ? { devToken: result.devToken } : {}),
  });
}

export async function resetPassword(req: Request, res: Response) {
  const result = await authService.resetPassword(req.body.token, req.body.password);
  return ok(res, result);
}

export async function updateProfile(req: Request, res: Response) {
  const profile = await authService.updateProfile(req.userId!, req.body);
  return ok(res, { profile });
}
