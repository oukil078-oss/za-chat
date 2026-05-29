import { z } from 'zod';

// E.164-ish phone: + and 7–15 digits.
const phoneRegex = /^\+?[1-9]\d{6,14}$/;
const usernameRegex = /^[a-zA-Z0-9_.]+$/;

export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Enter a valid phone number (e.g. +213xxxxxxxxx)'),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(usernameRegex, 'Use only letters, numbers, dot and underscore'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long'),
  displayName: z.string().trim().min(1, 'Display name is required').max(60).optional(),
});

export const loginSchema = z.object({
  // identifier can be email, phone, or username
  identifier: z.string().trim().min(1, 'Enter your email, phone, or username'),
  password: z.string().min(1, 'Enter your password'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(), // may also arrive via cookie
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email, phone, or username'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  bio: z.string().trim().max(280).optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  accentColor: z
    .string()
    .regex(/^#([0-9a-fA-F]{6})$/, 'Use a hex color like #6366f1')
    .optional()
    .nullable(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
