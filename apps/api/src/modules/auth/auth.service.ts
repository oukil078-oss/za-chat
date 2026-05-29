import crypto from 'crypto';
import { nanoid } from 'nanoid';
import { prisma } from '../../lib/prisma';
import { hashPassword, verifyPassword } from '../../lib/password';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  ttlToDate,
} from '../../lib/jwt';
import { env } from '../../config/env';
import { BadRequest, Conflict, NotFound, Unauthorized } from '../../lib/errors';
import type { SignupInput } from './auth.schemas';

const ACCENT_PALETTE = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b',
  '#10b981', '#14b8a6', '#0ea5e9', '#3b82f6', '#a855f7',
];

function pickAccent(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return ACCENT_PALETTE[h % ACCENT_PALETTE.length];
}

interface SessionMeta {
  userAgent?: string;
  ip?: string;
}

export interface AuthUserPublic {
  id: string;
  email: string;
  phone: string;
  username: string;
  presence: string;
  lastSeenAt: Date;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  accentColor: string | null;
}

function toPublic(user: any): AuthUserPublic {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    username: user.username,
    presence: user.presence,
    lastSeenAt: user.lastSeenAt,
    // flattened for the client (matches publicUser shape used elsewhere)
    displayName: user.profile?.displayName ?? user.username,
    avatarUrl: user.profile?.avatarUrl ?? null,
    bio: user.profile?.bio ?? null,
    accentColor: user.profile?.accentColor ?? null,
  } as any;
}

async function issueTokens(userId: string, username: string, meta: SessionMeta) {
  const jti = nanoid();
  const accessToken = signAccessToken({ sub: userId, username });
  const refreshToken = signRefreshToken({ sub: userId, jti });

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      userAgent: meta.userAgent?.slice(0, 255),
      ip: meta.ip?.slice(0, 64),
      expiresAt: ttlToDate(env.JWT_REFRESH_TTL),
    },
  });

  return { accessToken, refreshToken };
}

export async function signup(input: SignupInput, meta: SessionMeta) {
  const { email, phone, username, password, displayName } = input;

  // Pre-check for friendlier per-field errors (DB unique constraints still guard us).
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }, { username }] },
    select: { email: true, phone: true, username: true },
  });
  if (existing) {
    if (existing.email === email) throw Conflict('That email is already registered');
    if (existing.phone === phone) throw Conflict('That phone number is already registered');
    if (existing.username === username) throw Conflict('That username is taken');
    throw Conflict('Account already exists');
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      phone,
      username,
      passwordHash,
      profile: {
        create: {
          displayName: displayName?.trim() || username,
          accentColor: pickAccent(username),
        },
      },
      settings: { create: {} },
    },
    include: { profile: true },
  });

  const tokens = await issueTokens(user.id, user.username, meta);
  return { user: toPublic(user), ...tokens };
}

export async function login(identifier: string, password: string, meta: SessionMeta) {
  const id = identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: id.toLowerCase() }, { phone: id }, { username: id }],
    },
    include: { profile: true },
  });

  // Constant-ish behaviour: always run a hash compare to reduce user-enumeration timing.
  const hash = user?.passwordHash ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinv';
  const valid = await verifyPassword(password, hash);

  if (!user || !valid) throw Unauthorized('Invalid credentials');

  const tokens = await issueTokens(user.id, user.username, meta);
  return { user: toPublic(user), ...tokens };
}

export async function refresh(refreshToken: string, meta: SessionMeta) {
  if (!refreshToken) throw Unauthorized('Missing refresh token');

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw Unauthorized('Invalid or expired refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    // Possible token reuse → revoke all sessions for safety.
    if (stored?.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: payload.sub, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    throw Unauthorized('Refresh token is no longer valid');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: { profile: true },
  });
  if (!user) throw Unauthorized('Account not found');

  // Rotate: revoke the old token, issue a fresh pair.
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });
  const tokens = await issueTokens(user.id, user.username, meta);
  return { user: toPublic(user), ...tokens };
}

export async function logout(refreshToken?: string) {
  if (!refreshToken) return;
  const tokenHash = hashToken(refreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) throw NotFound('Account not found');
  return toPublic(user);
}

/**
 * Forgot password. Always returns a token in dev (no email service yet) but
 * NEVER reveals whether the account exists in the response message.
 */
export async function forgotPassword(identifier: string) {
  const id = identifier.trim();
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: id.toLowerCase() }, { phone: id }, { username: id }] },
  });

  if (!user) return { devToken: null };

  const rawToken = crypto.randomBytes(32).toString('hex');
  await prisma.passwordReset.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + env.RESET_TOKEN_TTL_MIN * 60_000),
    },
  });

  // In production this token is emailed. In dev we return it so the flow is testable.
  return { devToken: env.isProd ? null : rawToken };
}

export async function resetPassword(token: string, password: string) {
  const tokenHash = hashToken(token);
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });

  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    throw BadRequest('This reset link is invalid or has expired');
  }

  const passwordHash = await hashPassword(password);

  await prisma.$transaction([
    prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
    prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    // Invalidate all existing sessions on password change.
    prisma.refreshToken.updateMany({
      where: { userId: reset.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { success: true };
}

export async function updateProfile(
  userId: string,
  data: { displayName?: string; bio?: string | null; avatarUrl?: string | null; accentColor?: string | null },
) {
  const profile = await prisma.userProfile.update({
    where: { userId },
    data: {
      ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
      ...(data.bio !== undefined ? { bio: data.bio } : {}),
      ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      ...(data.accentColor !== undefined ? { accentColor: data.accentColor } : {}),
    },
  });
  return profile;
}

export { toPublic };
