import {sql} from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    displayName: text('display_name').notNull().default('Friend'),
    photoUrl: text('photo_url').notNull().default(''),
    passwordHash: text('password_hash'),
    googleSub: text('google_sub'),
    emailVerified: boolean('email_verified').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('users_email_lower_idx').on(sql`lower(${table.email})`),
    uniqueIndex('users_google_sub_idx').on(table.googleSub),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: serial('id').primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    userAgent: text('user_agent').notNull().default(''),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: serial('id').primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    usedAt: timestamp('used_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('password_reset_tokens_user_id_idx').on(table.userId),
    index('password_reset_tokens_expires_at_idx').on(table.expiresAt),
  ],
);

export const preferences = pgTable('preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull()
    .unique(),
  greetingName: text('greeting_name').notNull().default('Friend'),
  themeMode: text('theme_mode').notNull().default('auto'), // morning | night | auto
  timeOverride: text('time_override').notNull().default('auto'), // auto | dawn | morning | afternoon | sunset | night
  waterGoalMl: integer('water_goal_ml').notNull().default(2000),
  glassSizeMl: integer('glass_size_ml').notNull().default(250),
  atmosphereLabel: text('atmosphere_label').notNull().default('Gentle breeze · Clear sky'),
  languageMode: text('language_mode').notNull().default('mixed'), // ar | en | mixed
  hasSeeded: boolean('has_seeded').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  time: text('time').notNull().default(''), // HH:MM
  durationMinutes: integer('duration_minutes').notNull().default(30),
  priority: text('priority').notNull().default('medium'), // low | medium | high
  category: text('category').notNull().default('Personal'),
  notes: text('notes').notNull().default(''),
  completed: boolean('completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  date: text('date').notNull(), // YYYY-MM-DD
  startTime: text('start_time').notNull().default('09:00'),
  durationMinutes: integer('duration_minutes').notNull().default(60),
  category: text('category').notNull().default('Personal'),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const waterLogs = pgTable(
  'water_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    date: text('date').notNull(),
    amountMl: integer('amount_ml').notNull().default(0),
    glasses: integer('glasses').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('water_logs_user_date_idx').on(table.userId, table.date)],
);

export const habits = pgTable('habits', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  name: text('name').notNull(),
  flowerType: text('flower_type').notNull().default('cherry'), // cherry | lavender | chamomile | lotus | sunflower | rose | tulip | daisy
  color: text('color').notNull().default('#A995D1'),
  frequency: text('frequency').notNull().default('daily'), // daily | weekdays | weekends | weekly
  reminderTime: text('reminder_time').notNull().default(''),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('general'), // general | ibadah
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const habitLogs = pgTable(
  'habit_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    habitId: integer('habit_id')
      .references(() => habits.id, {onDelete: 'cascade'})
      .notNull(),
    date: text('date').notNull(),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('habit_logs_habit_date_idx').on(table.habitId, table.date)],
);

export const journalEntries = pgTable('journal_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  title: text('title').notNull().default(''),
  mood: text('mood').notNull().default('calm'), // radiant | joyful | calm | reflective | tired | tender
  prompt: text('prompt').notNull().default(''),
  content: text('content').notNull().default(''),
  gratitude: text('gratitude').notNull().default('[]'), // JSON string[]
  photoUrl: text('photo_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const journalNotebooks = pgTable('journal_notebooks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  coverStyle: text('cover_style').notNull().default('daily'),
  coverColor: text('cover_color').notNull().default('#EAE3F6'),
  ribbonColor: text('ribbon_color').notNull().default('#F1C5D0'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const journalPages = pgTable('journal_pages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  notebookId: integer('notebook_id')
    .references(() => journalNotebooks.id, {onDelete: 'cascade'})
    .notNull(),
  pageOrder: integer('page_order').notNull().default(0),
  title: text('title').notNull().default('Untitled page'),
  date: text('date').notNull(),
  mood: text('mood').notNull().default('calm'),
  paperStyle: text('paper_style').notNull().default('lined'),
  paperTint: text('paper_tint').notNull().default('cream'),
  borderStyle: text('border_style').notNull().default('none'),
  templateId: text('template_id').notNull().default('daily'),
  elementsJson: text('elements_json').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const goals = pgTable('goals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  category: text('category').notNull().default('Growth'),
  targetDate: text('target_date').notNull().default(''),
  description: text('description').notNull().default(''),
  color: text('color').notNull().default('#A995D1'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const milestones = pgTable('milestones', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  goalId: integer('goal_id')
    .references(() => goals.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  completed: boolean('completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const visionItems = pgTable('vision_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  caption: text('caption').notNull().default(''),
  category: text('category').notNull().default('Lifestyle'),
  imageUrl: text('image_url').notNull().default(''),
  surfaceTone: text('surface_tone').notNull().default('lavender'), // lavender | blush | sage | cream
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wellnessLogs = pgTable(
  'wellness_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    date: text('date').notNull(),
    energy: integer('energy').notNull().default(4), // 1..5
    stress: integer('stress').notNull().default(2), // 1..5
    calm: integer('calm').notNull().default(4), // 1..5
    selfCareJson: text('self_care_json').notNull().default('[]'), // JSON string[]
    reflection: text('reflection').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('wellness_logs_user_date_idx').on(table.userId, table.date)],
);

export const sleepLogs = pgTable('sleep_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  bedtime: text('bedtime').notNull().default('22:30'),
  wakeTime: text('wake_time').notNull().default('07:00'),
  durationMinutes: integer('duration_minutes').notNull().default(510),
  quality: integer('quality').notNull().default(4), // 1..5
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workouts = pgTable('workouts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  title: text('title').notNull(),
  type: text('type').notNull().default('Walking'), // Yoga | Pilates | Running | Strength | Walking | Stretch | Cycling
  durationMinutes: integer('duration_minutes').notNull().default(30),
  intensity: text('intensity').notNull().default('moderate'), // gentle | moderate | vigorous
  notes: text('notes').notNull().default(''),
  completed: boolean('completed').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const meals = pgTable('meals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  slot: text('slot').notNull().default('Breakfast'), // Breakfast | Lunch | Dinner | Snack
  name: text('name').notNull(),
  calories: integer('calories').notNull().default(0),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const groceryItems = pgTable('grocery_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Produce'),
  checked: boolean('checked').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  title: text('title').notNull(),
  amountCents: integer('amount_cents').notNull(),
  type: text('type').notNull().default('expense'), // income | expense
  category: text('category').notNull().default('Living'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const budgets = pgTable(
  'budgets',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    category: text('category').notNull(),
    limitCents: integer('limit_cents').notNull().default(0),
  },
  (table) => [uniqueIndex('budgets_user_category_idx').on(table.userId, table.category)],
);

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  folder: text('folder').notNull().default('Personal'),
  kind: text('kind').notNull().default('note'), // note | list
  content: text('content').notNull().default(''),
  checklistJson: text('checklist_json').notNull().default('[]'), // JSON [{id, text, done}]
  pinned: boolean('pinned').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const focusSessions = pgTable('focus_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  minutes: integer('minutes').notNull().default(25),
  label: text('label').notNull().default('Deep focus'),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

// ===== My Ibadah — عباداتي =====
export const ibadahSettings = pgTable('ibadah_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull()
    .unique(),
  city: text('city').notNull().default(''),
  country: text('country').notNull().default(''),
  latitude: text('latitude').notNull().default(''),
  longitude: text('longitude').notNull().default(''),
  calculationMethod: integer('calculation_method').notNull().default(5),
  dailyQuranGoalPages: integer('daily_quran_goal_pages').notNull().default(4),
  dailyQuranGoalMinutes: integer('daily_quran_goal_minutes').notNull().default(15),
  reminderEnabled: boolean('reminder_enabled').notNull().default(false),
  reminderMinutesBefore: integer('reminder_minutes_before').notNull().default(10),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const prayerLogs = pgTable(
  'prayer_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    date: text('date').notNull(),
    prayerKey: text('prayer_key').notNull(), // fajr | dhuhr | asr | maghrib | isha
    completed: boolean('completed').notNull().default(false),
    onTime: boolean('on_time').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('prayer_logs_user_date_key_idx').on(table.userId, table.date, table.prayerKey)],
);

export const quranReadings = pgTable('quran_readings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  date: text('date').notNull(),
  surahNumber: integer('surah_number').notNull().default(1),
  surahName: text('surah_name').notNull().default('Al-Fatihah'),
  ayahFrom: integer('ayah_from').notNull().default(1),
  ayahTo: integer('ayah_to').notNull().default(7),
  juz: integer('juz').notNull().default(1),
  pageFrom: integer('page_from').notNull().default(1),
  pageTo: integer('page_to').notNull().default(1),
  pagesRead: integer('pages_read').notNull().default(1),
  minutes: integer('minutes').notNull().default(10),
  reflection: text('reflection').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const quranBookmarks = pgTable('quran_bookmarks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  surahNumber: integer('surah_number').notNull().default(1),
  surahName: text('surah_name').notNull().default('Al-Fatihah'),
  ayah: integer('ayah').notNull().default(1),
  juz: integer('juz').notNull().default(1),
  page: integer('page').notNull().default(1),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adhkarLogs = pgTable(
  'adhkar_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    date: text('date').notNull(),
    dhikrId: text('dhikr_id').notNull(),
    category: text('category').notNull().default('morning'), // morning | evening | after_prayer | sleep | daily_dua
    count: integer('count').notNull().default(0),
    completed: boolean('completed').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('adhkar_logs_user_date_dhikr_idx').on(table.userId, table.date, table.dhikrId)],
);

export const adhkarFavorites = pgTable(
  'adhkar_favorites',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    dhikrId: text('dhikr_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('adhkar_favorites_user_dhikr_idx').on(table.userId, table.dhikrId)],
);

export const personalDuas = pgTable('personal_duas', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, {onDelete: 'cascade'})
    .notNull(),
  title: text('title').notNull(),
  arabicText: text('arabic_text').notNull().default(''),
  translation: text('translation').notNull().default(''),
  category: text('category').notNull().default('Personal'),
  isFavorite: boolean('is_favorite').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ibadahReflections = pgTable(
  'ibadah_reflections',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, {onDelete: 'cascade'})
      .notNull(),
    date: text('date').notNull(),
    content: text('content').notNull().default(''),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('ibadah_reflections_user_date_idx').on(table.userId, table.date)],
);

