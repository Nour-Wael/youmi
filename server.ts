import 'dotenv/config';
import cookieParser from 'cookie-parser';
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
  seedStarterDataForUser,
  seedStarterNotebooksForUser,
} from './src/db/seed.ts';
import {isAllowedOrigin} from './src/lib/auth-crypto.ts';
import {
  createRateLimiter,
  requireAuth,
  requireSameOriginForMutation,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {authRouter} from './src/routes/auth.ts';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const IS_PROD = process.env.NODE_ENV === 'production';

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
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https://*.googleusercontent.com https://*.ggpht.com",
        "connect-src 'self' https://api.aladhan.com",
        "frame-src 'self'",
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
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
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
const syncJsonParser = express.json({limit: '10mb'});
app.use((req: Request, res: Response, next) => {
  if (req.path === '/api/sync/import') {
    return syncJsonParser(req, res, next);
  }
  const isMediaRoute =
    req.path.startsWith('/api/journal') ||
    req.path.startsWith('/api/vision') ||
    req.path.startsWith('/api/notebooks') ||
    req.path.startsWith('/api/pages');
  return (isMediaRoute ? mediaJsonParser : defaultJsonParser)(req, res, next);
});

app.use(cookieParser());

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
  return req.user!;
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

// Authentication & Google OAuth routes (mounted before auth gate and SPA catch-all)
app.use(authRouter);

// Public read-only live Aladhan prayer times proxy for guest-first mode (zero DB user data accessed)
app.get('/api/ibadah/prayer-times', expensiveReadLimiter, async (req: Request, res: Response) => {
  try {
    const rawDate = typeof req.query.date === 'string' && DATE_RE.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);
    const [yy, mm, dd] = rawDate.split('-');
    const aladhanDate = `${dd}-${mm}-${yy}`;

    const methodParam = req.query.method !== undefined ? Number(req.query.method) : 5;
    const method = Number.isInteger(methodParam) && methodParam >= 0 && methodParam <= 23 ? methodParam : 5;

    const latRaw = (typeof req.query.lat === 'string' ? req.query.lat.trim() : '').slice(0, 24);
    const lngRaw = (typeof req.query.lng === 'string' ? req.query.lng.trim() : '').slice(0, 24);
    const cityRaw = (typeof req.query.city === 'string' ? req.query.city.trim() : '').slice(0, 80);
    const countryRaw = (typeof req.query.country === 'string' ? req.query.country.trim() : '').slice(0, 80);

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

// All planner routes require a verified server-side session cookie, CSRF Origin check, and rate limiting
app.use('/api', requireAuth, requireSameOriginForMutation, apiGeneralLimiter);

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

// Live prayer times endpoint is mounted publicly above requireAuth for guest-first mode.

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

// Safe, additive, idempotent cloud migration import from local-first guest profiles.
// Ownership is ALWAYS taken exclusively from the verified session (`req.user.id`), never from request body.
const syncImportSchema = z.object({
  preferences: z.object({
    greetingName: z.string().trim().max(40).optional(),
    themeMode: z.enum(['morning', 'night', 'auto']).optional(),
    timeOverride: z.enum(['auto', 'dawn', 'morning', 'afternoon', 'sunset', 'night']).optional(),
    waterGoalMl: z.number().int().min(500).max(6000).optional(),
    glassSizeMl: z.number().int().min(100).max(1000).optional(),
    atmosphereLabel: z.string().trim().max(80).optional(),
    languageMode: z.enum(['ar', 'en', 'mixed']).optional(),
  }).optional(),
  ibadahSettings: z.object({
    city: z.string().trim().max(80).optional(),
    country: z.string().trim().max(80).optional(),
    latitude: z.string().trim().max(32).optional(),
    longitude: z.string().trim().max(32).optional(),
    calculationMethod: z.number().int().min(0).max(23).optional(),
    dailyQuranGoalPages: z.number().int().min(1).max(100).optional(),
    dailyQuranGoalMinutes: z.number().int().min(5).max(300).optional(),
    reminderEnabled: z.boolean().optional(),
    reminderMinutesBefore: z.number().int().min(0).max(60).optional(),
  }).optional(),
  tasks: z.array(z.object({
    id: z.number().int().optional(),
    title: z.string().trim().min(1).max(160),
    date: z.string().regex(DATE_RE),
    time: z.string().max(16).default(''),
    durationMinutes: z.number().int().min(5).max(600).default(30),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    category: z.string().trim().max(40).default('Personal'),
    notes: z.string().max(1000).default(''),
    completed: z.boolean().default(false),
  })).max(500).default([]),
  events: z.array(z.object({
    id: z.number().int().optional(),
    title: z.string().trim().min(1).max(160),
    date: z.string().regex(DATE_RE),
    startTime: z.string().max(16).default('09:00'),
    durationMinutes: z.number().int().min(10).max(720).default(60),
    category: z.string().trim().max(40).default('Personal'),
    description: z.string().max(1000).default(''),
  })).max(500).default([]),
  waterLogs: z.array(z.object({
    date: z.string().regex(DATE_RE),
    amountMl: z.number().int().min(0).max(8000),
    glasses: z.number().int().min(0).max(40),
  })).max(366).default([]),
  habits: z.array(z.object({
    id: z.number().int().optional(),
    name: z.string().trim().min(1).max(100),
    flowerType: z.string().trim().max(40).default('cherry'),
    color: safeColorSchema(32).default('#F1C5D0'),
    frequency: z.enum(['daily', 'weekdays', 'weekends', 'weekly']).default('daily'),
    reminderTime: z.string().max(16).default(''),
    description: z.string().max(400).default(''),
    category: z.enum(['general', 'ibadah']).default('general'),
  })).max(100).default([]),
  habitLogs: z.array(z.object({
    habitId: z.number().int(),
    date: z.string().regex(DATE_RE),
  })).max(3000).default([]),
  journalEntries: z.array(z.object({
    date: z.string().regex(DATE_RE),
    title: z.string().trim().min(1).max(160),
    mood: z.string().trim().max(32).default('calm'),
    prompt: z.string().max(300).default(''),
    content: z.string().max(20000).default(''),
    gratitude: z.array(z.string().max(240)).max(20).default([]),
    photoUrl: safeImageSrcSchema(2600000).default(''),
  })).max(300).default([]),
  journalNotebooks: z.array(z.object({
    id: z.number().int().optional(),
    title: z.string().trim().min(1).max(100),
    description: z.string().max(400).default(''),
    coverStyle: z.enum(['daily', 'memories', 'study', 'travel', 'ideas', 'gratitude']).default('daily'),
    coverColor: safeColorSchema(32).default('#F8F1E7'),
    ribbonColor: safeColorSchema(32).default('#F1C5D0'),
  })).max(50).default([]),
  journalPages: z.array(z.object({
    notebookId: z.number().int(),
    pageOrder: z.number().int().min(0).max(500).default(0),
    title: z.string().trim().min(1).max(140),
    date: z.string().regex(DATE_RE),
    mood: z.string().trim().max(32).default('calm'),
    paperStyle: z.enum(['blank', 'lined', 'dotted', 'grid']).default('lined'),
    paperTint: z.enum(['cream', 'ivory', 'blush', 'lavender', 'sage', 'peach', 'night']).default('cream'),
    borderStyle: z.enum(['none', 'double', 'dashed', 'botanical', 'stitch']).default('none'),
    templateId: z.string().trim().max(40).default('blank'),
    elements: z.array(scrapbookElementSchema).max(120).default([]),
  })).max(400).default([]),
  goals: z.array(z.object({
    id: z.number().int().optional(),
    title: z.string().trim().min(1).max(160),
    category: z.string().trim().max(40).default('Personal'),
    targetDate: z.string().max(16).default(''),
    description: z.string().max(1000).default(''),
    color: safeColorSchema(32).default('#B8CEB2'),
  })).max(100).default([]),
  milestones: z.array(z.object({
    goalId: z.number().int(),
    title: z.string().trim().min(1).max(200),
    completed: z.boolean().default(false),
  })).max(500).default([]),
  visionItems: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    caption: z.string().max(400).default(''),
    category: z.string().trim().max(40).default('Wellness'),
    imageUrl: safeImageSrcSchema(2600000).default(''),
    surfaceTone: z.enum(['lavender', 'blush', 'sage', 'cream']).default('cream'),
  })).max(100).default([]),
  wellnessLogs: z.array(z.object({
    date: z.string().regex(DATE_RE),
    energy: z.number().int().min(1).max(5),
    stress: z.number().int().min(1).max(5),
    calm: z.number().int().min(1).max(5),
    selfCare: z.array(z.string().max(80)).max(20).default([]),
    reflection: z.string().max(1000).default(''),
  })).max(366).default([]),
  sleepLogs: z.array(z.object({
    date: z.string().regex(DATE_RE),
    bedtime: z.string().max(16).default('22:30'),
    wakeTime: z.string().max(16).default('06:30'),
    durationMinutes: z.number().int().min(0).max(1440),
    quality: z.number().int().min(1).max(5),
    notes: z.string().max(600).default(''),
  })).max(366).default([]),
  workouts: z.array(z.object({
    date: z.string().regex(DATE_RE),
    title: z.string().trim().min(1).max(120),
    type: z.string().trim().max(40).default('Walking'),
    durationMinutes: z.number().int().min(1).max(600),
    intensity: z.enum(['gentle', 'moderate', 'vigorous']).default('gentle'),
    notes: z.string().max(600).default(''),
    completed: z.boolean().default(true),
  })).max(366).default([]),
  meals: z.array(z.object({
    date: z.string().regex(DATE_RE),
    slot: z.string().trim().max(32).default('Breakfast'),
    name: z.string().trim().min(1).max(180),
    calories: z.number().int().min(0).max(6000).default(0),
    notes: z.string().max(400).default(''),
  })).max(500).default([]),
  groceryItems: z.array(z.object({
    name: z.string().trim().min(1).max(140),
    category: z.string().trim().max(40).default('Pantry'),
    checked: z.boolean().default(false),
  })).max(300).default([]),
  transactions: z.array(z.object({
    date: z.string().regex(DATE_RE),
    title: z.string().trim().min(1).max(160),
    amountCents: z.number().int().min(0).max(100_000_000),
    type: z.enum(['income', 'expense']),
    category: z.string().trim().max(40).default('General'),
    notes: z.string().max(400).default(''),
  })).max(500).default([]),
  budgets: z.array(z.object({
    category: z.string().trim().min(1).max(40),
    limitCents: z.number().int().min(0).max(100_000_000),
  })).max(50).default([]),
  notes: z.array(z.object({
    title: z.string().trim().min(1).max(140),
    folder: z.string().trim().max(40).default('Personal'),
    kind: z.enum(['note', 'list']).default('note'),
    content: z.string().max(15000).default(''),
    checklist: z.array(z.object({id: z.string().max(60), text: z.string().max(240), done: z.boolean()})).max(100).default([]),
    pinned: z.boolean().default(false),
  })).max(300).default([]),
  focusSessions: z.array(z.object({
    date: z.string().regex(DATE_RE),
    minutes: z.number().int().min(1).max(300),
    label: z.string().trim().max(120).default('Focus session'),
  })).max(500).default([]),
  prayerLogs: z.array(z.object({
    date: z.string().regex(DATE_RE),
    prayerKey: z.enum(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']),
    completed: z.boolean(),
    onTime: z.boolean().default(true),
  })).max(1000).default([]),
  quranReadings: z.array(z.object({
    date: z.string().regex(DATE_RE),
    surahNumber: z.number().int().min(1).max(114),
    surahName: z.string().trim().max(80),
    ayahFrom: z.number().int().min(1).max(300),
    ayahTo: z.number().int().min(1).max(300),
    juz: z.number().int().min(1).max(30).default(1),
    pageFrom: z.number().int().min(1).max(604).default(1),
    pageTo: z.number().int().min(1).max(604).default(1),
    pagesRead: z.number().int().min(0).max(604),
    minutes: z.number().int().min(0).max(600),
    reflection: z.string().max(600).default(''),
  })).max(500).default([]),
  quranBookmarks: z.array(z.object({
    surahNumber: z.number().int().min(1).max(114),
    surahName: z.string().trim().max(80),
    ayah: z.number().int().min(1).max(300),
    juz: z.number().int().min(1).max(30).default(1),
    page: z.number().int().min(0).max(604).default(1),
    note: z.string().max(400).default(''),
  })).max(100).default([]),
  adhkarLogs: z.array(z.object({
    date: z.string().regex(DATE_RE),
    category: z.enum(['morning', 'evening', 'after_prayer', 'sleep', 'daily_dua']),
    dhikrId: z.string().trim().min(1).max(80),
    count: z.number().int().min(0).max(1000),
    completed: z.boolean(),
  })).max(1000).default([]),
  adhkarFavorites: z.array(z.string().trim().min(1).max(80)).max(200).default([]),
  personalDuas: z.array(z.object({
    title: z.string().trim().min(1).max(140),
    category: z.string().trim().max(40).default('Personal'),
    arabicText: z.string().max(2000).default(''),
    translation: z.string().max(2000).default(''),
    isFavorite: z.boolean().default(false),
  })).max(200).default([]),
  ibadahReflections: z.array(z.object({
    date: z.string().regex(DATE_RE),
    content: z.string().max(4000).default(''),
  })).max(366).default([]),
});

app.post('/api/sync/import', destructiveActionLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveUser(req);
    const body = syncImportSchema.parse(req.body);
    const userId = user.id;

    const importedCounts: Record<string, number> = {};
    const bump = (key: string, n = 1) => {
      importedCounts[key] = (importedCounts[key] ?? 0) + n;
    };

    const serverCounts = await db.transaction(async (tx) => {
      await ensurePreferences(userId, user.displayName.split(' ')[0] || 'Friend');
      await ensureIbadahSettings(userId);

      if (body.preferences) {
        await tx
          .update(preferences)
          .set({...body.preferences, hasSeeded: true, updatedAt: new Date()})
          .where(eq(preferences.userId, userId));
      } else {
        await tx
          .update(preferences)
          .set({hasSeeded: true, updatedAt: new Date()})
          .where(eq(preferences.userId, userId));
      }

      if (body.ibadahSettings) {
        await tx
          .update(ibadahSettings)
          .set({...body.ibadahSettings, updatedAt: new Date()})
          .where(eq(ibadahSettings.userId, userId));
      }

      // Tasks (dedupe by date + title + time)
      const existingTasks = await tx.select({date: tasks.date, title: tasks.title, time: tasks.time}).from(tasks).where(eq(tasks.userId, userId));
      const taskKeys = new Set(existingTasks.map((r) => `${r.date}|${r.title.toLowerCase()}|${r.time}`));
      for (const item of body.tasks) {
        const key = `${item.date}|${item.title.toLowerCase()}|${item.time}`;
        if (taskKeys.has(key)) continue;
        taskKeys.add(key);
        await tx.insert(tasks).values({
          userId,
          title: item.title,
          date: item.date,
          time: item.time,
          durationMinutes: item.durationMinutes,
          priority: item.priority,
          category: item.category,
          notes: item.notes,
          completed: item.completed,
        });
        bump('tasks');
      }

      // Events (dedupe by date + title + startTime)
      const existingEvents = await tx.select({date: events.date, title: events.title, startTime: events.startTime}).from(events).where(eq(events.userId, userId));
      const eventKeys = new Set(existingEvents.map((r) => `${r.date}|${r.title.toLowerCase()}|${r.startTime}`));
      for (const item of body.events) {
        const key = `${item.date}|${item.title.toLowerCase()}|${item.startTime}`;
        if (eventKeys.has(key)) continue;
        eventKeys.add(key);
        await tx.insert(events).values({
          userId,
          title: item.title,
          date: item.date,
          startTime: item.startTime,
          durationMinutes: item.durationMinutes,
          category: item.category,
          description: item.description,
        });
        bump('events');
      }

      // Water logs (upsert max amount per date)
      const existingWater = await tx.select().from(waterLogs).where(eq(waterLogs.userId, userId));
      const waterByDate = new Map(existingWater.map((r) => [r.date, r]));
      for (const item of body.waterLogs) {
        const prev = waterByDate.get(item.date);
        if (prev) {
          if (item.amountMl > prev.amountMl) {
            await tx.update(waterLogs).set({amountMl: item.amountMl, glasses: item.glasses}).where(and(eq(waterLogs.id, prev.id), eq(waterLogs.userId, userId)));
          }
          continue;
        }
        await tx.insert(waterLogs).values({userId, date: item.date, amountMl: item.amountMl, glasses: item.glasses});
        bump('waterLogs');
      }

      // Habits + habit logs (map local habitId -> server habitId)
      const existingHabits = await tx.select().from(habits).where(eq(habits.userId, userId));
      const habitByName = new Map(existingHabits.map((h) => [h.name.toLowerCase(), h.id]));
      const habitIdMap = new Map<number, number>();
      for (const item of body.habits) {
        const normName = item.name.toLowerCase();
        const existingId = habitByName.get(normName);
        if (existingId) {
          if (item.id !== undefined) habitIdMap.set(item.id, existingId);
          continue;
        }
        const [inserted] = await tx.insert(habits).values({
          userId,
          name: item.name,
          flowerType: item.flowerType,
          color: item.color,
          frequency: item.frequency,
          reminderTime: item.reminderTime,
          description: item.description,
          category: item.category,
        }).returning({id: habits.id});
        habitByName.set(normName, inserted.id);
        if (item.id !== undefined) habitIdMap.set(item.id, inserted.id);
        bump('habits');
      }

      const existingHabitLogs = await tx.select({habitId: habitLogs.habitId, date: habitLogs.date}).from(habitLogs).where(eq(habitLogs.userId, userId));
      const hLogKeys = new Set(existingHabitLogs.map((l) => `${l.habitId}|${l.date}`));
      for (const log of body.habitLogs) {
        const serverHabitId = habitIdMap.get(log.habitId);
        if (!serverHabitId) continue;
        const key = `${serverHabitId}|${log.date}`;
        if (hLogKeys.has(key)) continue;
        hLogKeys.add(key);
        await tx.insert(habitLogs).values({userId, habitId: serverHabitId, date: log.date}).onConflictDoNothing();
        bump('habitLogs');
      }

      // Journal entries (dedupe by date + title)
      const existingEntries = await tx.select({date: journalEntries.date, title: journalEntries.title}).from(journalEntries).where(eq(journalEntries.userId, userId));
      const entryKeys = new Set(existingEntries.map((r) => `${r.date}|${r.title.toLowerCase()}`));
      for (const item of body.journalEntries) {
        const key = `${item.date}|${item.title.toLowerCase()}`;
        if (entryKeys.has(key)) continue;
        entryKeys.add(key);
        await tx.insert(journalEntries).values({
          userId,
          date: item.date,
          title: item.title,
          mood: item.mood,
          prompt: item.prompt,
          content: item.content,
          gratitude: JSON.stringify(item.gratitude),
          photoUrl: item.photoUrl,
        });
        bump('journalEntries');
      }

      // Journal notebooks + pages (map local notebookId -> server notebookId)
      const existingNbs = await tx.select().from(journalNotebooks).where(eq(journalNotebooks.userId, userId));
      const nbByTitle = new Map(existingNbs.map((n) => [n.title.toLowerCase(), n.id]));
      const nbIdMap = new Map<number, number>();
      for (const nb of body.journalNotebooks) {
        const normTitle = nb.title.toLowerCase();
        const existingId = nbByTitle.get(normTitle);
        if (existingId) {
          if (nb.id !== undefined) nbIdMap.set(nb.id, existingId);
          continue;
        }
        const [inserted] = await tx.insert(journalNotebooks).values({
          userId,
          title: nb.title,
          description: nb.description,
          coverStyle: nb.coverStyle,
          coverColor: nb.coverColor,
          ribbonColor: nb.ribbonColor,
        }).returning({id: journalNotebooks.id});
        nbByTitle.set(normTitle, inserted.id);
        if (nb.id !== undefined) nbIdMap.set(nb.id, inserted.id);
        bump('journalNotebooks');
      }

      const existingPages = await tx.select({notebookId: journalPages.notebookId, title: journalPages.title, date: journalPages.date}).from(journalPages).where(eq(journalPages.userId, userId));
      const pageKeys = new Set(existingPages.map((p) => `${p.notebookId}|${p.date}|${p.title.toLowerCase()}`));
      for (const pg of body.journalPages) {
        const serverNbId = nbIdMap.get(pg.notebookId);
        if (!serverNbId) continue;
        const key = `${serverNbId}|${pg.date}|${pg.title.toLowerCase()}`;
        if (pageKeys.has(key)) continue;
        pageKeys.add(key);
        await tx.insert(journalPages).values({
          userId,
          notebookId: serverNbId,
          pageOrder: pg.pageOrder,
          title: pg.title,
          date: pg.date,
          mood: pg.mood,
          paperStyle: pg.paperStyle,
          paperTint: pg.paperTint,
          borderStyle: pg.borderStyle,
          templateId: pg.templateId,
          elementsJson: JSON.stringify(pg.elements),
        });
        bump('journalPages');
      }

      // Goals + milestones
      const existingGoals = await tx.select().from(goals).where(eq(goals.userId, userId));
      const goalByTitle = new Map(existingGoals.map((g) => [g.title.toLowerCase(), g.id]));
      const goalIdMap = new Map<number, number>();
      for (const g of body.goals) {
        const normTitle = g.title.toLowerCase();
        const existingId = goalByTitle.get(normTitle);
        if (existingId) {
          if (g.id !== undefined) goalIdMap.set(g.id, existingId);
          continue;
        }
        const [inserted] = await tx.insert(goals).values({
          userId,
          title: g.title,
          category: g.category,
          targetDate: g.targetDate,
          description: g.description,
          color: g.color,
        }).returning({id: goals.id});
        goalByTitle.set(normTitle, inserted.id);
        if (g.id !== undefined) goalIdMap.set(g.id, inserted.id);
        bump('goals');
      }

      const existingMilestones = await tx.select({goalId: milestones.goalId, title: milestones.title}).from(milestones).where(eq(milestones.userId, userId));
      const msKeys = new Set(existingMilestones.map((m) => `${m.goalId}|${m.title.toLowerCase()}`));
      for (const ms of body.milestones) {
        const serverGoalId = goalIdMap.get(ms.goalId);
        if (!serverGoalId) continue;
        const key = `${serverGoalId}|${ms.title.toLowerCase()}`;
        if (msKeys.has(key)) continue;
        msKeys.add(key);
        await tx.insert(milestones).values({userId, goalId: serverGoalId, title: ms.title, completed: ms.completed});
        bump('milestones');
      }

      // Vision items
      const existingVision = await tx.select({title: visionItems.title}).from(visionItems).where(eq(visionItems.userId, userId));
      const visionKeys = new Set(existingVision.map((v) => v.title.toLowerCase()));
      for (const item of body.visionItems) {
        const key = item.title.toLowerCase();
        if (visionKeys.has(key)) continue;
        visionKeys.add(key);
        await tx.insert(visionItems).values({userId, ...item});
        bump('visionItems');
      }

      // Wellness logs (one per date)
      const existingWellness = await tx.select({date: wellnessLogs.date}).from(wellnessLogs).where(eq(wellnessLogs.userId, userId));
      const wellnessDates = new Set(existingWellness.map((w) => w.date));
      for (const item of body.wellnessLogs) {
        if (wellnessDates.has(item.date)) continue;
        wellnessDates.add(item.date);
        await tx.insert(wellnessLogs).values({
          userId,
          date: item.date,
          energy: item.energy,
          stress: item.stress,
          calm: item.calm,
          selfCareJson: JSON.stringify(item.selfCare),
          reflection: item.reflection,
        });
        bump('wellnessLogs');
      }

      // Sleep logs (dedupe by date + bedtime)
      const existingSleep = await tx.select({date: sleepLogs.date, bedtime: sleepLogs.bedtime}).from(sleepLogs).where(eq(sleepLogs.userId, userId));
      const sleepKeys = new Set(existingSleep.map((s) => `${s.date}|${s.bedtime}`));
      for (const item of body.sleepLogs) {
        const key = `${item.date}|${item.bedtime}`;
        if (sleepKeys.has(key)) continue;
        sleepKeys.add(key);
        await tx.insert(sleepLogs).values({userId, ...item});
        bump('sleepLogs');
      }

      // Workouts
      const existingWorkouts = await tx.select({date: workouts.date, title: workouts.title}).from(workouts).where(eq(workouts.userId, userId));
      const workoutKeys = new Set(existingWorkouts.map((w) => `${w.date}|${w.title.toLowerCase()}`));
      for (const item of body.workouts) {
        const key = `${item.date}|${item.title.toLowerCase()}`;
        if (workoutKeys.has(key)) continue;
        workoutKeys.add(key);
        await tx.insert(workouts).values({userId, ...item});
        bump('workouts');
      }

      // Meals
      const existingMeals = await tx.select({date: meals.date, slot: meals.slot, name: meals.name}).from(meals).where(eq(meals.userId, userId));
      const mealKeys = new Set(existingMeals.map((m) => `${m.date}|${m.slot}|${m.name.toLowerCase()}`));
      for (const item of body.meals) {
        const key = `${item.date}|${item.slot}|${item.name.toLowerCase()}`;
        if (mealKeys.has(key)) continue;
        mealKeys.add(key);
        await tx.insert(meals).values({userId, ...item});
        bump('meals');
      }

      // Grocery items
      const existingGrocery = await tx.select({name: groceryItems.name}).from(groceryItems).where(eq(groceryItems.userId, userId));
      const groceryKeys = new Set(existingGrocery.map((g) => g.name.toLowerCase()));
      for (const item of body.groceryItems) {
        const key = item.name.toLowerCase();
        if (groceryKeys.has(key)) continue;
        groceryKeys.add(key);
        await tx.insert(groceryItems).values({userId, ...item});
        bump('groceryItems');
      }

      // Transactions
      const existingTx = await tx.select({date: transactions.date, title: transactions.title, amountCents: transactions.amountCents}).from(transactions).where(eq(transactions.userId, userId));
      const txKeys = new Set(existingTx.map((t) => `${t.date}|${t.title.toLowerCase()}|${t.amountCents}`));
      for (const item of body.transactions) {
        const key = `${item.date}|${item.title.toLowerCase()}|${item.amountCents}`;
        if (txKeys.has(key)) continue;
        txKeys.add(key);
        await tx.insert(transactions).values({userId, ...item});
        bump('transactions');
      }

      // Budgets
      const existingBudgets = await tx.select({category: budgets.category}).from(budgets).where(eq(budgets.userId, userId));
      const budgetCats = new Set(existingBudgets.map((b) => b.category.toLowerCase()));
      for (const item of body.budgets) {
        const key = item.category.toLowerCase();
        if (budgetCats.has(key)) continue;
        budgetCats.add(key);
        await tx.insert(budgets).values({userId, ...item}).onConflictDoNothing();
        bump('budgets');
      }

      // Notes
      const existingNotes = await tx.select({title: notes.title, folder: notes.folder}).from(notes).where(eq(notes.userId, userId));
      const noteKeys = new Set(existingNotes.map((n) => `${n.folder.toLowerCase()}|${n.title.toLowerCase()}`));
      for (const item of body.notes) {
        const key = `${item.folder.toLowerCase()}|${item.title.toLowerCase()}`;
        if (noteKeys.has(key)) continue;
        noteKeys.add(key);
        await tx.insert(notes).values({
          userId,
          title: item.title,
          folder: item.folder,
          kind: item.kind,
          content: item.content,
          checklistJson: JSON.stringify(item.checklist),
          pinned: item.pinned,
        });
        bump('notes');
      }

      // Focus sessions
      const existingFocus = await tx.select({date: focusSessions.date, minutes: focusSessions.minutes, label: focusSessions.label}).from(focusSessions).where(eq(focusSessions.userId, userId));
      const focusKeys = new Set(existingFocus.map((f) => `${f.date}|${f.minutes}|${f.label.toLowerCase()}`));
      for (const item of body.focusSessions) {
        const key = `${item.date}|${item.minutes}|${item.label.toLowerCase()}`;
        if (focusKeys.has(key)) continue;
        focusKeys.add(key);
        await tx.insert(focusSessions).values({userId, ...item});
        bump('focusSessions');
      }

      // Ibadah prayer logs
      const existingPrayers = await tx.select({date: prayerLogs.date, prayerKey: prayerLogs.prayerKey}).from(prayerLogs).where(eq(prayerLogs.userId, userId));
      const prayerKeys = new Set(existingPrayers.map((p) => `${p.date}|${p.prayerKey}`));
      for (const item of body.prayerLogs) {
        const key = `${item.date}|${item.prayerKey}`;
        if (prayerKeys.has(key)) continue;
        prayerKeys.add(key);
        await tx.insert(prayerLogs).values({userId, ...item}).onConflictDoNothing();
        bump('prayerLogs');
      }

      // Quran readings
      const existingReadings = await tx.select({date: quranReadings.date, surahNumber: quranReadings.surahNumber, ayahFrom: quranReadings.ayahFrom, ayahTo: quranReadings.ayahTo}).from(quranReadings).where(eq(quranReadings.userId, userId));
      const readingKeys = new Set(existingReadings.map((r) => `${r.date}|${r.surahNumber}|${r.ayahFrom}|${r.ayahTo}`));
      for (const item of body.quranReadings) {
        const key = `${item.date}|${item.surahNumber}|${item.ayahFrom}|${item.ayahTo}`;
        if (readingKeys.has(key)) continue;
        readingKeys.add(key);
        await tx.insert(quranReadings).values({userId, ...item});
        bump('quranReadings');
      }

      // Quran bookmarks
      const existingBookmarks = await tx.select({surahNumber: quranBookmarks.surahNumber, ayah: quranBookmarks.ayah, note: quranBookmarks.note}).from(quranBookmarks).where(eq(quranBookmarks.userId, userId));
      const bmKeys = new Set(existingBookmarks.map((b) => `${b.surahNumber}|${b.ayah}|${b.note.toLowerCase()}`));
      for (const item of body.quranBookmarks) {
        const key = `${item.surahNumber}|${item.ayah}|${item.note.toLowerCase()}`;
        if (bmKeys.has(key)) continue;
        bmKeys.add(key);
        await tx.insert(quranBookmarks).values({userId, ...item});
        bump('quranBookmarks');
      }

      // Adhkar logs
      const existingAdhkar = await tx.select({date: adhkarLogs.date, dhikrId: adhkarLogs.dhikrId}).from(adhkarLogs).where(eq(adhkarLogs.userId, userId));
      const adhkarKeys = new Set(existingAdhkar.map((a) => `${a.date}|${a.dhikrId}`));
      for (const item of body.adhkarLogs) {
        const key = `${item.date}|${item.dhikrId}`;
        if (adhkarKeys.has(key)) continue;
        adhkarKeys.add(key);
        await tx.insert(adhkarLogs).values({userId, ...item}).onConflictDoNothing();
        bump('adhkarLogs');
      }

      // Adhkar favorites
      const existingFavs = await tx.select({dhikrId: adhkarFavorites.dhikrId}).from(adhkarFavorites).where(eq(adhkarFavorites.userId, userId));
      const favSet = new Set(existingFavs.map((f) => f.dhikrId));
      for (const dhikrId of body.adhkarFavorites) {
        if (favSet.has(dhikrId)) continue;
        favSet.add(dhikrId);
        await tx.insert(adhkarFavorites).values({userId, dhikrId}).onConflictDoNothing();
        bump('adhkarFavorites');
      }

      // Personal duas
      const existingDuas = await tx.select({title: personalDuas.title}).from(personalDuas).where(eq(personalDuas.userId, userId));
      const duaKeys = new Set(existingDuas.map((d) => d.title.toLowerCase()));
      for (const item of body.personalDuas) {
        const key = item.title.toLowerCase();
        if (duaKeys.has(key)) continue;
        duaKeys.add(key);
        await tx.insert(personalDuas).values({userId, ...item});
        bump('personalDuas');
      }

      // Ibadah reflections
      const existingRefs = await tx.select({date: ibadahReflections.date}).from(ibadahReflections).where(eq(ibadahReflections.userId, userId));
      const refDates = new Set(existingRefs.map((r) => r.date));
      for (const item of body.ibadahReflections) {
        if (refDates.has(item.date)) continue;
        refDates.add(item.date);
        await tx.insert(ibadahReflections).values({userId, ...item}).onConflictDoNothing();
        bump('ibadahReflections');
      }

      return {
        tasks: taskKeys.size,
        events: eventKeys.size,
        habits: habitByName.size,
        journalNotebooks: nbByTitle.size,
        journalPages: pageKeys.size,
        goals: goalByTitle.size,
      };
    });

    res.json({ok: true, verified: true, importedCounts, serverCounts});
  } catch (error) {
    sendError(res, error, 'Could not complete cloud backup. Your local data is still safe.');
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
          } else if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js') || /workbox-[^/]+\.js$/.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            if (filePath.endsWith('sw.js')) {
              res.setHeader('Service-Worker-Allowed', '/');
            }
          } else if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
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
