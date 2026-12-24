# YOUMI — Security Audit & Authentication Migration Walkthrough

This document records the verified security audit hardening and the completed migration from **Firebase Authentication** to **Express + PostgreSQL** authentication in the current **YOUMI** codebase. Every item below reflects code and tests verified in this repository.

---

## 1. Current Architecture

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `vite-plugin-pwa` (Workbox service worker with `/^\/api\//` and `/^\/auth\//` excluded from SPA fallback)
- **Backend:** Express 4 (`server.ts`, started via `tsx server.ts`), `cookie-parser`, Zod v4 request validation
- **Database:** Existing Google Cloud SQL PostgreSQL instance accessed via `pg` + Drizzle ORM (`src/db/index.ts`, `src/db/schema.ts`) — **32 tables total** (`users`, `sessions`, `password_reset_tokens` + **29 user-scoped planner tables**)
- **Authentication (Zero Firebase):**
  - **Password hashing:** Argon2id (`argon2` — 64 MiB memory, 3 iterations, parallelism 1)
  - **Sessions:** Opaque random tokens stored **only as SHA-256 hashes** in PostgreSQL `sessions` table, delivered via `youmi_session` cookie (`HttpOnly`, `Secure` in production/HTTPS, `SameSite=Lax` by default, configurable via `SESSION_COOKIE_SAMESITE`)
  - **Google Sign-In:** Direct Google OAuth 2.0 / OpenID Connect with PKCE (`S256`), single-use `state` bound to `youmi_oauth_state` `HttpOnly` cookie, OIDC `nonce`, and `google-auth-library` `verifyIdToken` (`email_verified === true`)
  - **Password recovery:** Prepared for Resend (`RESEND_API_KEY`, `EMAIL_FROM`), honestly inactive (`503`) until configured
  - **CSRF protection:** `requireSameOriginForMutation` rejects cross-origin `POST`/`PUT`/`PATCH`/`DELETE` requests

---

## 2. Database Backup & Additive Migration

- **Pre-migration backup:** Created and verified at `backups/youmi-pre-auth-backup.json` (gitignored, 30 tables, 235,724 bytes, all rows + schema metadata exported).
- **Important finding:** Live Cloud SQL contained **2 pre-existing `users` rows** with planner records (`tasks: 10`, `events: 9`, `habit_logs: 90`, `journal_pages: 23`). Both accounts and all planner records were preserved intact.
- **Additive schema changes (`src/db/schema.ts`, pushed via `cloudsql.UpdateSchema`):**
  - Extended `users`: added nullable `password_hash`, nullable `google_sub`, `email_verified` (`boolean`, default `false`), `updated_at` (`timestamp`), unique index `users_email_lower_idx` on `lower(email)`, and unique index `users_google_sub_idx` on `google_sub`.
  - Added `sessions` (`id`, `token_hash` unique, `user_id` FK→`users.id` cascade, `user_agent`, `expires_at`, `created_at`, `last_seen_at`, indexes on `user_id` & `expires_at`).
  - Added `password_reset_tokens` (`id`, `token_hash` unique, `user_id` FK→`users.id` cascade, `expires_at`, `used_at`, `created_at`, indexes on `user_id` & `expires_at`).
  - **Account preservation on Google login:** Verified Google sign-ins matching an existing `lower(email)` link `google_sub` onto that existing `users.id` row so existing planner data stays attached.
- **Zero drops, renames, or truncations** were performed on any table.

---

## 3. Files Added, Modified & Removed

### Added
- `src/lib/auth-crypto.ts` — Argon2id hashing/verification (with dummy hash timing protection), opaque tokens, SHA-256 hashing, constant-time compare, PKCE `S256`, origin allowlist, and cookie options.
- `src/lib/mailer.ts` — Resend email sender (remains cleanly inactive until `RESEND_API_KEY` + `EMAIL_FROM` are set; never logs tokens or secrets).
- `src/routes/auth.ts` — Auth routes: `GET /api/auth/config`, `GET /api/auth/me`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/google/url`, and `GET /auth/callback` (per-response CSP nonce + exact-origin `postMessage`).
- `src/lib/auth-client.ts` — Cookie-based `authFetch` (`credentials: 'include'`) and client auth methods.

### Modified
- `src/db/schema.ts` — Added auth columns/indexes on `users` plus `sessions` and `password_reset_tokens`.
- `src/db/seed.ts` — Removed unused legacy `getOrCreateUser` upsert helper.
- `src/middleware/auth.ts` — Replaced Firebase token check with PostgreSQL session lookup, sliding renewal, session revocation helpers, `createRateLimiter`, and `requireSameOriginForMutation`.
- `server.ts` — Mounted `cookieParser()`, `authRouter`, session auth + CSRF protection + credentials CORS, updated `resolveUser` to use `req.user`, removed Firebase domains from production CSP.
- `vite.config.ts` — Added `/^\/auth\//` to `navigateFallbackDenylist`.
- `src/components/SignInScreen.tsx` — Added Sign In, Create Account, Forgot Password (honest inactive notice when Resend unset), and Reset Password views alongside Google Sign-In, preserving YOUMI's design and Arabic/English localization.
- `src/components/views/IbadahView.tsx` — Switched `authFetch` import to `src/lib/auth-client.ts`.
- `src/App.tsx` — Replaced Firebase auth observer/handlers with Express session state and `/reset-password` token handling.
- `package.json` — Added `argon2`, `cookie-parser`, `@types/cookie-parser`, `google-auth-library`; removed `firebase` and `firebase-admin`.
- `.env.example` — Added `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_COOKIE_SAMESITE`, `RESEND_API_KEY`, and `EMAIL_FROM`.
- `.gitignore` — Added `backups/`.

### Removed
- `src/lib/firebase.ts`
- `src/lib/firebase-admin.ts`
- `firebase-applet-config.json`

---

## 4. Security Controls Preserved & Added

- **Authentication & sessions:** Server-side session rows in PostgreSQL, SHA-256 token hashes only, fresh session created on login/register/OAuth (prevents fixation), all sessions deleted on password reset, single session deleted on logout.
- **Passwords:** Minimum 10 characters, Argon2id hashed, identical generic `401` message and dummy verification on unknown email / Google-only accounts.
- **User-data isolation:** All 29 planner tables remain scoped by `users.id` foreign keys and Drizzle `userId` filters on reads, updates, deletes, and parent-child mutations.
- **Rate limiting (in-memory):**
  - Auth login/register: `15 req / 15 min`
  - Password recovery/reset: `10 req / 15 min`
  - Google OAuth URL: `30 req / 15 min`
  - Authenticated `/api/*`: `240 req / min`
  - Expensive reads (`/api/bootstrap`, `/api/ibadah/prayer-times`): `40 req / min`
  - Destructive actions (`/api/notebooks/starter`, `/api/data/clear`, `/api/data/seed`): `10 req / min`
- **Headers & CORS:** `X-Powered-By` disabled, CSP/HSTS in production (Firebase removed; per-response nonce on `/auth/callback`), `COOP: same-origin-allow-popups`, `CORP: same-site`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, explicit CORS allowlist with `Access-Control-Allow-Credentials: true` (never wildcard `*`).
- **Previously hardened protections intact:** Scoped body limits (`256kb` / `6mb`), `isSafeImageSrc` / `sanitizeImageUrl`, `safeColorSchema`, `sanitizeServerRichHtml` / `sanitizeRichHtml`, offline queue relative-path guard, `build.sourcemap: false`, safe JSON error handling.

---

## 5. Verification Results

- **Live auth & isolation suite (`http://127.0.0.1:3000`):** **30 / 30 passed** — unauthenticated `401` gates, register `201` with `HttpOnly; SameSite=Lax`, no `passwordHash` leakage, case-insensitive duplicate `409`, weak password `400`, authenticated `/api/auth/me` & `/api/bootstrap`, cross-user isolation (`User B` cannot view, `PATCH`, or `DELETE` `User A`'s task), CSRF `Origin` `403` on task creation & logout, uniform generic `401` login error, fresh session token on login, logout server-side revocation (`401` on reused cookie), honest `503` on unconfigured Resend & Google OAuth URL, `400` on invalid reset token, `400` HTML with CSP nonce & `OAUTH_AUTH_ERROR` on invalid OAuth callback.
- **Database verification:** Confirmed `$argon2id$` prefix in `users.password_hash` and 64-char SHA-256 hex in `sessions.token_hash`.
- **Password reset flow test:** Verified atomic single-use reset (`200`), all sessions revoked (`1 -> 0`), token replay blocked (`400`), and login with new password succeeded (`200`).
- **Test cleanup:** Deleted both synthetic `@example.invalid` test users; verified exact original row counts restored (`users: 2`, `tasks: 10`, `events: 9`, `habit_logs: 90`, `journal_pages: 23`, `sessions: 0`, `password_reset_tokens: 0`).
- **Firebase removal check:** `ZERO_FIREBASE_REFS` across source code and config.
- **Build & type check:** `vite build` (`compile_applet`) succeeded, `tsc --noEmit` (`lint_applet`) succeeded.
- **Bundle scan (`dist/`):** Clean (zero secret/firebase/passwordHash matches, `0` `.map` files).

---

## 6. Railway Environment Variables & Google OAuth Setup

Configure these variables in **Railway → Service → Variables** (never prefix with `VITE_`):

| Variable | Value / Purpose |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `3000` (or Railway's assigned port) |
| `APP_URL` | `https://youmi-production-635f215e.up.railway.app` |
| `ALLOWED_ORIGINS` | Optional comma-separated extra trusted origins |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | Existing Cloud SQL PostgreSQL connection credentials |
| `SESSION_COOKIE_SAMESITE` | `lax` (default for Railway production) |
| `GOOGLE_CLIENT_ID` | From Google Cloud Console OAuth 2.0 Web Client |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console OAuth 2.0 Web Client |
| `RESEND_API_KEY` | Optional — leave unset until ready to enable password recovery |
| `EMAIL_FROM` | Optional — verified sender address for Resend (e.g. `YOUMI <no-reply@yourdomain.com>`) |

**Google Cloud Console → Credentials → OAuth 2.0 Client ID (Web application):**
- Authorized JavaScript origins: `https://youmi-production-635f215e.up.railway.app`
- Authorized redirect URI: `https://youmi-production-635f215e.up.railway.app/auth/callback`
  *(Add AI Studio Dev/Shared URLs with `/auth/callback` only if testing Google OAuth inside preview.)*

---

## 7. Remaining Limitations

- **Live Google OAuth & Resend testing:** End-to-end Google sign-in and email delivery can be tested once `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and (optionally) `RESEND_API_KEY` + `EMAIL_FROM` are added in Railway.
- **In-memory rate limiting:** Move to Redis or an edge limiter before scaling horizontally across multiple instances.
- **PostgreSQL RLS:** Not enabled; isolation is enforced in Express/Drizzle queries scoped to `req.user.id`.
- **Offline cache:** Planner snapshots cached for PWA offline mode remain unencrypted in `localStorage` (scoped per `uid` and cleared on sign-out).
