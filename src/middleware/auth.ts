import {and, eq, gt} from 'drizzle-orm';
import type {NextFunction, Request, Response} from 'express';
import {db} from '../db/index.ts';
import {sessions, users} from '../db/schema.ts';
import {generateOpaqueToken, isAllowedOrigin, sha256Hex} from '../lib/auth-crypto.ts';

export const SESSION_COOKIE_NAME = 'youmi_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000; // Renew if <15 days left

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  emailVerified: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  sessionId?: number;
  sessionToken?: string;
}

export interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(windowMs: number, maxRequests: number, label: string) {
  const buckets = new Map<string, RateBucket>();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(windowMs, 60_000));
  timer.unref?.();

  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const key = `${label}:${req.user?.uid ?? req.ip ?? 'unknown'}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = {count: 0, resetAt: now + windowMs};
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - bucket.count)));
    if (bucket.count > maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({error: 'Too many requests. Please pause for a moment and try again.'});
      return;
    }
    next();
  };
}

export function serializeAuthUser(row: {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  passwordHash: string | null;
  googleSub: string | null;
  emailVerified: boolean;
}): AuthUser {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    photoUrl: row.photoUrl,
    emailVerified: row.emailVerified,
    hasPassword: Boolean(row.passwordHash),
    hasGoogle: Boolean(row.googleSub),
  };
}

export async function createSession(userId: number, userAgent: string): Promise<{token: string; expiresAt: Date}> {
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const safeUa = (userAgent || '').slice(0, 240);

  await db.insert(sessions).values({
    tokenHash,
    userId,
    userAgent: safeUa,
    expiresAt,
  });

  return {token, expiresAt};
}

export async function revokeSession(rawToken: string | undefined): Promise<void> {
  if (!rawToken || typeof rawToken !== 'string') return;
  const tokenHash = sha256Hex(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function revokeAllUserSessions(userId: number): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function resolveSessionFromRequest(req: AuthRequest): Promise<{user: AuthUser; sessionId: number; renewed: boolean} | null> {
  const cookies = (req as Request & {cookies?: Record<string, string>}).cookies;
  const rawToken = cookies?.[SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 20 || rawToken.length > 200) {
    return null;
  }

  const tokenHash = sha256Hex(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        photoUrl: users.photoUrl,
        passwordHash: users.passwordHash,
        googleSub: users.googleSub,
        emailVerified: users.emailVerified,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) {
    return null;
  }

  const match = rows[0];
  let renewed = false;
  const remainingMs = match.expiresAt.getTime() - now.getTime();
  if (remainingMs < SESSION_RENEW_THRESHOLD_MS) {
    const newExpiry = new Date(now.getTime() + SESSION_TTL_MS);
    await db
      .update(sessions)
      .set({expiresAt: newExpiry, lastSeenAt: now})
      .where(eq(sessions.id, match.sessionId));
    renewed = true;
  }

  return {
    user: serializeAuthUser(match.user),
    sessionId: match.sessionId,
    renewed,
  };
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const session = await resolveSessionFromRequest(req);
    if (!session) {
      res.status(401).json({error: 'Please sign in to continue.'});
      return;
    }
    const cookies = (req as Request & {cookies?: Record<string, string>}).cookies;
    req.user = session.user;
    req.sessionId = session.sessionId;
    req.sessionToken = cookies?.[SESSION_COOKIE_NAME];
    next();
  } catch (error) {
    console.error('Session verification failed:', error instanceof Error ? error.name : 'Error');
    res.status(500).json({error: 'Could not verify your session. Please try again.'});
  }
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireSameOriginForMutation(req: Request, res: Response, next: NextFunction) {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (origin) {
    if (!isAllowedOrigin(origin, req)) {
      res.status(403).json({error: 'Cross-origin request denied.'});
      return;
    }
    next();
    return;
  }

  const fetchSite = (req.headers['sec-fetch-site'] as string | undefined)?.toLowerCase();
  if (fetchSite === 'cross-site') {
    res.status(403).json({error: 'Cross-site request denied.'});
    return;
  }

  next();
}
