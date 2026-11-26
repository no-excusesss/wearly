import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { query } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import type { UserRow } from './types.js';

declare global {
  namespace Express {
    interface Request {
      account?: UserRow;
    }
  }
}
export const tokenHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export const sessionToken = (req: Request) =>
  req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('wearly_session='))
    ?.slice('wearly_session='.length) ?? '';
export async function startSession(
  req: Request,
  res: Response,
  userId: string,
) {
  const old = sessionToken(req);
  if (old)
    await query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash(old)]);
  const token = randomBytes(32).toString('hex');
  await query(
    "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",
    [tokenHash(token), userId],
  );
  res.cookie('wearly_session', token, {
    httpOnly: true,
    secure: config.production,
    sameSite: 'lax',
    maxAge: 30 * 86400_000,
    path: '/',
  });
}
export async function requireAccount(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = sessionToken(req);
    if (!token || !/^[a-f0-9]{64}$/.test(token))
      throw new ApiError(401, 'Please sign in to continue.');
    const result = await query<UserRow>(
      'SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',
      [tokenHash(token)],
    );
    if (!result.rows[0])
      throw new ApiError(401, 'Your session expired. Please sign in again.');
    req.account = result.rows[0];
    next();
  } catch (error) {
    next(error);
  }
}
export function requireOwnership(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (req.params.userId && req.params.userId !== req.account?.id)
    return next(new ApiError(403, 'This account is not yours.'));
  next();
}
// In-memory per-process guard; deploy behind a shared rate limiter for multi-instance hosting.
const attempts = new Map<string, { count: number; expires: number }>();
export function authRateLimit(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const key = `${req.ip}:${req.path}`;
  const now = Date.now();
  if (attempts.size > 10000)
    for (const [entry, value] of attempts)
      if (value.expires < now) attempts.delete(entry);
  const record = attempts.get(key);
  if (!record || record.expires < now)
    attempts.set(key, { count: 1, expires: now + 15 * 60_000 });
  else if (++record.count > 25)
    return next(
      new ApiError(429, 'Too many attempts. Please try again in 15 minutes.'),
    );
  next();
}
