import rateLimit from 'express-rate-limit';

/** Aggressive limiter for auth endpoints (login, signup, reset). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, slow down.' } },
});

/** Generous limiter for general API traffic. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests.' } },
});
