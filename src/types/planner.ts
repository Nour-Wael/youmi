export type NavSection =
  | 'today'
  | 'calendar'
  | 'habits'
  | 'journal'
  | 'ibadah'
  | 'companion'
  | 'ramadan'
  | 'goals'
  | 'wellness'
  | 'fitness'
  | 'nutrition'
  | 'finance'
  | 'notes'
  | 'settings';

export type LanguageMode = 'ar' | 'en';
export type ThemeMode = 'morning' | 'night' | 'auto';
export type TimeOfDay = 'dawn' | 'morning' | 'afternoon' | 'sunset' | 'night';
export type FlowerType =
  | 'cherry'
  | 'lavender'
  | 'chamomile'
  | 'lotus'
  | 'sunflower'
  | 'rose'
  | 'tulip'
  | 'daisy';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
}

export interface Preferences {
  id: number;
  userId: number;
  greetingName: string;
  themeMode: ThemeMode;
  timeOverride: 'auto' | TimeOfDay;
  waterGoalMl: number;
  glassSizeMl: number;
  atmosphereLabel: string;
  languageMode: LanguageMode;
  hasSeeded: boolean;
}

export interface PlannerTask {
  id: number;
  title: string;
  date: string;
  time: string;
  durationMinutes: number;
  priority: 'low' | 'medium' | 'high';
  category: string;
  notes: string;
  completed: boolean;
}

export interface PlannerEvent {
  id: number;
  title: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  category: string;
  description: string;
}

export interface WaterLog {
  id: number;
  date: string;
  amountMl: number;
  glasses: number;
}

export interface Habit {
  id: number;
  name: string;
  flowerType: FlowerType;
  color: string;
  frequency: 'daily' | 'weekdays' | 'weekends' | 'weekly';
  selectedDays?: number[]; // 0 = Sun ... 6 = Sat
  reminderTime: string;
  description: string;
  category?: 'general' | 'ibadah';
  createdAt: string;
}

export interface HabitLog {
  id: number;
  habitId: number;
  date: string;
}

export interface JournalEntry {
  id: number;
  date: string;
  title: string;
  mood: 'radiant' | 'joyful' | 'calm' | 'reflective' | 'tired' | 'tender';
  prompt: string;
  content: string;
  gratitude: string[];
  photoUrl: string;
  createdAt: string;
}

export type NotebookCoverStyle = 'daily' | 'memories' | 'study' | 'travel' | 'ideas' | 'gratitude';
export type PaperStyle = 'blank' | 'lined' | 'dotted' | 'grid';
export type PaperTint = 'cream' | 'ivory' | 'lavender' | 'blush' | 'sage' | 'peach' | 'night';
export type PageBorderStyle = 'none' | 'dashed' | 'botanical' | 'stitch' | 'double';
export type PhotoFrameStyle = 'none' | 'white' | 'polaroid' | 'rounded' | 'scallop' | 'tape';

export type ScrapbookElementType =
  | 'text'
  | 'heading'
  | 'photo'
  | 'sticker'
  | 'washi'
  | 'sticky'
  | 'scrap'
  | 'label';

export interface ScrapbookElement {
  id: string;
  type: ScrapbookElementType;
  x: number; // % of page width (0..100)
  y: number; // % of page height (0..100)
  width: number; // % of page width
  height?: number; // % of page height (used for photo/washi/sticky/scrap)
  rotation: number; // degrees
  zIndex: number;
  opacity?: number;
  // Text / heading / sticky / label
  content?: string;
  contentHtml?: string;
  fontFamily?: string; // legacy 'sans'|'hand'|'serif' or font key (e.g. 'quicksand','tajawal','amiri','thmanyah'...)
  fontSize?: number; // logical px scaled cleanly
  fontWeight?: 400 | 500 | 600 | 700;
  lineHeight?: number; // e.g. 1.1..2.4
  letterSpacing?: number; // em/px subtle adjustment
  textDir?: 'auto' | 'rtl' | 'ltr';
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right' | 'justify';
  isBulletList?: boolean;
  bgColor?: string;
  // Photo
  src?: string;
  caption?: string;
  frameStyle?: PhotoFrameStyle;
  cropX?: number; // object-position X %
  cropY?: number; // object-position Y %
  cropZoom?: number; // 1..2.4
  // Sticker / washi / scrap
  stickerId?: string;
  patternId?: string;
  labelText?: string;
  tintColor?: string;
}

export interface JournalPage {
  id: number;
  notebookId: number;
  pageOrder: number;
  title: string;
  date: string;
  mood: string;
  paperStyle: PaperStyle;
  paperTint: PaperTint;
  borderStyle: PageBorderStyle;
  templateId: string;
  elements: ScrapbookElement[];
  createdAt: string;
  updatedAt: string;
}

export type CoverPattern =
  | 'none'
  | 'dots'
  | 'grid'
  | 'stripes'
  | 'gingham'
  | 'floral'
  | 'linen'
  | 'stars'
  | 'hearts'
  | 'paper';

export type CoverBorderStyle =
  | 'none'
  | 'thin'
  | 'double'
  | 'stitch'
  | 'botanical'
  | 'scallop';

export interface CoverDesign {
  backgroundColor: string;
  gradient?: string;
  pattern?: CoverPattern;
  textureImage?: string;
  photoFit?: 'cover' | 'contain';
  photoOpacity?: number;
  photoCropX?: number;
  photoCropY?: number;
  photoZoom?: number;
  borderStyle?: CoverBorderStyle;
  borderColor?: string;
  spineColor?: string;
  elements: ScrapbookElement[];
  updatedAt?: string;
}

export interface JournalNotebook {
  id: number;
  title: string;
  description: string;
  coverStyle: NotebookCoverStyle;
  coverColor: string;
  ribbonColor: string;
  frontCover?: CoverDesign;
  backCover?: CoverDesign;
  createdAt: string;
  updatedAt: string;
  pageCount: number;
}

export interface GoalMilestone {
  id: number;
  goalId: number;
  title: string;
  completed: boolean;
}

export interface Goal {
  id: number;
  title: string;
  category: string;
  targetDate: string;
  description: string;
  color: string;
  milestones: GoalMilestone[];
}

export interface VisionItem {
  id: number;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
  surfaceTone: 'lavender' | 'blush' | 'sage' | 'cream';
}

export interface WellnessLog {
  id: number;
  date: string;
  energy: number;
  stress: number;
  calm: number;
  selfCare: string[];
  reflection: string;
}

export interface SleepLog {
  id: number;
  date: string;
  bedtime: string;
  wakeTime: string;
  durationMinutes: number;
  quality: number;
  notes: string;
}

export interface Workout {
  id: number;
  date: string;
  title: string;
  type: string;
  durationMinutes: number;
  intensity: 'gentle' | 'moderate' | 'vigorous';
  notes: string;
  completed: boolean;
}

export interface Meal {
  id: number;
  date: string;
  slot: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
  name: string;
  calories: number;
  notes: string;
}

export interface GroceryItem {
  id: number;
  name: string;
  category: string;
  checked: boolean;
}

export interface Transaction {
  id: number;
  date: string;
  title: string;
  amountCents: number;
  type: 'income' | 'expense';
  category: string;
  notes: string;
}

export interface Budget {
  id: number;
  category: string;
  limitCents: number;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PersonalNote {
  id: number;
  title: string;
  folder: string;
  kind: 'note' | 'list';
  content: string;
  checklist: ChecklistItem[];
  pinned: boolean;
  updatedAt: string;
}

export interface FocusSession {
  id: number;
  date: string;
  minutes: number;
  label: string;
  completedAt: string;
}

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type AdhkarCategory = 'morning' | 'evening' | 'after_prayer' | 'sleep' | 'daily_dua';

export interface IbadahSettings {
  id: number;
  userId: number;
  city: string;
  country: string;
  latitude: string;
  longitude: string;
  calculationMethod: number;
  dailyQuranGoalPages: number;
  dailyQuranGoalMinutes: number;
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
}

export interface PrayerLog {
  id: number;
  date: string;
  prayerKey: PrayerKey;
  completed: boolean;
  onTime: boolean;
}

export interface QuranReading {
  id: number;
  date: string;
  surahNumber: number;
  surahName: string;
  ayahFrom: number;
  ayahTo: number;
  juz: number;
  pageFrom: number;
  pageTo: number;
  pagesRead: number;
  minutes: number;
  reflection: string;
  createdAt: string;
}

export interface QuranBookmark {
  id: number;
  surahNumber: number;
  surahName: string;
  ayah: number;
  juz: number;
  page: number;
  note: string;
  createdAt: string;
}

export interface AdhkarLog {
  id: number;
  date: string;
  dhikrId: string;
  category: AdhkarCategory;
  count: number;
  completed: boolean;
}

export interface PersonalDua {
  id: number;
  title: string;
  arabicText: string;
  translation: string;
  category: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IbadahReflection {
  id: number;
  date: string;
  content: string;
  updatedAt: string;
}

export interface PrayerTimesResponse {
  date: string;
  readableDate: string;
  hijriDate: string;
  timezone: string;
  methodName: string;
  locationLabel: string;
  timings: Record<PrayerKey, string> & {sunrise?: string};
}

export interface BootstrapPayload {
  user: UserProfile;
  preferences: Preferences;
  tasks: PlannerTask[];
  events: PlannerEvent[];
  waterLogs: WaterLog[];
  habits: Habit[];
  habitLogs: HabitLog[];
  journalEntries: JournalEntry[];
  journalNotebooks: JournalNotebook[];
  journalPages: JournalPage[];
  goals: Goal[];
  visionItems: VisionItem[];
  wellnessLogs: WellnessLog[];
  sleepLogs: SleepLog[];
  workouts: Workout[];
  meals: Meal[];
  groceryItems: GroceryItem[];
  transactions: Transaction[];
  budgets: Budget[];
  notes: PersonalNote[];
  focusSessions: FocusSession[];
  ibadahSettings: IbadahSettings;
  prayerLogs: PrayerLog[];
  quranReadings: QuranReading[];
  quranBookmarks: QuranBookmark[];
  adhkarLogs: AdhkarLog[];
  adhkarFavorites: string[];
  personalDuas: PersonalDua[];
  ibadahReflections: IbadahReflection[];
}

export type CompanionTab = 'overview' | 'adhkar' | 'habits' | 'settings';
export type MotivationFrequency = 'off' | 'once' | 'twice' | 'three';
export type LeadTimeMinutes = 0 | 5 | 10 | 15;
export type NotificationSoundId = 'soft-chime' | 'gentle-bell' | 'sparkle-drop' | 'morning-dew';
export type NotificationLanguage = 'ar' | 'en';

export interface HabitReminderOverride {
  enabled: boolean;
  time?: string; // HH:MM
  selectedDays?: number[]; // 0 = Sun ... 6 = Sat
}

export interface CompanionNotificationSettings {
  masterEnabled: boolean;
  timezone: string;
  // Prayers
  prayerEnabled: boolean;
  prayerToggles: Record<PrayerKey, boolean>;
  prayerMinutesBefore: LeadTimeMinutes;
  prayerSilent?: boolean;
  // Adhkar
  adhkarEnabled: boolean;
  morningAdhkarEnabled: boolean;
  morningAdhkarTime: string; // HH:MM
  eveningAdhkarEnabled: boolean;
  eveningAdhkarTime: string; // HH:MM
  // Habits & Tasks
  habitsEnabled: boolean;
  habitEncourageOnComplete: boolean;
  habitGentleMissedReminder: boolean;
  habitOverrides: Record<number, HabitReminderOverride>;
  taskRemindersEnabled?: boolean;
  // Sound preferences (in-app / foreground preview; OS handles background Web Push sounds)
  soundEnabled?: boolean;
  soundId?: NotificationSoundId;
  soundVolume?: number; // 0.1 .. 1.0
  // Local-only personalization (NEVER sent to server or push subscriptions)
  preferredName?: string;
  personalizeNotifications?: boolean;
  notificationLanguage?: NotificationLanguage;
  // Motivation
  motivationEnabled: boolean;
  motivationFrequency: MotivationFrequency;
  motivationWindows: {
    morning: boolean;
    afternoon: boolean;
    evening: boolean;
  };
  // Anti-spam & Quiet hours
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:MM
  quietHoursEnd: string; // HH:MM
  maxNotificationsPerDay: number;
  // Local state & anti-repeat tracking
  seenMotivationIds: string[];
  lastDailyMessageId?: string;
  lastDailyMessageDate?: string;
  localDeviceToken?: string;
  updatedAt: string;
}

export interface CachedPrayerTimesRecord {
  date: string; // YYYY-MM-DD in selected timezone
  locationKey: string;
  timezone: string;
  prayerTimes: PrayerTimesResponse;
  fetchedAt: string;
}
