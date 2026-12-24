# YOUMI — Security Audit & Hardening Walkthrough

This document records the actual security audit findings, hardening changes implemented in the current **YOUMI** codebase, verification results, and remaining risks or manual actions required before public launch. Every claim below corresponds to verified code currently present in the repository.

---

## 1. Verified Technology Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `vite-plugin-pwa` (Workbox service worker)
- **Backend:** Express 4 (`server.ts`, started via `tsx server.ts`) with Zod v4 request validation
- **Database:** Cloud SQL PostgreSQL accessed via `pg` + Drizzle ORM (`src/db/index.ts`, `src/db/schema.ts`) — **30 tables total** (`users` + **29 user-scoped planner tables**)
- **Authentication:** Firebase Authentication (Google Sign-In popup with non-iframe redirect fallback in `src/lib/firebase.ts`) + Firebase Admin SDK (`src/lib/firebase-admin.ts`, `src/middleware/auth.ts`)
- **External API Proxy:** Server-side `GET /api/ibadah/prayer-times` fetches exclusively from hardcoded host `https://api.aladhan.com`
- **API Surface:** **67 `/api/*` route handlers** in `server.ts` — 1 public (`GET /api/health`) and **66 protected** by `requireAuth` and `apiGeneralLimiter`

---

## 2. Files Changed & What Each Change Does

| File | Summary of Verified Changes |
|---|---|
| `server.ts` | Disabled `x-powered-by`, enabled `trust proxy`, added security headers (CSP in production, HSTS in production, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP), added explicit CORS allowlist handling for `/api/*`, split JSON body size limits (`256kb` default / `6mb` for media routes), added in-memory sliding-window rate limiters, added `isSafeImageSrc` / `safeImageSrcSchema` / `safeColorSchema`, tightened `sanitizeServerRichHtml` with per-property CSS allowlist validation (`isSafeServerStyleValue`), added safe `decodeURIComponent` handling in `/api/budgets/:category`, added finite coordinate bounds checks in `/api/ibadah/prayer-times`, added defense-in-depth `userId` filters on `habitLogs` and `adhkarFavorites` deletes, replaced raw HTTP 500 error messages in `sendError`, and added a catch-all JSON error handler for `400`/`413`/`500`. |
| `src/middleware/auth.ts` | Replaced full error object logging on rejected tokens with safe error-code logging (`console.warn('Rejected Firebase ID token:', code)`). |
| `src/lib/richText.ts` | Added `sanitizeImageUrl` (blocks `javascript:`, `data:text/html`, `data:image/svg+xml`, path traversal, and URLs with embedded credentials), clamped `font-size` `px` values to `8–72px`, and updated the non-DOM `htmlToPlainText` fallback to preserve paragraph newlines. |
| `src/components/journal/ScrapbookEditor.tsx` | Added `ALLOWED_UPLOAD_MIME` (`image/jpeg`, `image/jpg`, `image/png`, `image/webp`, `image/gif`) and a 10 MB raw file-size check inside `compressImageFile` before reading uploaded files. |
| `src/components/journal/ScrapbookPageCanvas.tsx` | Wrapped rendered photo `item.src` with `sanitizeImageUrl(...)` and added `referrerPolicy="no-referrer"`. |
| `src/components/views/GoalsView.tsx` | Restricted `handleVisionFile` to raster MIME types (`jpeg`, `jpg`, `png`, `webp`, `gif`) within 900 KB, sanitized stored data URLs via `sanitizeImageUrl`, and sanitized rendered `item.imageUrl` through `sanitizeImageUrl`. |
| `src/lib/offlineCache.ts` | Added `isSafeRelativeApiUrl` checking `url.startsWith('/api/') && !url.includes('..') && !url.startsWith('//')` on both `enqueueOfflineMutation` and `flushOfflineQueue`. |
| `.env.example` | Replaced template values with empty server-side placeholders for `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`, `APP_URL`, `ALLOWED_ORIGINS`, `NODE_ENV`, `PORT`, and `GEMINI_API_KEY`. |
| `vite.config.ts` | Explicitly set `build: { sourcemap: false }` to keep source maps out of production builds. |

---

## 3. Authentication & Authorization Checks

- **Server-side verification (`src/middleware/auth.ts:9-34`, `server.ts:279`):** Every `/api/*` endpoint except `GET /api/health` (`server.ts:274`) passes through `app.use('/api', requireAuth, apiGeneralLimiter)`.
- **Bearer token validation:** Requests missing an `Authorization: Bearer <token>` header or supplying an empty/invalid token are rejected with `401 Unauthorized` before reaching any route handler or database query.
- **Identity resolution (`server.ts:253-262`):** `resolveUser(req)` derives `uid`, `email`, `displayName`, and `photoUrl` (filtered through `isSafeImageSrc`) strictly from the verified Firebase decoded ID token (`req.user`). The server never trusts a client-supplied `userId`.
- **Token logging hygiene (`src/middleware/auth.ts:30-31`):** Rejected tokens log only the Firebase error code (or `'invalid_token'`), not raw tokens or full error objects.
- **Sign-out cleanup (`src/App.tsx:370-375`):** `handleSignOut` clears the signed-in account's `localStorage` offline bootstrap cache and queued mutations via `clearOfflineData(fbUser?.uid)` before calling Firebase `logOut()`.
- **Admin routes & roles:** YOUMI currently has **no admin dashboard, no admin API routes, no role column on `users`, and no default/hardcoded admin credentials**. No route accepts or persists a client-supplied `role` field.

---

## 4. Database Access & User-Data Isolation

- **Parameterized queries:** All database reads and writes go through Drizzle ORM query builders with bound parameters (`eq`, `and`, `asc`, `desc`). No `sql.raw` calls were found in `src/` or `server.ts`.
- **User-scoped schema (`src/db/schema.ts`):** All **29** planner tables reference `users.id` via a non-null foreign key (`user_id` with `onDelete: 'cascade'`): `preferences`, `tasks`, `events`, `water_logs`, `habits`, `habit_logs`, `journal_entries`, `journal_notebooks`, `journal_pages`, `goals`, `milestones`, `vision_items`, `wellness_logs`, `sleep_logs`, `workouts`, `meals`, `grocery_items`, `transactions`, `budgets`, `notes`, `focus_sessions`, `ibadah_settings`, `prayer_logs`, `quran_readings`, `quran_bookmarks`, `adhkar_logs`, `adhkar_favorites`, `personal_duas`, and `ibadah_reflections`.
- **Application-layer ownership scoping:**
  - `GET /api/bootstrap` queries every table with `.where(eq(table.userId, user.id))`.
  - `PATCH` and `DELETE` endpoints filter by `and(eq(table.id, id), eq(table.userId, user.id))`.
  - Parent-child mutations (`POST /api/habits/:id/toggle`, `POST /api/goals/:id/milestones`, `POST /api/notebooks/:id/pages`, `POST /api/pages/reorder`, `POST /api/pages/:id/duplicate`) verify ownership of the parent record with `user.id` first.
  - Upserts (`PUT /api/water/:date`, `PUT /api/wellness/:date`, `PUT /api/budgets/:category`, `PUT /api/ibadah/prayers`, `PUT /api/ibadah/adhkar`, `PUT /api/ibadah/reflection/:date`) key conflicts on `userId`.
  - Toggle-delete operations on `habitLogs` (`server.ts:738`) and `adhkarFavorites` (`server.ts:2093`) now also include `eq(table.userId, user.id)` in the `DELETE` predicate for defense in depth.
  - `POST /api/data/clear` and `POST /api/data/seed` operate strictly on the resolved authenticated `user.id`.
- **Not implemented (noted in Section 9):** PostgreSQL Row-Level Security (RLS) is **not** currently enabled at the database engine level; isolation is enforced at the application/ORM layer using a single database user configured via `SQL_USER` / `SQL_PASSWORD`.

---

## 5. CORS & Security Headers

### Security Headers (`server.ts:50-51`, `106-132`)
- `app.disable('x-powered-by')` removes the Express fingerprint header.
- `app.set('trust proxy', 1)` ensures `req.ip` and `req.protocol` reflect reverse-proxy headers on Cloud Run.
- Sent on every response:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()`
  - `Cross-Origin-Opener-Policy: same-origin-allow-popups` (keeps Google Sign-In popup functioning)
  - `Cross-Origin-Resource-Policy: same-site`
- Sent when `NODE_ENV === 'production'`:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  - `Content-Security-Policy` with:
    - `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `form-action 'self'`
    - `script-src 'self' https://apis.google.com https://*.firebaseapp.com`
    - `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`
    - `font-src 'self' https://fonts.gstatic.com data:`
    - `img-src 'self' data: blob: https://*.googleusercontent.com https://*.ggpht.com`
    - `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://firebaseinstallations.googleapis.com`
    - `frame-src 'self' https://*.firebaseapp.com https://accounts.google.com`
    - `worker-src 'self' blob:`, `manifest-src 'self'`
    - `frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog`
- Note: CSP and HSTS are gated on `IS_PROD` (`NODE_ENV === 'production'`) so Vite dev scripts/HMR are unaffected outside production.
- Production static headers (`server.ts:2232-2237`) serve `manifest.webmanifest` as `application/manifest+json; charset=utf-8` (`Cache-Control: no-cache`) and `sw.js` with `Cache-Control: no-cache, no-store, must-revalidate` and `Service-Worker-Allowed: /`.

### CORS Allowlist (`server.ts:56-103`, `136-158`)
- Applied strictly to `/api*` routes.
- Allowed origins:
  1. Origins parsed from `process.env.APP_URL` and comma-separated `process.env.ALLOWED_ORIGINS`.
  2. Exact same-host origin matching `x-forwarded-host` (or `host`) with `x-forwarded-proto` (or `req.protocol` / `https`).
  3. `localhost` and `127.0.0.1` **only when `NODE_ENV !== 'production'`**.
- Disallowed origins receive `403` (both regular requests and `OPTIONS` preflight).
- Wildcard `Access-Control-Allow-Origin: *` is never emitted.
- Allowed methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`; allowed headers: `Authorization, Content-Type`; `Vary: Origin`; `Access-Control-Max-Age: 600`.

---

## 6. Input Validation, Sanitization & File-Upload Restrictions

- **Zod schema validation:** All mutating routes validate payloads with Zod schemas enforcing types, enums, string lengths, numeric ranges, and `YYYY-MM-DD` date regexes (`DATE_RE`).
- **Scoped JSON payload size limits (`server.ts:162-171`):**
  - Default limit: `256kb` for all standard routes.
  - Media limit: `6mb` only for `/api/journal`, `/api/vision`, `/api/notebooks`, and `/api/pages`.
- **Safe image URLs & upload MIME allowlist:**
  - Server (`server.ts:215-233`) and client (`src/lib/richText.ts:117-135`) allow only:
    - Empty string `''`
    - Relative `/src/assets/` or `/images/` paths (rejecting `..`, `//`, `<`, `>`, `"`, `'`)
    - Base64 raster data URLs matching `^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$` (blocks SVG, HTML, and arbitrary MIME types)
    - `https://` URLs with no embedded username or password
  - Enforced on `journalEntries.photoUrl`, `visionItems.imageUrl`, `scrapbookElementSchema.src`, `resolveUser` (`decoded.picture`), `ScrapbookPageCanvas.tsx`, and `GoalsView.tsx`.
  - File inputs: `ScrapbookEditor.tsx:92-100` enforces raster MIME types and a 10 MB raw file-size cap before reading; `GoalsView.tsx:91-99` enforces raster MIME types and a 900 KB cap.
- **Color field validation (`server.ts:214`, `235-236`):** `safeColorSchema` validates habit, goal, notebook cover/ribbon, and scrapbook color fields against hex/rgb/rgba patterns (`HEX_OR_RGBA_RE`).
- **Rich-text XSS sanitization:**
  - Server (`server.ts:846-912`): `sanitizeServerRichHtml` strips HTML comments and dangerous blocks (`script`, `style`, `iframe`, `object`, `embed`, `svg`, `math`), allowlists tags (`div`, `p`, `br`, `span`, `b`, `strong`, `i`, `em`, `u`, `ul`, `ol`, `li`), allowlists `dir` (`auto`/`rtl`/`ltr`), allowlists CSS properties and validates each value via `isSafeServerStyleValue` (blocking `url(`, `expression(`, `javascript:`, `@import`, quotes, angle brackets, backslashes, semicolons, and clamping `px` font sizes to `8–72px`).
  - Client (`src/lib/richText.ts:89-203`, `src/components/journal/RichTextEditableBlock.tsx`): `sanitizeRichHtml` uses `DOMParser` with the same tag/style allowlist and `8–72px` clamp before writing to `innerHTML` or `dangerouslySetInnerHTML`.
- **Safe URI decoding & coordinate bounds:**
  - `/api/budgets/:category` (`server.ts:1714-1721`) catches `decodeURIComponent` errors and returns `400`.
  - `/api/ibadah/prayer-times` (`server.ts:1886-1910`) clamps `city`/`country` to 80 chars, `lat`/`lng` strings to 24 chars, verifies finite bounds (`-90 <= lat <= 90`, `-180 <= lng <= 180`), and restricts `method` to integers `0–23`.
- **Safe error responses (`server.ts:264-271`, `2200-2216`):**
  - `sendError` returns Zod's validation message on `400` and only the generic `fallback` string on `500`.
  - Catch-all Express error middleware returns `413` JSON for `entity.too.large`, `400` JSON for malformed JSON (`entity.parse.failed` / `SyntaxError`), and `500` JSON for unexpected errors without stack traces.
- **Offline queue URL guard (`src/lib/offlineCache.ts:65-75`, `112`):** Only relative `/api/` paths without `..` or `//` may be queued or replayed.

---

## 7. Rate Limiting

Implemented via `createRateLimiter` (`server.ts:174-211`), using per-`user.uid` (when authenticated) or per-`req.ip` sliding buckets with a periodic stale-bucket cleanup timer and `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `Retry-After` headers:

| Limiter | Window | Limit | Applied To |
|---|---|---|---|
| `apiGeneralLimiter` | 60 seconds | 240 requests | All authenticated `/api/*` routes (`server.ts:279`) |
| `expensiveReadLimiter` | 60 seconds | 40 requests | `GET /api/bootstrap` (`server.ts:282`), `GET /api/ibadah/prayer-times` (`server.ts:1872`) |
| `destructiveActionLimiter` | 60 seconds | 10 requests | `POST /api/notebooks/starter` (`server.ts:948`), `POST /api/data/clear` (`server.ts:2178`), `POST /api/data/seed` (`server.ts:2188`) |

Exceeded limits return `429 Too Many Requests` with a safe JSON message.

> **Important limitation:** These rate-limit buckets are stored in memory inside each Node.js process. They do **not** share state across multiple Cloud Run instances or survive instance restarts.

---

## 8. Build & Test Results

All checks below were actually executed against the current codebase after the edits were applied:

- **Build (`compile_applet` / `vite build`):** Succeeded with exit code 0.
- **Type Check (`lint_applet` / `tsc --noEmit`):** Succeeded with exit code 0.
- **Dev server restart (`restart_dev_server`):** Restarted cleanly on port 3000.
- **Live HTTP verification against `http://localhost:3000`:**
  - `GET /api/health` → `200 OK`; `X-Powered-By` absent; `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Cross-Origin-Resource-Policy: same-site` all present.
  - Unauthenticated `GET /api/bootstrap`, `POST /api/tasks`, `POST /api/data/clear`, `GET /api/ibadah/prayer-times` → all returned `401`.
  - Invalid Bearer token (`Authorization: Bearer invalid.jwt.token`) on `GET /api/bootstrap` → returned `401`.
  - Disallowed CORS origin (`Origin: https://evil.example.com`) on `GET /api/bootstrap` and `OPTIONS /api/tasks` → both returned `403`.
  - Allowed same-host preflight (`Origin: http://localhost:3000`) on `OPTIONS /api/tasks` → returned `204`.
  - Malformed JSON body (`{bad-json`) on `POST /api/tasks` → returned `400 {"error":"Invalid request format."}` (no stack trace).
  - Oversized non-media JSON payload (300 KB) on `POST /api/tasks` → returned `413 {"error":"The uploaded data is too large. Please try a smaller image."}`.
  - `GET /` → `200`; `GET /manifest.webmanifest` → `200 application/manifest+json`.
- **Sanitizer verification (`npx tsx -e`):**
  - `sanitizeImageUrl` blocked `javascript:alert(1)`, `data:image/svg+xml;base64,...`, `data:text/html;base64,...`, `/src/assets/../../secret.jpg`, and `https://user:pass@evil.com/img.png`; allowed valid `https://`, `data:image/jpeg;base64,...`, and `/src/assets/images/...` paths.
  - `htmlToPlainText` preserved paragraph newlines in Node (`"صباح جميل\nSweet morning"`).
  - `sanitizeRichHtml` (Node non-DOM fallback) escaped tags to harmless plain text (`"alert(1)Hello"`); note that in browser contexts `DOMParser` strips `<script>` element contents completely.
- **Build artifact scan (`dist/`):**
  - Source maps (`*.map`): `0`.
  - Pattern scan for `SQL_PASSWORD`, `SQL_ADMIN_PASSWORD`, `SQL_HOST`, `SQL_USER`, `GEMINI_API_KEY`, `firebase-admin`, `PRIVATE KEY`: `CLEAN` (zero matches).
- **Dependency audit (`bun audit --json`):**
  - Reported **4 moderate advisories**, all inside transitive build/development tooling (`esbuild <=0.24.2`, `glob >=9.0.0 <13.0.7`, `minimatch` via `drizzle-kit`, `tsx`, `workbox-build`, and `filelist`). None are included in the browser runtime bundle or Express request path.
- **Not tested in this container:**
  - Production-only `NODE_ENV=production` headers (CSP and HSTS) were verified in `server.ts` source code but not hit via a live HTTPS production server in this dev container.
  - Authenticated cross-user IDOR tests with two live Firebase user tokens were not executed here (ownership scoping was verified statically across all routes in `server.ts`).
  - Rate-limit `429` threshold firing under load was not executed against a live authenticated account.
  - Physical iOS Safari, Android Chrome, and multi-instance Cloud Run behavior were not tested inside this container.

---

## 9. Remaining Risks, Limitations & Manual Actions Required

1. **Cloud Run Deployment Quota (External Blocker):**
   - Previous publish failed with `Max regions quota exceeded` (`run.googleapis.com/max_regions`) on GCP project `articulate-vial-ptn3v`. This is a project quota issue, not an application code error. Raise the quota or remove unused regions in Google Cloud Console before republishing.
2. **In-Memory Rate Limiting:**
   - Move rate limiting to a shared store (such as Redis/Memorystore or Cloud Armor) if you scale Cloud Run beyond a single container instance.
3. **Database Row-Level Security (RLS):**
   - PostgreSQL RLS is not enabled on the 30 tables. Isolation currently relies on every Drizzle query in `server.ts` filtering by the verified `user.id`. Enabling RLS would require a database migration and per-transaction session variable setup (not performed without explicit approval).
4. **No Git History in Workspace:**
   - There is no `.git` directory in this workspace snapshot, so Git history secret scanning could not be performed here. Run a secret scanner (such as `gitleaks`) on any external repository mirror before making it public.
5. **Firebase ID Token Revocation Check:**
   - `adminAuth.verifyIdToken(token)` verifies token signature and expiration but does not pass `checkRevoked: true` (to avoid breaking previews if IAM revocation permissions are not granted). Consider enabling `checkRevoked: true` on sensitive routes (`POST /api/data/clear`, `POST /api/data/seed`) after verifying Cloud Run IAM access.
6. **Client-Side Offline Cache Storage:**
   - For PWA offline reads, `src/lib/offlineCache.ts` stores the signed-in user's cached planner snapshot and queued mutations unencrypted in browser `localStorage` (scoped per `uid` and cleared on sign-out). Users should sign out on shared or public devices.
7. **Build/Dev Dependency Advisories:**
   - Keep `drizzle-kit`, `tsx`, and `vite-plugin-pwa` / `workbox-build` updated during scheduled maintenance to clear the 4 moderate transitive advisories reported by `bun audit`.
8. **Environment Variables for Production Hosting:**
   - Ensure `NODE_ENV=production`, `APP_URL`, `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` are configured strictly as server-side environment variables/secrets (never prefixed with `VITE_`). Set `ALLOWED_ORIGINS` only if a separate frontend domain calls the API cross-origin.
9. **Note on `sanitizeRichHtml` Node Fallback:**
   - The non-browser fallback in `src/lib/richText.ts` strips tags and HTML-escapes text so nothing can execute; browsers use the full `DOMParser` sanitizer that removes `<script>` contents completely.
10. **Note on Admin Functionality:**
    - No admin dashboard, role management UI, or admin endpoints exist in YOUMI yet. When adding one later, define roles strictly server-side (e.g., Firebase custom claims or a server-managed allowlist), protect every admin route on the server, never expose credentials/private user content, and log sensitive admin actions.
