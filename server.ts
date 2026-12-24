import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import {and, asc, desc, eq} from 'drizzle-orm';
import {z} from 'zod';
import {createServer as createViteServer} from 'vite';
import {db} from './src/db/index.ts';
import {
  adhkarFavorites,
  adhkarLogs,
  budgets,
  events,
  focusSessions,
  goals,
  groceryItems,
  habitLogs,
  habits,
  ibadahReflections,
  ibadahSettings,
  journalEntries,
  journalNotebooks,
  journalPages,
  meals,
  milestones,
  notes,
  personalDuas,
  prayerLogs,
  preferences,
  quranBookmarks,
  quranReadings,
  sleepLogs,
  tasks,
  transactions,
  visionItems,
  waterLogs,
  wellnessLogs,
  workouts,
} from './src/db/schema.ts';
import {
  clearUserPlannerData,
  ensureIbadahSettings,
  ensurePreferences,
  getOrCreateUser,
  seedStarterDataForUser,
  seedStarterNotebooksForUser,
} from './src/db/seed.ts';
import {requireAuth, type AuthRequest} from './src/middleware/auth.ts';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const IS_PROD = process.env.NODE_ENV === 'production';

// Explicit CORS origin allowlist (never wildcard '*' on authenticated APIs)
function buildAllowedOrigins(): Set<string> {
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

function isAllowedOrigin(origin: string | undefined, req: Request): boolean {
  if (!origin) return true; // Same-origin / non-browser request without Origin header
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

  // Allow exact same-host origin (handles Cloud Run / reverse-proxy domains)
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = (forwardedHost || req.headers.host || '').trim();
  if (host) {
    const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() || req.protocol;
    if (parsedOrigin === `${proto}://${host}` || parsedOrigin === `https://${host}`) {
      return true;
    }
  }

  // Allow localhost dev origins only outside production
  if (!IS_PROD && (hostname === 'localhost' || hostname === '127.0.0.1')) {
    return true;
  }
  return false;
}

// Security headers middleware
app.use((req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');

  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "script-src 'self' https://apis.google.com https://*.firebaseapp.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https://*.googleusercontent.com https://*.ggpht.com",
        "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://firebaseinstallations.googleapis.com",
        "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog",
        "form-action 'self'",
      ].join('; '),
    );
  }

  // CORS handling strictly for /api routes
  if (req.path.startsWith('/api')) {
    const origin = req.headers.origin;
    if (origin) {
      if (!isAllowedOrigin(origin, req)) {
        if (req.method === 'OPTIONS') {
          res.status(403).end();
          return;
        }
        res.status(403).json({error: 'Origin not allowed.'});
        return;
      }
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

// Scoped JSON body size limits: tight default, larger only for image-carrying routes
const defaultJsonParser = express.json({limit: '256kb'});
const mediaJsonParser = express.json({limit: '6mb'});
app.use((req: Request, res: Response, next) => {
  const isMediaRoute =
    req.path.startsWith('/api/journal') ||
    req.path.startsWith('/api/vision') ||
    req.path.startsWith('/api/notebooks') ||
    req.path.startsWith('/api/pages');
  return (isMediaRoute ? mediaJsonParser : defaultJsonParser)(req, res, next);
});

// Sliding-window rate limiter (in-memory per instance; back with Redis/Cloud Armor for multi-instance prod)
interface RateBucket {
  count: number;
  resetAt: number;
}
function createRateLimiter(windowMs: number, maxRequests: number, label: string) {
  const buckets = new Map<string, RateBucket>();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.max(windowMs, 60_000));
  timer.unref?.();

  return (req: AuthRequest, res: Response, next: express.NextFunction) => {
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

const apiGeneralLimiter = createRateLimiter(60_000, 240, 'api');
const expensiveReadLimiter = createRateLimiter(60_000, 40, 'read');
const destructiveActionLimiter = createRateLimiter(60_000, 10, 'data');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_OR_RGBA_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\))$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function isSafeImageSrc(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith('/src/assets/') || val.startsWith('/images/')) {
    return !val.includes('..') && !val.startsWith('//') && !/[<>"']/.test(val);
  }
  if (SAFE_DATA_IMAGE_RE.test(val)) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

const safeImageSrcSchema = (maxLen: number) =>
  z.string().max(maxLen).refine(isSafeImageSrc, 'Unsupported image URL or format. Use JPEG, PNG, WebP, or GIF.');

const safeColorSchema = (maxLen = 32) =>
  z.string().trim().max(maxLen).refine((v) => !v || HEX_OR_RGBA_RE.test(v), 'Invalid color format.');

function safeJsonArray<T = string>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function resolveUser(req: AuthRequest) {
  const decoded = req.user!;
  const email = decoded.email ?? `${decoded.uid}@youmi.app`;
  const displayName =
    (typeof decoded.name === 'string' && decoded.name.trim()) ||
    email.split('@')[0] ||
    'Friend';
  const photoUrl = typeof decoded.picture === 'string' && isSafeImageSrc(decoded.picture) ? decoded.picture : '';
  return getOrCreateUser(decoded.uid, email, displayName, photoUrl);
}

function sendError(res: Response, error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof z.ZodError) {
    res.status(400).json({error: error.issues[0]?.message ?? 'Please check your input.'});
    return;
  }
  console.error(fallback, error instanceof Error ? {name: error.name, message: error.message} : 'Unknown error');
  res.status(500).json({error: fallback});
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({status: 'ok'});
});

// All planner routes require verified Firebase ID token + general rate limiting
app.use('/api', requireAuth, apiGeneralLimiter);

// Bootstrap full planner snapshot for the signed-in user
app.get('/api/bootstrap', expensiveReadLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const firstName = user.displayName.split(' ')[0] || 'Friend';
    let prefs = await ensurePreferences(user.id, firstName);

    if (!prefs.hasSeeded) {
      await seedStarterDataForUser(user.id);
      const refreshed = await db
        .select()
        .from(preferences)
        .where(eq(preferences.userId, user.id));
      prefs = refreshed[0] ?? prefs;
    }

    const userIbadahSettings = await ensureIbadahSettings(user.id);

    const [
      userTasks,
      userEvents,
      userWater,
      userHabits,
      userHabitLogs,
      userJournal,
      userNotebooks,
      userJournalPages,
      userGoals,
      userMilestones,
      userVision,
      userWellness,
      userSleep,
      userWorkouts,
      userMeals,
      userGrocery,
      userTransactions,
      userBudgets,
      userNotes,
      userFocus,
      userPrayerLogs,
      userQuranReadings,
      userQuranBookmarks,
      userAdhkarLogs,
      userAdhkarFavorites,
      userPersonalDuas,
      userIbadahReflections,
    ] = await Promise.all([
      db.select().from(tasks).where(eq(tasks.userId, user.id)).orderBy(asc(tasks.date), asc(tasks.time), asc(tasks.id)),
      db.select().from(events).where(eq(events.userId, user.id)).orderBy(asc(events.date), asc(events.startTime), asc(events.id)),
      db.select().from(waterLogs).where(eq(waterLogs.userId, user.id)).orderBy(desc(waterLogs.date)),
      db.select().from(habits).where(eq(habits.userId, user.id)).orderBy(asc(habits.id)),
      db.select().from(habitLogs).where(eq(habitLogs.userId, user.id)).orderBy(desc(habitLogs.date)),
      db.select().from(journalEntries).where(eq(journalEntries.userId, user.id)).orderBy(desc(journalEntries.date), desc(journalEntries.id)),
      db.select().from(journalNotebooks).where(eq(journalNotebooks.userId, user.id)).orderBy(desc(journalNotebooks.updatedAt), asc(journalNotebooks.id)),
      db.select().from(journalPages).where(eq(journalPages.userId, user.id)).orderBy(asc(journalPages.notebookId), asc(journalPages.pageOrder), asc(journalPages.id)),
      db.select().from(goals).where(eq(goals.userId, user.id)).orderBy(asc(goals.id)),
      db.select().from(milestones).where(eq(milestones.userId, user.id)).orderBy(asc(milestones.id)),
      db.select().from(visionItems).where(eq(visionItems.userId, user.id)).orderBy(desc(visionItems.id)),
      db.select().from(wellnessLogs).where(eq(wellnessLogs.userId, user.id)).orderBy(desc(wellnessLogs.date)),
      db.select().from(sleepLogs).where(eq(sleepLogs.userId, user.id)).orderBy(desc(sleepLogs.date), desc(sleepLogs.id)),
      db.select().from(workouts).where(eq(workouts.userId, user.id)).orderBy(desc(workouts.date), desc(workouts.id)),
      db.select().from(meals).where(eq(meals.userId, user.id)).orderBy(desc(meals.date), asc(meals.id)),
      db.select().from(groceryItems).where(eq(groceryItems.userId, user.id)).orderBy(asc(groceryItems.checked), asc(groceryItems.id)),
      db.select().from(transactions).where(eq(transactions.userId, user.id)).orderBy(desc(transactions.date), desc(transactions.id)),
      db.select().from(budgets).where(eq(budgets.userId, user.id)).orderBy(asc(budgets.category)),
      db.select().from(notes).where(eq(notes.userId, user.id)).orderBy(desc(notes.pinned), desc(notes.updatedAt)),
      db.select().from(focusSessions).where(eq(focusSessions.userId, user.id)).orderBy(desc(focusSessions.completedAt)),
      db.select().from(prayerLogs).where(eq(prayerLogs.userId, user.id)).orderBy(desc(prayerLogs.date)),
      db.select().from(quranReadings).where(eq(quranReadings.userId, user.id)).orderBy(desc(quranReadings.date), desc(quranReadings.id)),
      db.select().from(quranBookmarks).where(eq(quranBookmarks.userId, user.id)).orderBy(desc(quranBookmarks.createdAt)),
      db.select().from(adhkarLogs).where(eq(adhkarLogs.userId, user.id)).orderBy(desc(adhkarLogs.date)),
      db.select().from(adhkarFavorites).where(eq(adhkarFavorites.userId, user.id)),
      db.select().from(personalDuas).where(eq(personalDuas.userId, user.id)).orderBy(desc(personalDuas.isFavorite), desc(personalDuas.updatedAt)),
      db.select().from(ibadahReflections).where(eq(ibadahReflections.userId, user.id)).orderBy(desc(ibadahReflections.date)),
    ]);

    const milestonesByGoal = new Map<number, typeof userMilestones>();
    for (const ms of userMilestones) {
      const list = milestonesByGoal.get(ms.goalId) ?? [];
      list.push(ms);
      milestonesByGoal.set(ms.goalId, list);
    }

    const pageCountByNotebook = new Map<number, number>();
    const latestPageUpdateByNotebook = new Map<number, Date>();
    for (const p of userJournalPages) {
      pageCountByNotebook.set(p.notebookId, (pageCountByNotebook.get(p.notebookId) ?? 0) + 1);
      const prevDate = latestPageUpdateByNotebook.get(p.notebookId);
      if (!prevDate || p.updatedAt > prevDate) {
        latestPageUpdateByNotebook.set(p.notebookId, p.updatedAt);
      }
    }

    res.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoUrl: user.photoUrl,
      },
      preferences: {
        id: prefs.id,
        userId: prefs.userId,
        greetingName: prefs.greetingName,
        themeMode: prefs.themeMode,
        timeOverride: prefs.timeOverride,
        waterGoalMl: prefs.waterGoalMl,
        glassSizeMl: prefs.glassSizeMl,
        atmosphereLabel: prefs.atmosphereLabel,
        languageMode: prefs.languageMode || 'mixed',
        hasSeeded: prefs.hasSeeded,
      },
      tasks: userTasks,
      events: userEvents,
      waterLogs: userWater,
      habits: userHabits.map((h) => ({...h, category: h.category || 'general'})),
      habitLogs: userHabitLogs.map((l) => ({id: l.id, habitId: l.habitId, date: l.date})),
      journalEntries: userJournal.map((j) => ({
        ...j,
        gratitude: safeJsonArray<string>(j.gratitude),
      })),
      journalNotebooks: userNotebooks.map((nb) => {
        const latestPage = latestPageUpdateByNotebook.get(nb.id);
        const lastUpdated = latestPage && latestPage > nb.updatedAt ? latestPage : nb.updatedAt;
        return {
          id: nb.id,
          title: nb.title,
          description: nb.description,
          coverStyle: nb.coverStyle,
          coverColor: nb.coverColor,
          ribbonColor: nb.ribbonColor,
          createdAt: nb.createdAt,
          updatedAt: lastUpdated,
          pageCount: pageCountByNotebook.get(nb.id) ?? 0,
        };
      }),
      journalPages: userJournalPages.map((p) => ({
        id: p.id,
        notebookId: p.notebookId,
        pageOrder: p.pageOrder,
        title: p.title,
        date: p.date,
        mood: p.mood,
        paperStyle: p.paperStyle,
        paperTint: p.paperTint,
        borderStyle: p.borderStyle,
        templateId: p.templateId,
        elements: safeJsonArray<Record<string, unknown>>(p.elementsJson),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      goals: userGoals.map((g) => ({
        ...g,
        milestones: milestonesByGoal.get(g.id) ?? [],
      })),
      visionItems: userVision,
      wellnessLogs: userWellness.map((w) => ({
        id: w.id,
        date: w.date,
        energy: w.energy,
        stress: w.stress,
        calm: w.calm,
        selfCare: safeJsonArray<string>(w.selfCareJson),
        reflection: w.reflection,
      })),
      sleepLogs: userSleep,
      workouts: userWorkouts,
      meals: userMeals,
      groceryItems: userGrocery,
      transactions: userTransactions,
      budgets: userBudgets,
      notes: userNotes.map((n) => ({
        id: n.id,
        title: n.title,
        folder: n.folder,
        kind: n.kind,
        content: n.content,
        checklist: safeJsonArray<{id: string; text: string; done: boolean}>(n.checklistJson),
        pinned: n.pinned,
        updatedAt: n.updatedAt,
      })),
      focusSessions: userFocus,
      ibadahSettings: {
        id: userIbadahSettings.id,
        userId: userIbadahSettings.userId,
        city: userIbadahSettings.city,
        country: userIbadahSettings.country,
        latitude: userIbadahSettings.latitude,
        longitude: userIbadahSettings.longitude,
        calculationMethod: userIbadahSettings.calculationMethod,
        dailyQuranGoalPages: userIbadahSettings.dailyQuranGoalPages,
        dailyQuranGoalMinutes: userIbadahSettings.dailyQuranGoalMinutes,
        reminderEnabled: userIbadahSettings.reminderEnabled,
        reminderMinutesBefore: userIbadahSettings.reminderMinutesBefore,
      },
      prayerLogs: userPrayerLogs.map((p) => ({
        id: p.id,
        date: p.date,
        prayerKey: p.prayerKey,
        completed: p.completed,
        onTime: p.onTime,
      })),
      quranReadings: userQuranReadings,
      quranBookmarks: userQuranBookmarks,
      adhkarLogs: userAdhkarLogs.map((a) => ({
        id: a.id,
        date: a.date,
        dhikrId: a.dhikrId,
        category: a.category,
        count: a.count,
        completed: a.completed,
      })),
      adhkarFavorites: userAdhkarFavorites.map((f) => f.dhikrId),
      personalDuas: userPersonalDuas,
      ibadahReflections: userIbadahReflections.map((r) => ({
        id: r.id,
        date: r.date,
        content: r.content,
        updatedAt: r.updatedAt,
      })),
    });
  } catch (error) {
    sendError(res, error, 'Could not load your planner.');
  }
});

// Preferences
app.patch('/api/preferences', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const schema = z.object({
      greetingName: z.string().trim().min(1).max(40).optional(),
      themeMode: z.enum(['morning', 'night', 'auto']).optional(),
      timeOverride: z.enum(['auto', 'dawn', 'morning', 'afternoon', 'sunset', 'night']).optional(),
      waterGoalMl: z.number().int().min(500).max(6000).optional(),
      glassSizeMl: z.number().int().min(100).max(1000).optional(),
      atmosphereLabel: z.string().trim().max(80).optional(),
      languageMode: z.enum(['ar', 'en', 'mixed']).optional(),
    });
    const data = schema.parse(req.body);
    await ensurePreferences(user.id, user.displayName.split(' ')[0] || 'Friend');
    const [updated] = await db
      .update(preferences)
      .set({...data, updatedAt: new Date()})
      .where(eq(preferences.userId, user.id))
      .returning();
    res.json({preferences: updated});
  } catch (error) {
    sendError(res, error, 'Could not update preferences.');
  }
});

// Tasks
app.post('/api/tasks', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1, 'Task title is required.').max(160),
      date: z.string().regex(DATE_RE, 'Use a valid date.'),
      time: z.string().max(10).default(''),
      durationMinutes: z.number().int().min(5).max(480).default(30),
      priority: z.enum(['low', 'medium', 'high']).default('medium'),
      category: z.string().trim().min(1).max(40).default('Personal'),
      notes: z.string().max(600).default(''),
    }).parse(req.body);
    const [row] = await db.insert(tasks).values({userId: user.id, ...data}).returning();
    res.status(201).json({task: row});
  } catch (error) {
    sendError(res, error, 'Could not create task.');
  }
});

app.patch('/api/tasks/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid task ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(160).optional(),
      date: z.string().regex(DATE_RE).optional(),
      time: z.string().max(10).optional(),
      durationMinutes: z.number().int().min(5).max(480).optional(),
      priority: z.enum(['low', 'medium', 'high']).optional(),
      category: z.string().trim().min(1).max(40).optional(),
      notes: z.string().max(600).optional(),
      completed: z.boolean().optional(),
    }).parse(req.body);
    const [row] = await db.update(tasks).set(data).where(and(eq(tasks.id, id), eq(tasks.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Task not found.'}); return; }
    res.json({task: row});
  } catch (error) {
    sendError(res, error, 'Could not update task.');
  }
});

app.delete('/api/tasks/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid task ID.'}); return; }
    await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete task.');
  }
});

// Events
app.post('/api/events', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1, 'Event title is required.').max(160),
      date: z.string().regex(DATE_RE),
      startTime: z.string().min(4).max(10).default('09:00'),
      durationMinutes: z.number().int().min(10).max(720).default(60),
      category: z.string().trim().min(1).max(40).default('Personal'),
      description: z.string().max(800).default(''),
    }).parse(req.body);
    const [row] = await db.insert(events).values({userId: user.id, ...data}).returning();
    res.status(201).json({event: row});
  } catch (error) {
    sendError(res, error, 'Could not create event.');
  }
});

app.patch('/api/events/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid event ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(160).optional(),
      date: z.string().regex(DATE_RE).optional(),
      startTime: z.string().min(4).max(10).optional(),
      durationMinutes: z.number().int().min(10).max(720).optional(),
      category: z.string().trim().min(1).max(40).optional(),
      description: z.string().max(800).optional(),
    }).parse(req.body);
    const [row] = await db.update(events).set(data).where(and(eq(events.id, id), eq(events.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Event not found.'}); return; }
    res.json({event: row});
  } catch (error) {
    sendError(res, error, 'Could not update event.');
  }
});

app.delete('/api/events/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid event ID.'}); return; }
    await db.delete(events).where(and(eq(events.id, id), eq(events.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete event.');
  }
});

// Water Tracker
app.put('/api/water/:date', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const date = String(req.params.date);
    if (!DATE_RE.test(date)) { res.status(400).json({error: 'Invalid date.'}); return; }
    const data = z.object({
      amountMl: z.number().int().min(0).max(10000),
      glasses: z.number().int().min(0).max(40),
    }).parse(req.body);
    const [row] = await db
      .insert(waterLogs)
      .values({userId: user.id, date, amountMl: data.amountMl, glasses: data.glasses})
      .onConflictDoUpdate({
        target: [waterLogs.userId, waterLogs.date],
        set: {amountMl: data.amountMl, glasses: data.glasses, updatedAt: new Date()},
      })
      .returning();
    res.json({waterLog: row});
  } catch (error) {
    sendError(res, error, 'Could not update hydration.');
  }
});

// Habits
app.post('/api/habits', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      name: z.string().trim().min(1, 'Habit name is required.').max(100),
      flowerType: z.enum(['cherry', 'lavender', 'chamomile', 'lotus', 'sunflower', 'rose', 'tulip', 'daisy']).default('cherry'),
      color: safeColorSchema(20).default('#A995D1'),
      frequency: z.enum(['daily', 'weekdays', 'weekends', 'weekly']).default('daily'),
      reminderTime: z.string().max(10).default(''),
      description: z.string().max(400).default(''),
      category: z.enum(['general', 'ibadah']).default('general'),
    }).parse(req.body);
    const [row] = await db.insert(habits).values({userId: user.id, ...data}).returning();
    res.status(201).json({habit: row});
  } catch (error) {
    sendError(res, error, 'Could not create habit.');
  }
});

app.patch('/api/habits/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid habit ID.'}); return; }
    const data = z.object({
      name: z.string().trim().min(1).max(100).optional(),
      flowerType: z.enum(['cherry', 'lavender', 'chamomile', 'lotus', 'sunflower', 'rose', 'tulip', 'daisy']).optional(),
      color: safeColorSchema(20).optional(),
      frequency: z.enum(['daily', 'weekdays', 'weekends', 'weekly']).optional(),
      reminderTime: z.string().max(10).optional(),
      description: z.string().max(400).optional(),
      category: z.enum(['general', 'ibadah']).optional(),
    }).parse(req.body);
    const [row] = await db.update(habits).set(data).where(and(eq(habits.id, id), eq(habits.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Habit not found.'}); return; }
    res.json({habit: row});
  } catch (error) {
    sendError(res, error, 'Could not update habit.');
  }
});

app.delete('/api/habits/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid habit ID.'}); return; }
    await db.delete(habits).where(and(eq(habits.id, id), eq(habits.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete habit.');
  }
});

app.post('/api/habits/:id/toggle', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const habitId = parseId(String(req.params.id));
    if (!habitId) { res.status(400).json({error: 'Invalid habit ID.'}); return; }
    const {date} = z.object({date: z.string().regex(DATE_RE)}).parse(req.body);

    const owned = await db
      .select({id: habits.id})
      .from(habits)
      .where(and(eq(habits.id, habitId), eq(habits.userId, user.id)));
    if (owned.length === 0) { res.status(404).json({error: 'Habit not found.'}); return; }

    const existing = await db
      .select()
      .from(habitLogs)
      .where(and(eq(habitLogs.habitId, habitId), eq(habitLogs.date, date), eq(habitLogs.userId, user.id)));

    if (existing.length > 0) {
      await db.delete(habitLogs).where(and(eq(habitLogs.id, existing[0].id), eq(habitLogs.userId, user.id)));
      res.json({completed: false, habitId, date});
      return;
    }

    const [created] = await db
      .insert(habitLogs)
      .values({userId: user.id, habitId, date})
      .returning();
    res.json({completed: true, log: {id: created.id, habitId: created.habitId, date: created.date}});
  } catch (error) {
    sendError(res, error, 'Could not update habit bloom.');
  }
});

// Journal
app.post('/api/journal', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      title: z.string().trim().max(160).default(''),
      mood: z.enum(['radiant', 'joyful', 'calm', 'reflective', 'tired', 'tender']).default('calm'),
      prompt: z.string().max(400).default(''),
      content: z.string().max(6000).default(''),
      gratitude: z.array(z.string().max(240)).max(6).default([]),
      photoUrl: safeImageSrcSchema(1500000).default(''),
    }).parse(req.body);
    const [row] = await db
      .insert(journalEntries)
      .values({
        userId: user.id,
        date: data.date,
        title: data.title,
        mood: data.mood,
        prompt: data.prompt,
        content: data.content,
        gratitude: JSON.stringify(data.gratitude),
        photoUrl: data.photoUrl,
      })
      .returning();
    res.status(201).json({entry: {...row, gratitude: data.gratitude}});
  } catch (error) {
    sendError(res, error, 'Could not save journal entry.');
  }
});

app.patch('/api/journal/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid journal entry ID.'}); return; }
    const data = z.object({
      date: z.string().regex(DATE_RE).optional(),
      title: z.string().trim().max(160).optional(),
      mood: z.enum(['radiant', 'joyful', 'calm', 'reflective', 'tired', 'tender']).optional(),
      prompt: z.string().max(400).optional(),
      content: z.string().max(6000).optional(),
      gratitude: z.array(z.string().max(240)).max(6).optional(),
      photoUrl: safeImageSrcSchema(1500000).optional(),
    }).parse(req.body);
    const patch: Record<string, unknown> = {...data};
    if (data.gratitude !== undefined) {
      patch.gratitude = JSON.stringify(data.gratitude);
    }
    const [row] = await db
      .update(journalEntries)
      .set(patch)
      .where(and(eq(journalEntries.id, id), eq(journalEntries.userId, user.id)))
      .returning();
    if (!row) { res.status(404).json({error: 'Journal entry not found.'}); return; }
    res.json({entry: {...row, gratitude: safeJsonArray<string>(row.gratitude)}});
  } catch (error) {
    sendError(res, error, 'Could not update journal entry.');
  }
});

app.delete('/api/journal/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid journal entry ID.'}); return; }
    await db.delete(journalEntries).where(and(eq(journalEntries.id, id), eq(journalEntries.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete journal entry.');
  }
});

// Scrapbook Notebooks & Pages
const coverStyleEnum = z.enum(['daily', 'memories', 'study', 'travel', 'ideas', 'gratitude']);
const paperStyleEnum = z.enum(['blank', 'lined', 'dotted', 'grid']);
const paperTintEnum = z.enum(['cream', 'ivory', 'lavender', 'blush', 'sage', 'peach', 'night']);
const borderStyleEnum = z.enum(['none', 'dashed', 'botanical', 'stitch', 'double']);

const ALLOWED_RICH_TAGS = new Set(['div', 'p', 'br', 'span', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li']);
const ALLOWED_RICH_STYLES = new Set([
  'font-size',
  'color',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-decoration-line',
  'text-align',
  'direction',
  'unicode-bidi',
]);

function isSafeServerStyleValue(prop: string, rawVal: string): boolean {
  const val = rawVal.trim();
  if (!val || /url\(|expression\(|javascript:|@import|["'<>\\;]/i.test(val)) return false;
  if (prop === 'font-size') {
    const pxMatch = val.match(/^(\d{1,3})(?:\.\d{1,2})?px$/i);
    if (pxMatch) {
      const px = Number(pxMatch[1]);
      return px >= 8 && px <= 72;
    }
    return /^\d{1,3}(\.\d{1,2})?(em|rem|%)$/.test(val);
  }
  if (prop === 'color') return HEX_OR_RGBA_RE.test(val);
  if (prop === 'font-weight') return /^(normal|bold|bolder|lighter|[1-9]00)$/.test(val);
  if (prop === 'font-style') return /^(normal|italic|oblique)$/.test(val);
  if (prop === 'text-decoration' || prop === 'text-decoration-line') {
    return /^(none|underline|line-through|underline line-through)$/.test(val);
  }
  if (prop === 'text-align') return /^(left|right|center|justify|start|end)$/.test(val);
  if (prop === 'direction') return /^(ltr|rtl)$/.test(val);
  if (prop === 'unicode-bidi') return /^(normal|embed|isolate|plaintext|bidi-override)$/.test(val);
  return false;
}

function sanitizeServerRichHtml(raw: string): string {
  const withoutDangerousBlocks = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*\/?>/gi, '');

  return withoutDangerousBlocks.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (match, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_RICH_TAGS.has(tag)) return '';
    if (match.startsWith('</')) return `</${tag}>`;
    if (tag === 'br') return '<br>';

    const safeAttrs: string[] = [];
    const dirMatch = rawAttrs.match(/\bdir\s*=\s*(?:"(auto|rtl|ltr)"|'(auto|rtl|ltr)'|(auto|rtl|ltr))/i);
    if (dirMatch) {
      const dirVal = (dirMatch[1] || dirMatch[2] || dirMatch[3] || '').toLowerCase();
      if (dirVal === 'auto' || dirVal === 'rtl' || dirVal === 'ltr') {
        safeAttrs.push(`dir="${dirVal}"`);
      }
    }

    const styleMatch = rawAttrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (styleMatch) {
      const styleRaw = styleMatch[1] ?? styleMatch[2] ?? '';
      const safeDecls: string[] = [];
      for (const decl of styleRaw.split(';')) {
        const idx = decl.indexOf(':');
        if (idx === -1) continue;
        const prop = decl.slice(0, idx).trim().toLowerCase();
        const val = decl.slice(idx + 1).trim();
        if (!ALLOWED_RICH_STYLES.has(prop) || !isSafeServerStyleValue(prop, val)) continue;
        safeDecls.push(`${prop}: ${val}`);
      }
      if (safeDecls.length > 0) {
        safeAttrs.push(`style="${safeDecls.join('; ')}"`);
      }
    }

    return safeAttrs.length > 0 ? `<${tag} ${safeAttrs.join(' ')}>` : `<${tag}>`;
  });
}

const scrapbookElementSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(['text', 'heading', 'photo', 'sticker', 'washi', 'sticky', 'scrap', 'label']),
  x: z.number().min(-20).max(120),
  y: z.number().min(-20).max(120),
  width: z.number().min(4).max(140),
  height: z.number().min(2).max(140).optional(),
  rotation: z.number().min(-360).max(360),
  zIndex: z.number().int().min(0).max(500),
  opacity: z.number().min(0.1).max(1).optional(),
  content: z.string().max(5000).optional(),
  contentHtml: z.string().max(40000).transform(sanitizeServerRichHtml).optional(),
  fontFamily: z.string().max(40).optional(),
  fontSize: z.number().min(8).max(72).optional(),
  fontWeight: z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700)]).optional(),
  lineHeight: z.number().min(0.8).max(3).optional(),
  letterSpacing: z.number().min(-4).max(12).optional(),
  textDir: z.enum(['auto', 'rtl', 'ltr']).optional(),
  color: safeColorSchema(32).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
  isBulletList: z.boolean().optional(),
  bgColor: safeColorSchema(32).optional(),
  src: safeImageSrcSchema(2600000).optional(),
  caption: z.string().max(240).optional(),
  frameStyle: z.enum(['none', 'white', 'polaroid', 'rounded', 'scallop', 'tape']).optional(),
  cropX: z.number().min(0).max(100).optional(),
  cropY: z.number().min(0).max(100).optional(),
  cropZoom: z.number().min(1).max(2.6).optional(),
  stickerId: z.string().max(60).optional(),
  patternId: z.string().max(60).optional(),
  labelText: z.string().max(80).optional(),
  tintColor: safeColorSchema(32).optional(),
});

app.post('/api/notebooks/starter', destructiveActionLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    await seedStarterNotebooksForUser(user.id);
    res.status(201).json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not create starter notebooks.');
  }
});

app.post('/api/notebooks', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1, 'Notebook title is required.').max(80),
      description: z.string().trim().max(240).default(''),
      coverStyle: coverStyleEnum.default('daily'),
      coverColor: safeColorSchema(24).default('#EAE3F6'),
      ribbonColor: safeColorSchema(24).default('#F1C5D0'),
      initialPage: z
        .object({
          title: z.string().trim().max(120).default('First page'),
          date: z.string().regex(DATE_RE),
          mood: z.string().max(40).default('calm'),
          paperStyle: paperStyleEnum.default('lined'),
          paperTint: paperTintEnum.default('cream'),
          borderStyle: borderStyleEnum.default('botanical'),
          templateId: z.string().max(40).default('daily'),
          elements: z.array(scrapbookElementSchema).max(120).default([]),
        })
        .optional(),
    }).parse(req.body);

    const result = await db.transaction(async (tx) => {
      const [nb] = await tx
        .insert(journalNotebooks)
        .values({
          userId: user.id,
          title: data.title,
          description: data.description,
          coverStyle: data.coverStyle,
          coverColor: data.coverColor,
          ribbonColor: data.ribbonColor,
        })
        .returning();

      let createdPage = null;
      if (data.initialPage) {
        const [pg] = await tx
          .insert(journalPages)
          .values({
            userId: user.id,
            notebookId: nb.id,
            pageOrder: 0,
            title: data.initialPage.title || 'First page',
            date: data.initialPage.date,
            mood: data.initialPage.mood,
            paperStyle: data.initialPage.paperStyle,
            paperTint: data.initialPage.paperTint,
            borderStyle: data.initialPage.borderStyle,
            templateId: data.initialPage.templateId,
            elementsJson: JSON.stringify(data.initialPage.elements),
          })
          .returning();
        createdPage = {
          id: pg.id,
          notebookId: pg.notebookId,
          pageOrder: pg.pageOrder,
          title: pg.title,
          date: pg.date,
          mood: pg.mood,
          paperStyle: pg.paperStyle,
          paperTint: pg.paperTint,
          borderStyle: pg.borderStyle,
          templateId: pg.templateId,
          elements: data.initialPage.elements,
          createdAt: pg.createdAt,
          updatedAt: pg.updatedAt,
        };
      }

      return {
        notebook: {
          id: nb.id,
          title: nb.title,
          description: nb.description,
          coverStyle: nb.coverStyle,
          coverColor: nb.coverColor,
          ribbonColor: nb.ribbonColor,
          createdAt: nb.createdAt,
          updatedAt: nb.updatedAt,
          pageCount: createdPage ? 1 : 0,
        },
        page: createdPage,
      };
    });

    res.status(201).json(result);
  } catch (error) {
    sendError(res, error, 'Could not create notebook.');
  }
});

app.patch('/api/notebooks/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid notebook ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(80).optional(),
      description: z.string().trim().max(240).optional(),
      coverStyle: coverStyleEnum.optional(),
      coverColor: safeColorSchema(24).optional(),
      ribbonColor: safeColorSchema(24).optional(),
    }).parse(req.body);
    const [nb] = await db
      .update(journalNotebooks)
      .set({...data, updatedAt: new Date()})
      .where(and(eq(journalNotebooks.id, id), eq(journalNotebooks.userId, user.id)))
      .returning();
    if (!nb) { res.status(404).json({error: 'Notebook not found.'}); return; }
    res.json({notebook: nb});
  } catch (error) {
    sendError(res, error, 'Could not update notebook.');
  }
});

app.delete('/api/notebooks/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid notebook ID.'}); return; }
    await db
      .delete(journalNotebooks)
      .where(and(eq(journalNotebooks.id, id), eq(journalNotebooks.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete notebook.');
  }
});

app.post('/api/notebooks/:id/pages', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const notebookId = parseId(String(req.params.id));
    if (!notebookId) { res.status(400).json({error: 'Invalid notebook ID.'}); return; }
    const owned = await db
      .select({id: journalNotebooks.id})
      .from(journalNotebooks)
      .where(and(eq(journalNotebooks.id, notebookId), eq(journalNotebooks.userId, user.id)));
    if (owned.length === 0) { res.status(404).json({error: 'Notebook not found.'}); return; }

    const data = z.object({
      title: z.string().trim().max(120).default('New page'),
      date: z.string().regex(DATE_RE),
      mood: z.string().max(40).default('calm'),
      paperStyle: paperStyleEnum.default('lined'),
      paperTint: paperTintEnum.default('cream'),
      borderStyle: borderStyleEnum.default('none'),
      templateId: z.string().max(40).default('blank'),
      elements: z.array(scrapbookElementSchema).max(120).default([]),
      pageOrder: z.number().int().min(0).max(5000).optional(),
    }).parse(req.body);

    const existing = await db
      .select({pageOrder: journalPages.pageOrder})
      .from(journalPages)
      .where(and(eq(journalPages.notebookId, notebookId), eq(journalPages.userId, user.id)));
    const maxOrder = existing.reduce((m, r) => Math.max(m, r.pageOrder), -1);
    const order = data.pageOrder ?? maxOrder + 1;

    const [pg] = await db
      .insert(journalPages)
      .values({
        userId: user.id,
        notebookId,
        pageOrder: order,
        title: data.title || 'New page',
        date: data.date,
        mood: data.mood,
        paperStyle: data.paperStyle,
        paperTint: data.paperTint,
        borderStyle: data.borderStyle,
        templateId: data.templateId,
        elementsJson: JSON.stringify(data.elements),
      })
      .returning();

    await db
      .update(journalNotebooks)
      .set({updatedAt: new Date()})
      .where(and(eq(journalNotebooks.id, notebookId), eq(journalNotebooks.userId, user.id)));

    res.status(201).json({
      page: {
        id: pg.id,
        notebookId: pg.notebookId,
        pageOrder: pg.pageOrder,
        title: pg.title,
        date: pg.date,
        mood: pg.mood,
        paperStyle: pg.paperStyle,
        paperTint: pg.paperTint,
        borderStyle: pg.borderStyle,
        templateId: pg.templateId,
        elements: data.elements,
        createdAt: pg.createdAt,
        updatedAt: pg.updatedAt,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not add page.');
  }
});

app.post('/api/pages/reorder', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      notebookId: z.number().int().positive(),
      orderedPageIds: z.array(z.number().int().positive()).min(1).max(500),
    }).parse(req.body);

    const owned = await db
      .select({id: journalNotebooks.id})
      .from(journalNotebooks)
      .where(and(eq(journalNotebooks.id, data.notebookId), eq(journalNotebooks.userId, user.id)));
    if (owned.length === 0) { res.status(404).json({error: 'Notebook not found.'}); return; }

    await db.transaction(async (tx) => {
      for (let i = 0; i < data.orderedPageIds.length; i++) {
        await tx
          .update(journalPages)
          .set({pageOrder: i, updatedAt: new Date()})
          .where(
            and(
              eq(journalPages.id, data.orderedPageIds[i]),
              eq(journalPages.notebookId, data.notebookId),
              eq(journalPages.userId, user.id),
            ),
          );
      }
      await tx
        .update(journalNotebooks)
        .set({updatedAt: new Date()})
        .where(and(eq(journalNotebooks.id, data.notebookId), eq(journalNotebooks.userId, user.id)));
    });

    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not reorder pages.');
  }
});

app.patch('/api/pages/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid page ID.'}); return; }
    const data = z.object({
      title: z.string().trim().max(120).optional(),
      date: z.string().regex(DATE_RE).optional(),
      mood: z.string().max(40).optional(),
      paperStyle: paperStyleEnum.optional(),
      paperTint: paperTintEnum.optional(),
      borderStyle: borderStyleEnum.optional(),
      templateId: z.string().max(40).optional(),
      pageOrder: z.number().int().min(0).max(5000).optional(),
      elements: z.array(scrapbookElementSchema).max(120).optional(),
    }).parse(req.body);

    const patch: Record<string, unknown> = {updatedAt: new Date()};
    if (data.title !== undefined) patch.title = data.title || 'Untitled page';
    if (data.date !== undefined) patch.date = data.date;
    if (data.mood !== undefined) patch.mood = data.mood;
    if (data.paperStyle !== undefined) patch.paperStyle = data.paperStyle;
    if (data.paperTint !== undefined) patch.paperTint = data.paperTint;
    if (data.borderStyle !== undefined) patch.borderStyle = data.borderStyle;
    if (data.templateId !== undefined) patch.templateId = data.templateId;
    if (data.pageOrder !== undefined) patch.pageOrder = data.pageOrder;
    if (data.elements !== undefined) patch.elementsJson = JSON.stringify(data.elements);

    const [pg] = await db
      .update(journalPages)
      .set(patch)
      .where(and(eq(journalPages.id, id), eq(journalPages.userId, user.id)))
      .returning();
    if (!pg) { res.status(404).json({error: 'Page not found.'}); return; }

    await db
      .update(journalNotebooks)
      .set({updatedAt: new Date()})
      .where(and(eq(journalNotebooks.id, pg.notebookId), eq(journalNotebooks.userId, user.id)));

    res.json({
      page: {
        id: pg.id,
        notebookId: pg.notebookId,
        pageOrder: pg.pageOrder,
        title: pg.title,
        date: pg.date,
        mood: pg.mood,
        paperStyle: pg.paperStyle,
        paperTint: pg.paperTint,
        borderStyle: pg.borderStyle,
        templateId: pg.templateId,
        elements: safeJsonArray<Record<string, unknown>>(pg.elementsJson),
        createdAt: pg.createdAt,
        updatedAt: pg.updatedAt,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not save page.');
  }
});

app.post('/api/pages/:id/duplicate', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid page ID.'}); return; }
    const [src] = await db
      .select()
      .from(journalPages)
      .where(and(eq(journalPages.id, id), eq(journalPages.userId, user.id)));
    if (!src) { res.status(404).json({error: 'Page not found.'}); return; }

    const siblings = await db
      .select({id: journalPages.id, pageOrder: journalPages.pageOrder})
      .from(journalPages)
      .where(and(eq(journalPages.notebookId, src.notebookId), eq(journalPages.userId, user.id)))
      .orderBy(asc(journalPages.pageOrder), asc(journalPages.id));

    const srcIdx = siblings.findIndex((s) => s.id === src.id);
    const insertOrder = srcIdx >= 0 ? srcIdx + 1 : siblings.length;

    const duplicated = await db.transaction(async (tx) => {
      for (let i = insertOrder; i < siblings.length; i++) {
        await tx
          .update(journalPages)
          .set({pageOrder: i + 1})
          .where(and(eq(journalPages.id, siblings[i].id), eq(journalPages.userId, user.id)));
      }
      const [copy] = await tx
        .insert(journalPages)
        .values({
          userId: user.id,
          notebookId: src.notebookId,
          pageOrder: insertOrder,
          title: `${src.title} (copy)`.slice(0, 120),
          date: src.date,
          mood: src.mood,
          paperStyle: src.paperStyle,
          paperTint: src.paperTint,
          borderStyle: src.borderStyle,
          templateId: src.templateId,
          elementsJson: src.elementsJson,
        })
        .returning();
      await tx
        .update(journalNotebooks)
        .set({updatedAt: new Date()})
        .where(and(eq(journalNotebooks.id, src.notebookId), eq(journalNotebooks.userId, user.id)));
      return copy;
    });

    res.status(201).json({
      page: {
        id: duplicated.id,
        notebookId: duplicated.notebookId,
        pageOrder: duplicated.pageOrder,
        title: duplicated.title,
        date: duplicated.date,
        mood: duplicated.mood,
        paperStyle: duplicated.paperStyle,
        paperTint: duplicated.paperTint,
        borderStyle: duplicated.borderStyle,
        templateId: duplicated.templateId,
        elements: safeJsonArray<Record<string, unknown>>(duplicated.elementsJson),
        createdAt: duplicated.createdAt,
        updatedAt: duplicated.updatedAt,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not duplicate page.');
  }
});

app.delete('/api/pages/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid page ID.'}); return; }
    const [deleted] = await db
      .delete(journalPages)
      .where(and(eq(journalPages.id, id), eq(journalPages.userId, user.id)))
      .returning();
    if (deleted) {
      await db
        .update(journalNotebooks)
        .set({updatedAt: new Date()})
        .where(and(eq(journalNotebooks.id, deleted.notebookId), eq(journalNotebooks.userId, user.id)));
    }
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete page.');
  }
});

// Goals & Milestones
app.post('/api/goals', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1, 'Goal title is required.').max(140),
      category: z.string().trim().min(1).max(40).default('Growth'),
      targetDate: z.string().max(20).default(''),
      description: z.string().max(600).default(''),
      color: safeColorSchema(20).default('#A995D1'),
    }).parse(req.body);
    const [row] = await db.insert(goals).values({userId: user.id, ...data}).returning();
    res.status(201).json({goal: {...row, milestones: []}});
  } catch (error) {
    sendError(res, error, 'Could not create goal.');
  }
});

app.patch('/api/goals/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid goal ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(140).optional(),
      category: z.string().trim().min(1).max(40).optional(),
      targetDate: z.string().max(20).optional(),
      description: z.string().max(600).optional(),
      color: safeColorSchema(20).optional(),
    }).parse(req.body);
    const [row] = await db.update(goals).set(data).where(and(eq(goals.id, id), eq(goals.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Goal not found.'}); return; }
    res.json({goal: row});
  } catch (error) {
    sendError(res, error, 'Could not update goal.');
  }
});

app.delete('/api/goals/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid goal ID.'}); return; }
    await db.delete(goals).where(and(eq(goals.id, id), eq(goals.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete goal.');
  }
});

app.post('/api/goals/:id/milestones', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const goalId = parseId(String(req.params.id));
    if (!goalId) { res.status(400).json({error: 'Invalid goal ID.'}); return; }
    const owned = await db.select({id: goals.id}).from(goals).where(and(eq(goals.id, goalId), eq(goals.userId, user.id)));
    if (owned.length === 0) { res.status(404).json({error: 'Goal not found.'}); return; }
    const data = z.object({title: z.string().trim().min(1).max(180)}).parse(req.body);
    const [row] = await db.insert(milestones).values({userId: user.id, goalId, title: data.title, completed: false}).returning();
    res.status(201).json({milestone: row});
  } catch (error) {
    sendError(res, error, 'Could not add milestone.');
  }
});

app.patch('/api/milestones/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid milestone ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(180).optional(),
      completed: z.boolean().optional(),
    }).parse(req.body);
    const [row] = await db.update(milestones).set(data).where(and(eq(milestones.id, id), eq(milestones.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Milestone not found.'}); return; }
    res.json({milestone: row});
  } catch (error) {
    sendError(res, error, 'Could not update milestone.');
  }
});

app.delete('/api/milestones/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid milestone ID.'}); return; }
    await db.delete(milestones).where(and(eq(milestones.id, id), eq(milestones.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete milestone.');
  }
});

// Vision Board
app.post('/api/vision', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1).max(100),
      caption: z.string().max(300).default(''),
      category: z.string().trim().max(40).default('Lifestyle'),
      imageUrl: safeImageSrcSchema(1500000).default(''),
      surfaceTone: z.enum(['lavender', 'blush', 'sage', 'cream']).default('lavender'),
    }).parse(req.body);
    const [row] = await db.insert(visionItems).values({userId: user.id, ...data}).returning();
    res.status(201).json({item: row});
  } catch (error) {
    sendError(res, error, 'Could not add vision card.');
  }
});

app.delete('/api/vision/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid item ID.'}); return; }
    await db.delete(visionItems).where(and(eq(visionItems.id, id), eq(visionItems.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not remove vision card.');
  }
});

// Wellness
app.put('/api/wellness/:date', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const date = String(req.params.date);
    if (!DATE_RE.test(date)) { res.status(400).json({error: 'Invalid date.'}); return; }
    const data = z.object({
      energy: z.number().int().min(1).max(5),
      stress: z.number().int().min(1).max(5),
      calm: z.number().int().min(1).max(5),
      selfCare: z.array(z.string().max(80)).max(20).default([]),
      reflection: z.string().max(1000).default(''),
    }).parse(req.body);
    const [row] = await db
      .insert(wellnessLogs)
      .values({
        userId: user.id,
        date,
        energy: data.energy,
        stress: data.stress,
        calm: data.calm,
        selfCareJson: JSON.stringify(data.selfCare),
        reflection: data.reflection,
      })
      .onConflictDoUpdate({
        target: [wellnessLogs.userId, wellnessLogs.date],
        set: {
          energy: data.energy,
          stress: data.stress,
          calm: data.calm,
          selfCareJson: JSON.stringify(data.selfCare),
          reflection: data.reflection,
          updatedAt: new Date(),
        },
      })
      .returning();
    res.json({
      wellnessLog: {
        id: row.id,
        date: row.date,
        energy: row.energy,
        stress: row.stress,
        calm: row.calm,
        selfCare: data.selfCare,
        reflection: row.reflection,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not save wellness check-in.');
  }
});

// Sleep
app.post('/api/sleep', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      bedtime: z.string().min(4).max(10),
      wakeTime: z.string().min(4).max(10),
      durationMinutes: z.number().int().min(30).max(1080),
      quality: z.number().int().min(1).max(5),
      notes: z.string().max(500).default(''),
    }).parse(req.body);
    const [row] = await db.insert(sleepLogs).values({userId: user.id, ...data}).returning();
    res.status(201).json({sleepLog: row});
  } catch (error) {
    sendError(res, error, 'Could not log sleep.');
  }
});

app.delete('/api/sleep/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid sleep log ID.'}); return; }
    await db.delete(sleepLogs).where(and(eq(sleepLogs.id, id), eq(sleepLogs.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete sleep log.');
  }
});

// Workouts
app.post('/api/workouts', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      title: z.string().trim().min(1).max(120),
      type: z.string().trim().min(1).max(40).default('Walking'),
      durationMinutes: z.number().int().min(5).max(360).default(30),
      intensity: z.enum(['gentle', 'moderate', 'vigorous']).default('moderate'),
      notes: z.string().max(500).default(''),
      completed: z.boolean().default(true),
    }).parse(req.body);
    const [row] = await db.insert(workouts).values({userId: user.id, ...data}).returning();
    res.status(201).json({workout: row});
  } catch (error) {
    sendError(res, error, 'Could not save workout.');
  }
});

app.patch('/api/workouts/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid workout ID.'}); return; }
    const data = z.object({completed: z.boolean().optional(), title: z.string().trim().min(1).max(120).optional()}).parse(req.body);
    const [row] = await db.update(workouts).set(data).where(and(eq(workouts.id, id), eq(workouts.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Workout not found.'}); return; }
    res.json({workout: row});
  } catch (error) {
    sendError(res, error, 'Could not update workout.');
  }
});

app.delete('/api/workouts/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid workout ID.'}); return; }
    await db.delete(workouts).where(and(eq(workouts.id, id), eq(workouts.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete workout.');
  }
});

// Meals & Grocery
app.post('/api/meals', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      slot: z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snack']).default('Breakfast'),
      name: z.string().trim().min(1).max(160),
      calories: z.number().int().min(0).max(5000).default(0),
      notes: z.string().max(400).default(''),
    }).parse(req.body);
    const [row] = await db.insert(meals).values({userId: user.id, ...data}).returning();
    res.status(201).json({meal: row});
  } catch (error) {
    sendError(res, error, 'Could not add meal.');
  }
});

app.delete('/api/meals/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid meal ID.'}); return; }
    await db.delete(meals).where(and(eq(meals.id, id), eq(meals.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete meal.');
  }
});

app.post('/api/grocery', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      name: z.string().trim().min(1).max(120),
      category: z.string().trim().max(40).default('Produce'),
    }).parse(req.body);
    const [row] = await db.insert(groceryItems).values({userId: user.id, ...data, checked: false}).returning();
    res.status(201).json({item: row});
  } catch (error) {
    sendError(res, error, 'Could not add grocery item.');
  }
});

app.patch('/api/grocery/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid item ID.'}); return; }
    const data = z.object({checked: z.boolean()}).parse(req.body);
    const [row] = await db.update(groceryItems).set(data).where(and(eq(groceryItems.id, id), eq(groceryItems.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Grocery item not found.'}); return; }
    res.json({item: row});
  } catch (error) {
    sendError(res, error, 'Could not update grocery item.');
  }
});

app.delete('/api/grocery/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid item ID.'}); return; }
    await db.delete(groceryItems).where(and(eq(groceryItems.id, id), eq(groceryItems.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete grocery item.');
  }
});

// Finance
app.post('/api/transactions', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      title: z.string().trim().min(1).max(140),
      amountCents: z.number().int().min(1).max(100000000),
      type: z.enum(['income', 'expense']).default('expense'),
      category: z.string().trim().min(1).max(40).default('Living'),
      notes: z.string().max(400).default(''),
    }).parse(req.body);
    const [row] = await db.insert(transactions).values({userId: user.id, ...data}).returning();
    res.status(201).json({transaction: row});
  } catch (error) {
    sendError(res, error, 'Could not record transaction.');
  }
});

app.delete('/api/transactions/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid transaction ID.'}); return; }
    await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete transaction.');
  }
});

app.put('/api/budgets/:category', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    let rawCategory = '';
    try {
      rawCategory = decodeURIComponent(String(req.params.category));
    } catch {
      res.status(400).json({error: 'Invalid category parameter.'});
      return;
    }
    const category = rawCategory.trim().slice(0, 40);
    if (!category) { res.status(400).json({error: 'Category required.'}); return; }
    const {limitCents} = z.object({limitCents: z.number().int().min(0).max(100000000)}).parse(req.body);
    const [row] = await db
      .insert(budgets)
      .values({userId: user.id, category, limitCents})
      .onConflictDoUpdate({
        target: [budgets.userId, budgets.category],
        set: {limitCents},
      })
      .returning();
    res.json({budget: row});
  } catch (error) {
    sendError(res, error, 'Could not update budget.');
  }
});

// Notes & Lists
app.post('/api/notes', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1).max(140),
      folder: z.string().trim().min(1).max(40).default('Personal'),
      kind: z.enum(['note', 'list']).default('note'),
      content: z.string().max(8000).default(''),
      checklist: z.array(z.object({id: z.string().max(40), text: z.string().max(240), done: z.boolean()})).max(100).default([]),
      pinned: z.boolean().default(false),
    }).parse(req.body);
    const [row] = await db
      .insert(notes)
      .values({
        userId: user.id,
        title: data.title,
        folder: data.folder,
        kind: data.kind,
        content: data.content,
        checklistJson: JSON.stringify(data.checklist),
        pinned: data.pinned,
      })
      .returning();
    res.status(201).json({
      note: {
        id: row.id,
        title: row.title,
        folder: row.folder,
        kind: row.kind,
        content: row.content,
        checklist: data.checklist,
        pinned: row.pinned,
        updatedAt: row.updatedAt,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not create note.');
  }
});

app.patch('/api/notes/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid note ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(140).optional(),
      folder: z.string().trim().min(1).max(40).optional(),
      content: z.string().max(8000).optional(),
      checklist: z.array(z.object({id: z.string().max(40), text: z.string().max(240), done: z.boolean()})).max(100).optional(),
      pinned: z.boolean().optional(),
    }).parse(req.body);
    const patch: Record<string, unknown> = {updatedAt: new Date()};
    if (data.title !== undefined) patch.title = data.title;
    if (data.folder !== undefined) patch.folder = data.folder;
    if (data.content !== undefined) patch.content = data.content;
    if (data.pinned !== undefined) patch.pinned = data.pinned;
    if (data.checklist !== undefined) patch.checklistJson = JSON.stringify(data.checklist);
    const [row] = await db.update(notes).set(patch).where(and(eq(notes.id, id), eq(notes.userId, user.id))).returning();
    if (!row) { res.status(404).json({error: 'Note not found.'}); return; }
    res.json({
      note: {
        id: row.id,
        title: row.title,
        folder: row.folder,
        kind: row.kind,
        content: row.content,
        checklist: safeJsonArray<{id: string; text: string; done: boolean}>(row.checklistJson),
        pinned: row.pinned,
        updatedAt: row.updatedAt,
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not update note.');
  }
});

app.delete('/api/notes/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid note ID.'}); return; }
    await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete note.');
  }
});

// Focus Sessions
app.post('/api/focus', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      minutes: z.number().int().min(1).max(180),
      label: z.string().trim().max(120).default('Deep focus'),
    }).parse(req.body);
    const [row] = await db.insert(focusSessions).values({userId: user.id, ...data}).returning();
    res.status(201).json({session: row});
  } catch (error) {
    sendError(res, error, 'Could not log focus session.');
  }
});

// ===== My Ibadah — عباداتي =====
app.patch('/api/ibadah/settings', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      city: z.string().trim().max(80).optional(),
      country: z.string().trim().max(80).optional(),
      latitude: z.string().trim().max(32).optional(),
      longitude: z.string().trim().max(32).optional(),
      calculationMethod: z.number().int().min(0).max(23).optional(),
      dailyQuranGoalPages: z.number().int().min(1).max(100).optional(),
      dailyQuranGoalMinutes: z.number().int().min(5).max(300).optional(),
      reminderEnabled: z.boolean().optional(),
      reminderMinutesBefore: z.number().int().min(0).max(60).optional(),
    }).parse(req.body);
    await ensureIbadahSettings(user.id);
    const [updated] = await db
      .update(ibadahSettings)
      .set({...data, updatedAt: new Date()})
      .where(eq(ibadahSettings.userId, user.id))
      .returning();
    res.json({settings: updated});
  } catch (error) {
    sendError(res, error, 'Could not update Ibadah settings.');
  }
});

// Live Aladhan API proxy (never hardcodes prayer times)
app.get('/api/ibadah/prayer-times', expensiveReadLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const saved = await ensureIbadahSettings(user.id);

    const rawDate = typeof req.query.date === 'string' && DATE_RE.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);
    const [yy, mm, dd] = rawDate.split('-');
    const aladhanDate = `${dd}-${mm}-${yy}`;

    const methodParam = req.query.method !== undefined ? Number(req.query.method) : saved.calculationMethod;
    const method = Number.isInteger(methodParam) && methodParam >= 0 && methodParam <= 23 ? methodParam : 5;

    const latRaw = (typeof req.query.lat === 'string' ? req.query.lat.trim() : saved.latitude.trim()).slice(0, 24);
    const lngRaw = (typeof req.query.lng === 'string' ? req.query.lng.trim() : saved.longitude.trim()).slice(0, 24);
    const cityRaw = (typeof req.query.city === 'string' ? req.query.city.trim() : saved.city.trim()).slice(0, 80);
    const countryRaw = (typeof req.query.country === 'string' ? req.query.country.trim() : saved.country.trim()).slice(0, 80);

    let apiUrl = '';
    let locationLabel = '';
    const latNum = Number(latRaw);
    const lngNum = Number(lngRaw);
    const validCoords =
      latRaw !== '' &&
      lngRaw !== '' &&
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180;

    if (validCoords) {
      apiUrl = `https://api.aladhan.com/v1/timings/${aladhanDate}?latitude=${encodeURIComponent(String(latNum))}&longitude=${encodeURIComponent(String(lngNum))}&method=${method}`;
      locationLabel = cityRaw && countryRaw ? `${cityRaw}, ${countryRaw}` : `${latNum.toFixed(2)}, ${lngNum.toFixed(2)}`;
    } else if (cityRaw && countryRaw) {
      apiUrl = `https://api.aladhan.com/v1/timingsByCity/${aladhanDate}?city=${encodeURIComponent(cityRaw)}&country=${encodeURIComponent(countryRaw)}&method=${method}`;
      locationLabel = `${cityRaw}, ${countryRaw}`;
    } else {
      res.status(400).json({error: 'Please set your city and country (or use your current location) to load live prayer times.'});
      return;
    }

    const upstream = await fetch(apiUrl, {signal: AbortSignal.timeout(8000)});
    if (!upstream.ok) {
      res.status(502).json({error: 'Could not reach the prayer times service right now.'});
      return;
    }
    const payload = await upstream.json() as {
      code?: number;
      data?: {
        timings?: Record<string, string>;
        date?: {
          readable?: string;
          hijri?: {day?: string; month?: {en?: string; ar?: string}; year?: string};
        };
        meta?: {timezone?: string; method?: {name?: string}};
      };
    };

    const timings = payload.data?.timings;
    if (!timings || !timings.Fajr || !timings.Dhuhr || !timings.Asr || !timings.Maghrib || !timings.Isha) {
      res.status(502).json({error: 'Prayer times could not be determined for that location.'});
      return;
    }

    const cleanTime = (val?: string) => (val ? val.split(' ')[0] : '');
    const hijri = payload.data?.date?.hijri;
    const hijriDate = hijri ? `${hijri.day ?? ''} ${hijri.month?.en ?? ''} ${hijri.year ?? ''}`.trim() : '';

    res.json({
      prayerTimes: {
        date: rawDate,
        readableDate: payload.data?.date?.readable ?? rawDate,
        hijriDate,
        timezone: payload.data?.meta?.timezone ?? '',
        methodName: payload.data?.meta?.method?.name ?? '',
        locationLabel,
        timings: {
          fajr: cleanTime(timings.Fajr),
          sunrise: cleanTime(timings.Sunrise),
          dhuhr: cleanTime(timings.Dhuhr),
          asr: cleanTime(timings.Asr),
          maghrib: cleanTime(timings.Maghrib),
          isha: cleanTime(timings.Isha),
        },
      },
    });
  } catch (error) {
    sendError(res, error, 'Could not fetch prayer times.');
  }
});

app.put('/api/ibadah/prayers', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      prayerKey: z.enum(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']),
      completed: z.boolean(),
      onTime: z.boolean().default(true),
    }).parse(req.body);
    const [row] = await db
      .insert(prayerLogs)
      .values({
        userId: user.id,
        date: data.date,
        prayerKey: data.prayerKey,
        completed: data.completed,
        onTime: data.onTime,
      })
      .onConflictDoUpdate({
        target: [prayerLogs.userId, prayerLogs.date, prayerLogs.prayerKey],
        set: {completed: data.completed, onTime: data.onTime, updatedAt: new Date()},
      })
      .returning();
    res.json({prayerLog: {id: row.id, date: row.date, prayerKey: row.prayerKey, completed: row.completed, onTime: row.onTime}});
  } catch (error) {
    sendError(res, error, 'Could not update prayer status.');
  }
});

app.post('/api/ibadah/quran', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      surahNumber: z.number().int().min(1).max(114),
      surahName: z.string().trim().min(1).max(80),
      ayahFrom: z.number().int().min(1).max(286).default(1),
      ayahTo: z.number().int().min(1).max(286).default(7),
      juz: z.number().int().min(1).max(30).default(1),
      pageFrom: z.number().int().min(1).max(604).default(1),
      pageTo: z.number().int().min(1).max(604).default(1),
      pagesRead: z.number().int().min(1).max(604).default(1),
      minutes: z.number().int().min(1).max(600).default(10),
      reflection: z.string().max(2000).default(''),
    }).parse(req.body);
    const [row] = await db.insert(quranReadings).values({userId: user.id, ...data}).returning();
    res.status(201).json({reading: row});
  } catch (error) {
    sendError(res, error, 'Could not save Quran reading session.');
  }
});

app.delete('/api/ibadah/quran/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid reading ID.'}); return; }
    await db.delete(quranReadings).where(and(eq(quranReadings.id, id), eq(quranReadings.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete reading session.');
  }
});

app.post('/api/ibadah/bookmarks', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      surahNumber: z.number().int().min(1).max(114),
      surahName: z.string().trim().min(1).max(80),
      ayah: z.number().int().min(1).max(286).default(1),
      juz: z.number().int().min(1).max(30).default(1),
      page: z.number().int().min(1).max(604).default(1),
      note: z.string().max(400).default(''),
    }).parse(req.body);
    const [row] = await db.insert(quranBookmarks).values({userId: user.id, ...data}).returning();
    res.status(201).json({bookmark: row});
  } catch (error) {
    sendError(res, error, 'Could not save bookmark.');
  }
});

app.delete('/api/ibadah/bookmarks/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid bookmark ID.'}); return; }
    await db.delete(quranBookmarks).where(and(eq(quranBookmarks.id, id), eq(quranBookmarks.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete bookmark.');
  }
});

app.put('/api/ibadah/adhkar', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      date: z.string().regex(DATE_RE),
      dhikrId: z.string().trim().min(1).max(80),
      category: z.enum(['morning', 'evening', 'after_prayer', 'sleep', 'daily_dua']).default('morning'),
      count: z.number().int().min(0).max(1000),
      completed: z.boolean(),
    }).parse(req.body);
    const [row] = await db
      .insert(adhkarLogs)
      .values({userId: user.id, ...data})
      .onConflictDoUpdate({
        target: [adhkarLogs.userId, adhkarLogs.date, adhkarLogs.dhikrId],
        set: {count: data.count, completed: data.completed, category: data.category, updatedAt: new Date()},
      })
      .returning();
    res.json({adhkarLog: {id: row.id, date: row.date, dhikrId: row.dhikrId, category: row.category, count: row.count, completed: row.completed}});
  } catch (error) {
    sendError(res, error, 'Could not update dhikr count.');
  }
});

app.post('/api/ibadah/adhkar/favorite', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const {dhikrId} = z.object({dhikrId: z.string().trim().min(1).max(80)}).parse(req.body);
    const existing = await db
      .select()
      .from(adhkarFavorites)
      .where(and(eq(adhkarFavorites.userId, user.id), eq(adhkarFavorites.dhikrId, dhikrId)));
    if (existing.length > 0) {
      await db.delete(adhkarFavorites).where(and(eq(adhkarFavorites.id, existing[0].id), eq(adhkarFavorites.userId, user.id)));
      res.json({favorited: false, dhikrId});
      return;
    }
    await db.insert(adhkarFavorites).values({userId: user.id, dhikrId});
    res.json({favorited: true, dhikrId});
  } catch (error) {
    sendError(res, error, 'Could not update favorite.');
  }
});

app.post('/api/ibadah/duas', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const data = z.object({
      title: z.string().trim().min(1).max(120),
      arabicText: z.string().max(2000).default(''),
      translation: z.string().max(2000).default(''),
      category: z.string().trim().max(40).default('Personal'),
      isFavorite: z.boolean().default(false),
    }).parse(req.body);
    const [row] = await db.insert(personalDuas).values({userId: user.id, ...data}).returning();
    res.status(201).json({dua: row});
  } catch (error) {
    sendError(res, error, 'Could not save dua.');
  }
});

app.patch('/api/ibadah/duas/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid dua ID.'}); return; }
    const data = z.object({
      title: z.string().trim().min(1).max(120).optional(),
      arabicText: z.string().max(2000).optional(),
      translation: z.string().max(2000).optional(),
      category: z.string().trim().max(40).optional(),
      isFavorite: z.boolean().optional(),
    }).parse(req.body);
    const [row] = await db
      .update(personalDuas)
      .set({...data, updatedAt: new Date()})
      .where(and(eq(personalDuas.id, id), eq(personalDuas.userId, user.id)))
      .returning();
    if (!row) { res.status(404).json({error: 'Dua not found.'}); return; }
    res.json({dua: row});
  } catch (error) {
    sendError(res, error, 'Could not update dua.');
  }
});

app.delete('/api/ibadah/duas/:id', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const id = parseId(String(req.params.id));
    if (!id) { res.status(400).json({error: 'Invalid dua ID.'}); return; }
    await db.delete(personalDuas).where(and(eq(personalDuas.id, id), eq(personalDuas.userId, user.id)));
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not delete dua.');
  }
});

app.put('/api/ibadah/reflection/:date', async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const date = String(req.params.date);
    if (!DATE_RE.test(date)) { res.status(400).json({error: 'Invalid date.'}); return; }
    const {content} = z.object({content: z.string().max(4000)}).parse(req.body);
    const [row] = await db
      .insert(ibadahReflections)
      .values({userId: user.id, date, content})
      .onConflictDoUpdate({
        target: [ibadahReflections.userId, ibadahReflections.date],
        set: {content, updatedAt: new Date()},
      })
      .returning();
    res.json({reflection: {id: row.id, date: row.date, content: row.content, updatedAt: row.updatedAt}});
  } catch (error) {
    sendError(res, error, 'Could not save reflection.');
  }
});

// Data management (clear starter sample data or restore examples)
app.post('/api/data/clear', destructiveActionLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    await clearUserPlannerData(user.id);
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not clear your planner data.');
  }
});

app.post('/api/data/seed', destructiveActionLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    await clearUserPlannerData(user.id);
    await seedStarterDataForUser(user.id);
    res.json({ok: true});
  } catch (error) {
    sendError(res, error, 'Could not load starter sample data.');
  }
});

// Safe catch-all error handler (never leaks stack traces or internal paths)
app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const typed = err as {type?: string; status?: number; name?: string; message?: string};
  if (typed?.type === 'entity.too.large' || typed?.status === 413) {
    res.status(413).json({error: 'The uploaded data is too large. Please try a smaller image.'});
    return;
  }
  if (typed?.type === 'entity.parse.failed' || (err instanceof SyntaxError && typed?.status === 400)) {
    res.status(400).json({error: 'Invalid request format.'});
    return;
  }
  console.error('Unhandled server error:', typed?.name ?? 'Error', typed?.message ?? '');
  res.status(500).json({error: 'Something went wrong. Please try again.'});
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`YOUMI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
