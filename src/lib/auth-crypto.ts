import argon2 from 'argon2';
import crypto from 'crypto';
import type {CookieOptions, Request} from 'express';

const IS_PROD = process.env.NODE_ENV === 'production';

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
} as const;

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = argon2.hash(crypto.randomBytes(32).toString('base64url'), ARGON2_OPTIONS);
  }
  return dummyHashPromise;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string | null | undefined, password: string): Promise<boolean> {
  if (!hash) {
    // Perform dummy Argon2id verification to keep timing uniform across missing/Google-only accounts
    await argon2.verify(await getDummyHash(), password).catch(() => false);
    return false;
  }
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function generateCodeChallenge(verifier: string): string {
  return crypto.createHash('sha256').update(verifier, 'ascii').digest('base64url');
}

export function isHttpsRequest(req: Request): boolean {
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) return forwardedProto === 'https';
  return req.secure;
}

export function getCookieSameSite(): 'lax' | 'none' {
  const configured = (process.env.SESSION_COOKIE_SAMESITE || 'lax').trim().toLowerCase();
  return configured === 'none' ? 'none' : 'lax';
}

export function getSessionCookieOptions(req: Request, maxAgeMs: number): CookieOptions {
  const sameSite = getCookieSameSite();
  const secure = sameSite === 'none' || IS_PROD || isHttpsRequest(req);
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getClearSessionCookieOptions(req: Request): CookieOptions {
  const {maxAge: _ignored, ...opts} = getSessionCookieOptions(req, 0);
  return opts;
}

export function getStateCookieOptions(req: Request, maxAgeMs: number): CookieOptions {
  const sameSite = getCookieSameSite();
  const secure = sameSite === 'none' || IS_PROD || isHttpsRequest(req);
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getClearStateCookieOptions(req: Request): CookieOptions {
  const {maxAge: _ignored, ...opts} = getStateCookieOptions(req, 0);
  return opts;
}

export function buildAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const rawList = [
    process.env.APP_URL,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
  ];
  for (const item of rawList) {
    if (!item) continue;
    try {
      allowed.add(new URL(item.trim()).origin);
    } catch {
      // Ignore malformed origin entries
    }
  }
  return allowed;
}

const STATIC_ALLOWED_ORIGINS = buildAllowedOrigins();

export function getRequestHostOrigin(req: Request): string | null {
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = (forwardedHost || req.headers.host || '').trim();
  if (!host) return null;
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return null;
  }
}

export function isAllowedOrigin(origin: string | undefined, req: Request): boolean {
  if (!origin) return true;
  let parsedOrigin: string;
  let hostname: string;
  try {
    const parsed = new URL(origin);
    parsedOrigin = parsed.origin;
    hostname = parsed.hostname;
  } catch {
    return false;
  }
  if (STATIC_ALLOWED_ORIGINS.has(parsedOrigin)) return true;

  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = (forwardedHost || req.headers.host || '').trim();
  if (host) {
    const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() || req.protocol;
    if (parsedOrigin === `${proto}://${host}` || parsedOrigin === `https://${host}`) {
      return true;
    }
  }

  if (!IS_PROD && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return true;
  }
  return false;
}

export function getCanonicalAppUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through only if APP_URL is malformed
    }
  }
  const reqOrigin = getRequestHostOrigin(req);
  if (reqOrigin && isAllowedOrigin(reqOrigin, req)) {
    return reqOrigin;
  }
  return 'http://localhost:3000';
}

export function isSafePhotoUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}
