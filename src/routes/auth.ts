import crypto from 'crypto';
import {and, eq, gt, isNull, sql} from 'drizzle-orm';
import express, {type Request, type Response} from 'express';
import {OAuth2Client} from 'google-auth-library';
import {z} from 'zod';
import {db} from '../db/index.ts';
import {passwordResetTokens, sessions, users} from '../db/schema.ts';
import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateOpaqueToken,
  getCanonicalAppUrl,
  getClearSessionCookieOptions,
  getClearStateCookieOptions,
  getSessionCookieOptions,
  getStateCookieOptions,
  hashPassword,
  isAllowedOrigin,
  isSafePhotoUrl,
  sha256Hex,
  timingSafeEqualHex,
  verifyPassword,
} from '../lib/auth-crypto.ts';
import {EmailNotConfiguredError, isResendConfigured, sendPasswordResetEmail} from '../lib/mailer.ts';
import {
  createRateLimiter,
  createSession,
  requireSameOriginForMutation,
  resolveSessionFromRequest,
  revokeSession,
  serializeAuthUser,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  type AuthRequest,
} from '../middleware/auth.ts';

const OAUTH_STATE_COOKIE = 'youmi_oauth_state';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const OAUTH_MAX_PENDING = 500;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

interface PendingOAuthState {
  codeVerifier: string;
  nonce: string;
  browserNonceHash: string;
  redirectUri: string;
  appOrigin: string;
  createdAt: number;
}

declare global {
  var __youmiOAuthStates: Map<string, PendingOAuthState> | undefined;
}

const pendingOAuthStates: Map<string, PendingOAuthState> =
  globalThis.__youmiOAuthStates ?? (globalThis.__youmiOAuthStates = new Map());

function pruneOAuthStates() {
  const now = Date.now();
  for (const [key, entry] of pendingOAuthStates) {
    if (now - entry.createdAt > OAUTH_STATE_TTL_MS) {
      pendingOAuthStates.delete(key);
    }
  }
  while (pendingOAuthStates.size > OAUTH_MAX_PENDING) {
    const oldest = pendingOAuthStates.keys().next().value;
    if (!oldest) break;
    pendingOAuthStates.delete(oldest);
  }
}

function getGoogleCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || '';
  return {clientId, clientSecret, configured: Boolean(clientId && clientSecret)};
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function renderOAuthCallbackHtml(
  res: Response,
  statusCode: number,
  ok: boolean,
  targetOrigin: string,
  errorMessage?: string,
) {
  const payload = ok
    ? {type: 'OAUTH_AUTH_SUCCESS'}
    : {type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Google sign-in could not be completed.'};
  const safeTarget = safeJsonForScript(targetOrigin);
  const safePayload = safeJsonForScript(payload);
  const heading = ok ? 'Signed in to YOUMI' : 'Could not sign in';
  const bodyText = ok
    ? 'Returning you to your planner...'
    : escapeHtml(errorMessage || 'Please close this window and try again.');

  // Avoid generic 502/503/504 codes in OAuth callbacks
  const safeStatus = statusCode >= 500 ? 400 : statusCode;
  const scriptNonce = crypto.randomBytes(16).toString('base64');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'none'; script-src 'nonce-${scriptNonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`,
  );
  res.status(safeStatus).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>YOUMI</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #FFF8F0; color: #3D314A; display: flex; min-height: 100vh; align-items: center; justify-content: center; text-align: center; padding: 24px; }
    .card { max-width: 360px; background: #FFFFFF; border-radius: 20px; padding: 28px; box-shadow: 0 12px 30px rgba(61, 49, 74, 0.08); }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 14px; color: #6B5D7A; margin: 0; line-height: 1.5; }
    a { display: inline-block; margin-top: 16px; color: #7C6A8F; font-weight: 600; font-size: 14px; text-decoration: none; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escapeHtml(heading)}</h1>
    <p>${bodyText}</p>
    <a href="/">Back to YOUMI</a>
  </div>
  <script nonce="${scriptNonce}">
    (function () {
      var payload = ${safePayload};
      var target = ${safeTarget};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, target);
          setTimeout(function () { window.close(); }, 180);
          return;
        }
      } catch (e) {}
      if (payload.type === 'OAUTH_AUTH_SUCCESS') {
        window.location.replace('/');
      }
    })();
  </script>
</body>
</html>`);
}

function getSafeAuthError(error: unknown, fallback: string): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? 'Please check your input.';
  }
  return fallback;
}

const registerSchema = z.object({
  displayName: z.string().trim().min(1, 'Please enter your name.').max(60, 'Name must be 60 characters or fewer.'),
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  password: z.string().min(1, 'Please enter your password.').max(128),
});

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
});

const resetSchema = z.object({
  token: z.string().trim().min(20, 'Invalid or expired reset link.').max(200),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

const authAttemptLimiter = createRateLimiter(15 * 60_000, 15, 'auth');
const recoveryLimiter = createRateLimiter(15 * 60_000, 10, 'recovery');
const oauthLimiter = createRateLimiter(15 * 60_000, 30, 'oauth');

export const authRouter = express.Router();

// Public auth configuration
authRouter.get('/api/auth/config', (_req: Request, res: Response) => {
  const {configured: googleEnabled} = getGoogleCredentials();
  res.json({
    googleEnabled,
    emailRecoveryEnabled: isResendConfigured(),
  });
});

// Current authenticated user session check
authRouter.get('/api/auth/me', async (req: AuthRequest, res: Response) => {
  try {
    const session = await resolveSessionFromRequest(req);
    if (!session) {
      res.status(401).json({error: 'Not signed in.'});
      return;
    }
    const cookies = (req as Request & {cookies?: Record<string, string>}).cookies;
    if (session.renewed && cookies?.[SESSION_COOKIE_NAME]) {
      res.cookie(SESSION_COOKIE_NAME, cookies[SESSION_COOKIE_NAME], getSessionCookieOptions(req, SESSION_TTL_MS));
    }
    res.json({user: session.user});
  } catch (error) {
    console.error('Auth me error:', error instanceof Error ? error.name : 'Error');
    res.status(500).json({error: 'Could not verify your session.'});
  }
});

// Register with email + password (Argon2id)
authRouter.post('/api/auth/register', requireSameOriginForMutation, authAttemptLimiter, async (req: Request, res: Response) => {
  try {
    const data = registerSchema.parse(req.body);
    const normalizedEmail = data.email.toLowerCase();

    const existing = await db
      .select({id: users.id})
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({error: 'An account with this email already exists. Please sign in instead.'});
      return;
    }

    const passwordHash = await hashPassword(data.password);
    const uid = `usr_${crypto.randomUUID()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: data.displayName,
        photoUrl: '',
        passwordHash,
        emailVerified: false,
      })
      .returning();

    const {token} = await createSession(created.id, String(req.headers['user-agent'] || ''));
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req, SESSION_TTL_MS));
    res.status(201).json({user: serializeAuthUser(created)});
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({error: getSafeAuthError(error, 'Please check your registration details.')});
      return;
    }
    const pgCode = (error as {code?: string; cause?: {code?: string}})?.code ??
      (error as {cause?: {code?: string}})?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({error: 'An account with this email already exists. Please sign in instead.'});
      return;
    }
    console.error('Register error:', error instanceof Error ? error.name : 'Error');
    res.status(500).json({error: 'Could not create your account right now. Please try again.'});
  }
});

// Sign in with email + password (Argon2id, constant-time dummy check for missing accounts)
authRouter.post('/api/auth/login', requireSameOriginForMutation, authAttemptLimiter, async (req: Request, res: Response) => {
  try {
    const data = loginSchema.parse(req.body);
    const normalizedEmail = data.email.toLowerCase();

    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    const userRow = rows[0];
    const ok = await verifyPassword(userRow?.passwordHash, data.password);
    if (!userRow || !ok) {
      res.status(401).json({error: 'Invalid email or password.'});
      return;
    }

    // Create a brand new session on login to prevent session fixation
    const {token} = await createSession(userRow.id, String(req.headers['user-agent'] || ''));
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req, SESSION_TTL_MS));
    res.json({user: serializeAuthUser(userRow)});
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({error: getSafeAuthError(error, 'Please check your email and password.')});
      return;
    }
    console.error('Login error:', error instanceof Error ? error.name : 'Error');
    res.status(500).json({error: 'Could not sign in right now. Please try again.'});
  }
});

// Sign out (revokes DB session row + clears cookie)
authRouter.post('/api/auth/logout', requireSameOriginForMutation, async (req: Request, res: Response) => {
  try {
    const cookies = (req as Request & {cookies?: Record<string, string>}).cookies;
    await revokeSession(cookies?.[SESSION_COOKIE_NAME]);
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions(req));
    res.json({ok: true});
  } catch (error) {
    console.error('Logout error:', error instanceof Error ? error.name : 'Error');
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions(req));
    res.json({ok: true});
  }
});

// Request password reset (Resend — stays honestly inactive until configured)
authRouter.post('/api/auth/forgot-password', requireSameOriginForMutation, recoveryLimiter, async (req: Request, res: Response) => {
  try {
    if (!isResendConfigured()) {
      res.status(503).json({
        configured: false,
        error: 'Password recovery email is not configured yet. Please contact support or sign in with Google.',
      });
      return;
    }

    const data = forgotSchema.parse(req.body);
    const normalizedEmail = data.email.toLowerCase();

    const rows = await db
      .select({id: users.id, email: users.email})
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (rows.length > 0) {
      const targetUser = rows[0];
      const rawToken = generateOpaqueToken(32);
      const tokenHash = sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await db.insert(passwordResetTokens).values({
        tokenHash,
        userId: targetUser.id,
        expiresAt,
      });

      const appUrl = getCanonicalAppUrl(req);
      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail(targetUser.email, resetUrl);
    }

    // Neutral response prevents email enumeration
    res.json({
      ok: true,
      message: 'If an account matches that email, a password reset link has been sent.',
    });
  } catch (error) {
    if (error instanceof EmailNotConfiguredError) {
      res.status(503).json({configured: false, error: error.message});
      return;
    }
    if (error instanceof z.ZodError) {
      res.status(400).json({error: getSafeAuthError(error, 'Please enter a valid email address.')});
      return;
    }
    console.error('Forgot password error:', error instanceof Error ? error.name : 'Error');
    res.status(500).json({error: 'Could not process your password reset request right now.'});
  }
});

// Complete password reset (single-use atomic token consumption + revoke all existing sessions)
authRouter.post('/api/auth/reset-password', requireSameOriginForMutation, recoveryLimiter, async (req: Request, res: Response) => {
  try {
    const data = resetSchema.parse(req.body);
    const tokenHash = sha256Hex(data.token);
    const newHash = await hashPassword(data.password);
    const now = new Date();

    const updatedUserId = await db.transaction(async (tx) => {
      const consumed = await tx
        .update(passwordResetTokens)
        .set({usedAt: now})
        .where(
          and(
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, now),
          ),
        )
        .returning({userId: passwordResetTokens.userId});

      if (consumed.length === 0) {
        return null;
      }

      const targetUserId = consumed[0].userId;
      await tx
        .update(users)
        .set({passwordHash: newHash, updatedAt: now})
        .where(eq(users.id, targetUserId));

      await tx.delete(sessions).where(eq(sessions.userId, targetUserId));
      return targetUserId;
    });

    if (!updatedUserId) {
      res.status(400).json({error: 'This reset link is invalid or has expired. Please request a new one.'});
      return;
    }

    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions(req));
    res.json({ok: true, message: 'Your password has been updated. Please sign in with your new password.'});
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({error: getSafeAuthError(error, 'Please enter a valid token and password.')});
      return;
    }
    console.error('Reset password error:', error instanceof Error ? error.name : 'Error');
    res.status(500).json({error: 'Could not reset your password right now. Please try again.'});
  }
});

// Start Google OAuth 2.0 + OIDC + PKCE (S256) flow
authRouter.get('/api/auth/google/url', oauthLimiter, (req: Request, res: Response) => {
  const {clientId, configured} = getGoogleCredentials();
  if (!configured) {
    res.status(503).json({
      configured: false,
      error: 'Google Sign-In is not configured yet. Please sign in with email and password.',
    });
    return;
  }

  pruneOAuthStates();
  const appOrigin = getCanonicalAppUrl(req);
  const requestOrigin = req.headers.origin;
  const safeTargetOrigin = requestOrigin && isAllowedOrigin(requestOrigin, req) ? requestOrigin : appOrigin;
  const redirectUri = `${appOrigin}/auth/callback`;

  const state = generateOpaqueToken(32);
  const nonce = generateOpaqueToken(24);
  const browserNonce = generateOpaqueToken(24);
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);

  pendingOAuthStates.set(state, {
    codeVerifier,
    nonce,
    browserNonceHash: sha256Hex(browserNonce),
    redirectUri,
    appOrigin: safeTargetOrigin,
    createdAt: Date.now(),
  });

  res.cookie(OAUTH_STATE_COOKIE, browserNonce, getStateCookieOptions(req, OAUTH_STATE_TTL_MS));

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  res.json({url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`});
});

// Google OAuth 2.0 callback
authRouter.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
  const fallbackOrigin = getCanonicalAppUrl(req);
  const clearState = () => res.clearCookie(OAUTH_STATE_COOKIE, getClearStateCookieOptions(req));

  try {
    const providerError = typeof req.query.error === 'string' ? req.query.error : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';

    // Always consume single-use state immediately
    const pending = state ? pendingOAuthStates.get(state) : undefined;
    if (state) pendingOAuthStates.delete(state);

    const targetOrigin = pending?.appOrigin || fallbackOrigin;

    if (providerError) {
      clearState();
      renderOAuthCallbackHtml(
        res,
        400,
        false,
        targetOrigin,
        providerError === 'access_denied' ? 'Google sign-in was cancelled.' : 'Google sign-in failed. Please try again.',
      );
      return;
    }

    if (!pending || Date.now() - pending.createdAt > OAUTH_STATE_TTL_MS || !code) {
      clearState();
      renderOAuthCallbackHtml(res, 400, false, targetOrigin, 'Sign-in session expired or is invalid. Please try again.');
      return;
    }

    const cookies = (req as Request & {cookies?: Record<string, string>}).cookies;
    const browserNonce = cookies?.[OAUTH_STATE_COOKIE] || '';
    clearState();

    if (!browserNonce || !timingSafeEqualHex(sha256Hex(browserNonce), pending.browserNonceHash)) {
      renderOAuthCallbackHtml(res, 403, false, targetOrigin, 'Sign-in verification failed. Please try again.');
      return;
    }

    const {clientId, clientSecret, configured} = getGoogleCredentials();
    if (!configured) {
      renderOAuthCallbackHtml(res, 400, false, targetOrigin, 'Google Sign-In is not configured on this server.');
      return;
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: pending.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: pending.codeVerifier,
      }).toString(),
    });

    if (!tokenResponse.ok) {
      console.error('Google token exchange failed with status:', tokenResponse.status);
      renderOAuthCallbackHtml(res, 400, false, targetOrigin, 'Could not complete Google sign-in. Please try again.');
      return;
    }

    const tokenJson = (await tokenResponse.json()) as {id_token?: string};
    if (!tokenJson.id_token) {
      renderOAuthCallbackHtml(res, 400, false, targetOrigin, 'Google did not return a valid identity token.');
      return;
    }

    const oauthClient = new OAuth2Client(clientId);
    const ticket = await oauthClient.verifyIdToken({
      idToken: tokenJson.id_token,
      audience: clientId,
    });
    const payload = ticket.getPayload();

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true ||
      payload.nonce !== pending.nonce
    ) {
      renderOAuthCallbackHtml(res, 401, false, targetOrigin, 'Google account verification failed.');
      return;
    }

    const googleSub = payload.sub;
    const normalizedEmail = payload.email.trim().toLowerCase();
    const displayName = (payload.name?.trim() || normalizedEmail.split('@')[0] || 'Friend').slice(0, 60);
    const photoUrl = payload.picture && isSafePhotoUrl(payload.picture) ? payload.picture : '';

    const userRow = await db.transaction(async (tx) => {
      const bySub = await tx
        .select()
        .from(users)
        .where(eq(users.googleSub, googleSub))
        .limit(1);

      if (bySub.length > 0) {
        const [updated] = await tx
          .update(users)
          .set({
            email: normalizedEmail,
            displayName: bySub[0].displayName || displayName,
            photoUrl: photoUrl || bySub[0].photoUrl,
            emailVerified: true,
            updatedAt: new Date(),
          })
          .where(eq(users.id, bySub[0].id))
          .returning();
        return updated;
      }

      // Link verified Google identity to existing account with matching lowercase email (preserves existing planner data!)
      const byEmail = await tx
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${normalizedEmail}`)
        .limit(1);

      if (byEmail.length > 0) {
        const [linked] = await tx
          .update(users)
          .set({
            googleSub,
            emailVerified: true,
            photoUrl: byEmail[0].photoUrl || photoUrl,
            updatedAt: new Date(),
          })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        return linked;
      }

      const [created] = await tx
        .insert(users)
        .values({
          uid: `usr_${crypto.randomUUID()}`,
          email: normalizedEmail,
          displayName,
          photoUrl,
          googleSub,
          emailVerified: true,
        })
        .returning();
      return created;
    });

    const {token} = await createSession(userRow.id, String(req.headers['user-agent'] || ''));
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req, SESSION_TTL_MS));
    renderOAuthCallbackHtml(res, 200, true, targetOrigin);
  } catch (error) {
    clearState();
    console.error('OAuth callback error:', error instanceof Error ? error.name : 'Error');
    renderOAuthCallbackHtml(res, 400, false, fallbackOrigin, 'Google sign-in could not be completed. Please try again.');
  }
});
