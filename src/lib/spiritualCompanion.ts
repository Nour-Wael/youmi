import type {
  CompanionNotificationSettings,
  Habit,
  IbadahSettings,
  LeadTimeMinutes,
  NotificationLanguage,
  PrayerKey,
  PrayerTimesResponse,
} from '../types/planner.ts';

export interface MotivationalMessage {
  id: string;
  ar: string;
  en: string;
  window: 'morning' | 'afternoon' | 'evening' | 'any';
}

export interface CityPreset {
  city: string;
  country: string;
  labelEn: string;
  labelAr: string;
  suggestedMethod: number;
  timezone: string;
}

export const QUICK_CITY_PRESETS: CityPreset[] = [
  {city: 'Cairo', country: 'Egypt', labelEn: 'Cairo', labelAr: 'القاهرة', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Alexandria', country: 'Egypt', labelEn: 'Alexandria', labelAr: 'الإسكندرية', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Giza', country: 'Egypt', labelEn: 'Giza', labelAr: 'الجيزة', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Mansoura', country: 'Egypt', labelEn: 'Mansoura', labelAr: 'المنصورة', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Tanta', country: 'Egypt', labelEn: 'Tanta', labelAr: 'طنطا', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Aswan', country: 'Egypt', labelEn: 'Aswan', labelAr: 'أسوان', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Luxor', country: 'Egypt', labelEn: 'Luxor', labelAr: 'الأقصر', suggestedMethod: 5, timezone: 'Africa/Cairo'},
  {city: 'Makkah', country: 'Saudi Arabia', labelEn: 'Makkah', labelAr: 'مكة المكرمة', suggestedMethod: 4, timezone: 'Asia/Riyadh'},
  {city: 'Madinah', country: 'Saudi Arabia', labelEn: 'Madinah', labelAr: 'المدينة المنورة', suggestedMethod: 4, timezone: 'Asia/Riyadh'},
  {city: 'Riyadh', country: 'Saudi Arabia', labelEn: 'Riyadh', labelAr: 'الرياض', suggestedMethod: 4, timezone: 'Asia/Riyadh'},
  {city: 'Jeddah', country: 'Saudi Arabia', labelEn: 'Jeddah', labelAr: 'جدة', suggestedMethod: 4, timezone: 'Asia/Riyadh'},
  {city: 'Dubai', country: 'UAE', labelEn: 'Dubai', labelAr: 'دبي', suggestedMethod: 8, timezone: 'Asia/Dubai'},
  {city: 'Amman', country: 'Jordan', labelEn: 'Amman', labelAr: 'عمّان', suggestedMethod: 3, timezone: 'Asia/Amman'},
  {city: 'Kuwait City', country: 'Kuwait', labelEn: 'Kuwait', labelAr: 'الكويت', suggestedMethod: 8, timezone: 'Asia/Kuwait'},
  {city: 'Doha', country: 'Qatar', labelEn: 'Doha', labelAr: 'الدوحة', suggestedMethod: 8, timezone: 'Asia/Qatar'},
  {city: 'Casablanca', country: 'Morocco', labelEn: 'Casablanca', labelAr: 'الدار البيضاء', suggestedMethod: 3, timezone: 'Africa/Casablanca'},
  {city: 'Istanbul', country: 'Turkey', labelEn: 'Istanbul', labelAr: 'إسطنبول', suggestedMethod: 13, timezone: 'Europe/Istanbul'},
  {city: 'London', country: 'United Kingdom', labelEn: 'London', labelAr: 'لندن', suggestedMethod: 3, timezone: 'Europe/London'},
  {city: 'Toronto', country: 'Canada', labelEn: 'Toronto', labelAr: 'تورونتو', suggestedMethod: 2, timezone: 'America/Toronto'},
  {city: 'New York', country: 'United States', labelEn: 'New York', labelAr: 'نيويورك', suggestedMethod: 2, timezone: 'America/New_York'},
];

export const WEEKDAY_OPTIONS: Array<{day: number; en: string; ar: string; shortEn: string; shortAr: string}> = [
  {day: 6, en: 'Sat', ar: 'السبت', shortEn: 'Sa', shortAr: 'سبت'},
  {day: 0, en: 'Sun', ar: 'الأحد', shortEn: 'Su', shortAr: 'أحد'},
  {day: 1, en: 'Mon', ar: 'الاثنين', shortEn: 'Mo', shortAr: 'إثن'},
  {day: 2, en: 'Tue', ar: 'الثلاثاء', shortEn: 'Tu', shortAr: 'ثلا'},
  {day: 3, en: 'Wed', ar: 'الأربعاء', shortEn: 'We', shortAr: 'أرب'},
  {day: 4, en: 'Thu', ar: 'الخميس', shortEn: 'Th', shortAr: 'خمي'},
  {day: 5, en: 'Fri', ar: 'الجمعة', shortEn: 'Fr', shortAr: 'جمع'},
];

// Warm, calming, non-guilt bilingual motivational library (personal encouragement — NOT religious texts)
export const MOTIVATIONAL_MESSAGES: MotivationalMessage[] = [
  {
    id: 'mot_01',
    ar: 'خطوة صغيرة كل يوم بتفرق.',
    en: 'A small step every single day truly adds up.',
    window: 'any',
  },
  {
    id: 'mot_02',
    ar: 'أنتِ بتعملي أحسن ما عندك، وده كفاية.',
    en: 'You are doing your best right now, and that is enough.',
    window: 'any',
  },
  {
    id: 'mot_03',
    ar: 'خدي نفس عميق وابدئي من جديد.',
    en: 'Take a gentle breath and begin again whenever you need.',
    window: 'any',
  },
  {
    id: 'mot_04',
    ar: 'تقدّمكِ مهم، حتى لو كان بطيئًا.',
    en: "Your progress matters, even when it's slow.",
    window: 'any',
  },
  {
    id: 'mot_05',
    ar: 'صباحكِ هادئ ومليء بالطمأنينة.. ابدئي بأصغر شيء تحبينه.',
    en: 'Good morning — begin softly with one small thing that brings peace.',
    window: 'morning',
  },
  {
    id: 'mot_06',
    ar: 'ليس مطلوبًا منكِ أن تُنجزي كل شيء اليوم، يكفي خطوة واحدة صادقة.',
    en: "You don't need to finish everything today. One gentle, honest step is plenty.",
    window: 'morning',
  },
  {
    id: 'mot_07',
    ar: 'النية الطيبة تبارك يومكِ وتمنح قلبكِ خفة.',
    en: 'A sincere intention softens the rhythm of your whole day.',
    window: 'morning',
  },
  {
    id: 'mot_08',
    ar: 'أشرقت شمس يوم جديد؛ فرصة لطيفة لتكوني أرحم بنفسكِ.',
    en: 'A new morning is a quiet invitation to be kinder to yourself.',
    window: 'morning',
  },
  {
    id: 'mot_09',
    ar: 'وقفة صغيرة في منتصف اليوم تعيد لكِ صفاءكِ وطاقتكِ.',
    en: 'A quiet midday pause can restore more clarity than pushing harder.',
    window: 'afternoon',
  },
  {
    id: 'mot_10',
    ar: 'اشربي كوب ماء، أرخي كتفيكِ، وأكملي بهدوء.',
    en: 'Sip some water, soften your shoulders, and keep going calmly.',
    window: 'afternoon',
  },
  {
    id: 'mot_11',
    ar: 'الأشياء الجميلة تُبنى بلطف واستمرارية، لا بالضغط.',
    en: 'Beautiful routines grow through gentleness and consistency, not pressure.',
    window: 'afternoon',
  },
  {
    id: 'mot_12',
    ar: 'كل جهد صغير تبذلينه الآن يصنع فرقًا ستفرحين به قريبًا.',
    en: 'Every quiet effort you make today is shaping a calmer tomorrow.',
    window: 'afternoon',
  },
  {
    id: 'mot_13',
    ar: 'مساءكِ راحة وسكينة.. يكفي ما استطعتِ فعله اليوم.',
    en: 'Rest gently this evening — what you managed today is already enough.',
    window: 'evening',
  },
  {
    id: 'mot_14',
    ar: 'ضعي قلق اليوم جانبًا، فغدًا يحمل فرصة جديدة ولطيفة.',
    en: 'Set today’s worries down gently; tomorrow arrives with fresh mercy.',
    window: 'evening',
  },
  {
    id: 'mot_15',
    ar: 'ابتسمي لنفسكِ قبل النوم، فقد عبرتِ يومًا آخر بلطف وصبر.',
    en: 'Give yourself credit before sleep — you carried today with grace.',
    window: 'evening',
  },
  {
    id: 'mot_16',
    ar: 'الهدوء الداخلي يبدأ حين تتوقفين عن مقارنة يومكِ بيوم غيركِ.',
    en: 'Inner calm grows when you honor your own pace.',
    window: 'evening',
  },
  {
    id: 'mot_17',
    ar: 'البدايات الهادئة تصنع استمرارية أجمل وأدوم.',
    en: 'Gentle beginnings create the steadier routines.',
    window: 'morning',
  },
  {
    id: 'mot_18',
    ar: 'إذا شعرتِ بالتعب، فالراحة جزء من التقدم وليست توقفًا.',
    en: 'When you feel tired, resting is part of the journey — not falling behind.',
    window: 'afternoon',
  },
  {
    id: 'mot_19',
    ar: 'قلبكِ يستحق الرفق كما ترفقين بمن تحبين.',
    en: 'Offer your own heart the same kindness you give to those you love.',
    window: 'any',
  },
  {
    id: 'mot_20',
    ar: 'لا تستصغري عادة صغيرة تحافظين عليها بمحبة.',
    en: 'Never underestimate a tiny habit practiced with warmth.',
    window: 'any',
  },
  {
    id: 'mot_21',
    ar: 'أنتِ تنمين في صمت تمامًا كالزهور في الصباح.',
    en: 'You are growing quietly, just like flowers opening in the morning light.',
    window: 'morning',
  },
  {
    id: 'mot_22',
    ar: 'التوازن أجمل من الكمال.. اختاري الطمأنينة اليوم.',
    en: 'Balance feels gentler than perfection — choose peace today.',
    window: 'any',
  },
  {
    id: 'mot_23',
    ar: 'دقائق بسيطة من الذكر والهدوء تعيد ترتيب يومكِ كله.',
    en: 'A few quiet minutes of remembrance can soften the entire day.',
    window: 'evening',
  },
  {
    id: 'mot_24',
    ar: 'كل محاولة جديدة دليل على صدق نيتكِ وجمال قلبكِ.',
    en: 'Every fresh try shows the care and sincerity in your heart.',
    window: 'any',
  },
];

export const HABIT_COMPLETE_MESSAGES: Array<{ar: string; en: string}> = [
  {ar: 'أحسنتِ! خطوة جميلة تضاف ليومكِ.', en: 'Lovely! Another gentle step added to your day.'},
  {ar: 'فخورة بثباتكِ اليوم، حتى في الخطوات الصغيرة.', en: 'So proud of your steady care today.'},
  {ar: 'زهرة جديدة تتفتح في بستانكِ — بارك الله في خطواتكِ.', en: 'A new petal bloomed in your orchard — well done.'},
  {ar: 'أنتِ تبنين عادة جميلة بكل لطف واستمرار.', en: 'You are building something peaceful, one small day at a time.'},
];

export const HABIT_MISSED_MESSAGES: Array<{ar: string; en: string}> = [
  {ar: 'لا بأس إن فاتكِ اليوم، كل لحظة بداية لطيفة جديدة.', en: 'It’s completely okay to miss a moment — you can begin softly anytime.'},
  {ar: 'الرفق بالنفس يساعدكِ على الاستمرار أكثر من القسوة.', en: 'Kindness carries your habits further than pressure ever could.'},
  {ar: 'خذي وقتكِ، ومتى ما أصبحتِ مستعدة خطوة صغيرة تكفي.', en: 'Whenever you feel ready, even one tiny minute counts.'},
];

export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
}

export function getLocalDateInTimezone(timezone: string, now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to browser local date
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeInTimezone(timezone: string, now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${hh === '24' ? '00' : hh}:${mm}`;
  } catch {
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
}

export function getDayOfWeekInTimezone(timezone: string, now = new Date()): number {
  try {
    const weekday = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
    }).format(now);
    const map: Record<string, number> = {Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6};
    return map[weekday] ?? now.getDay();
  } catch {
    return now.getDay();
  }
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

export function isWithinQuietHours(timeHHMM: string, startHHMM: string, endHHMM: string): boolean {
  const cur = parseTimeToMinutes(timeHHMM);
  const start = parseTimeToMinutes(startHHMM);
  const end = parseTimeToMinutes(endHHMM);
  if (cur === null || start === null || end === null) return false;
  if (start === end) return false;
  // Overnight quiet hours (e.g. 22:30 -> 05:30)
  if (start > end) {
    return cur >= start || cur < end;
  }
  return cur >= start && cur < end;
}

export function getDefaultSelectedDaysForFrequency(frequency: Habit['frequency']): number[] {
  if (frequency === 'weekdays') return [0, 1, 2, 3, 4]; // Sun-Thu (common default in Egypt/MENA)
  if (frequency === 'weekends') return [5, 6]; // Fri-Sat
  if (frequency === 'weekly') return [5]; // Friday
  return [0, 1, 2, 3, 4, 5, 6];
}

export function createDefaultCompanionSettings(fallbackIbadah?: IbadahSettings): CompanionNotificationSettings {
  const leadRaw = fallbackIbadah?.reminderMinutesBefore ?? 10;
  const normalizedLead: LeadTimeMinutes =
    leadRaw === 0 || leadRaw === 5 || leadRaw === 10 || leadRaw === 15 ? leadRaw : 10;
  const prayersOn = Boolean(fallbackIbadah?.reminderEnabled);

  return {
    masterEnabled: prayersOn,
    timezone: detectBrowserTimezone(),
    prayerEnabled: prayersOn,
    prayerToggles: {
      fajr: true,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
    },
    prayerMinutesBefore: normalizedLead,
    prayerSilent: false,
    adhkarEnabled: true,
    morningAdhkarEnabled: true,
    morningAdhkarTime: '06:30',
    eveningAdhkarEnabled: true,
    eveningAdhkarTime: '17:30',
    habitsEnabled: true,
    habitEncourageOnComplete: true,
    habitGentleMissedReminder: true,
    habitOverrides: {},
    taskRemindersEnabled: true,
    soundEnabled: true,
    soundId: 'soft-chime',
    soundVolume: 0.65,
    preferredName: '',
    personalizeNotifications: true,
    notificationLanguage: undefined,
    motivationEnabled: true,
    motivationFrequency: 'once',
    motivationWindows: {
      morning: true,
      afternoon: false,
      evening: false,
    },
    quietHoursEnabled: true,
    quietHoursStart: '22:30',
    quietHoursEnd: '05:30',
    maxNotificationsPerDay: 8,
    seenMotivationIds: [],
    localDeviceToken: generateOpaqueDeviceToken(),
    updatedAt: new Date().toISOString(),
  };
}

export function generateOpaqueDeviceToken(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function makeLocationCacheKey(settings: Pick<IbadahSettings, 'city' | 'country' | 'latitude' | 'longitude' | 'calculationMethod'>): string {
  const lat = settings.latitude.trim();
  const lng = settings.longitude.trim();
  const city = settings.city.trim().toLowerCase();
  const country = settings.country.trim().toLowerCase();
  return `${lat && lng ? `geo:${lat},${lng}` : `city:${city}|${country}`}|m:${settings.calculationMethod}`;
}

export function pickNextMotivationalMessage(
  seenIds: string[],
  currentTimeHHMM: string,
  excludeId?: string,
): {message: MotivationalMessage; nextSeenIds: string[]} {
  const mins = parseTimeToMinutes(currentTimeHHMM) ?? 540;
  const activeWindow: MotivationalMessage['window'] =
    mins < 12 * 60 ? 'morning' : mins < 17 * 60 + 30 ? 'afternoon' : 'evening';

  const matchingWindow = MOTIVATIONAL_MESSAGES.filter(
    (m) => m.window === activeWindow || m.window === 'any',
  );
  const recentSet = new Set(seenIds.slice(-10));
  if (excludeId) recentSet.add(excludeId);

  let pool = matchingWindow.filter((m) => !recentSet.has(m.id));
  if (pool.length === 0) {
    pool = MOTIVATIONAL_MESSAGES.filter((m) => !recentSet.has(m.id));
  }
  if (pool.length === 0) {
    pool = matchingWindow.filter((m) => m.id !== excludeId);
  }
  if (pool.length === 0) {
    pool = MOTIVATIONAL_MESSAGES;
  }

  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const nextSeenIds = [...seenIds.filter((id) => id !== chosen.id), chosen.id].slice(-12);
  return {message: chosen, nextSeenIds};
}

export function pickRandomHabitEncouragement(kind: 'complete' | 'missed'): {ar: string; en: string} {
  const list = kind === 'complete' ? HABIT_COMPLETE_MESSAGES : HABIT_MISSED_MESSAGES;
  return list[Math.floor(Math.random() * list.length)];
}

export function getNextPrayerCountdown(
  prayerTimes: PrayerTimesResponse | null,
  timezone: string,
  now = new Date(),
): {prayerKey: PrayerKey; time: string; minutesRemaining: number; isTomorrow: boolean} | null {
  if (!prayerTimes) return null;
  const currentHHMM = getCurrentTimeInTimezone(timezone, now);
  const curMins = parseTimeToMinutes(currentHHMM);
  if (curMins === null) return null;

  const order: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const key of order) {
    const t = prayerTimes.timings[key];
    const pMins = t ? parseTimeToMinutes(t) : null;
    if (pMins !== null && pMins > curMins) {
      return {
        prayerKey: key,
        time: t,
        minutesRemaining: pMins - curMins,
        isTomorrow: false,
      };
    }
  }
  const fajrTime = prayerTimes.timings.fajr;
  const fajrMins = fajrTime ? parseTimeToMinutes(fajrTime) : null;
  if (fajrMins === null) return null;
  return {
    prayerKey: 'fajr',
    time: fajrTime,
    minutesRemaining: 24 * 60 - curMins + fajrMins,
    isTomorrow: true,
  };
}

export function formatMinutesCountdown(minutes: number, isAr: boolean): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (isAr) {
    if (h === 0) return `${m} د`;
    return m === 0 ? `${h} س` : `${h} س ${m} د`;
  }
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export interface NotificationSupportStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  needsIOSHomeScreen: boolean;
}

export function getNotificationSupportStatus(): NotificationSupportStatus {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      permission: 'unsupported',
      hasServiceWorker: false,
      hasPushManager: false,
      isIOS: false,
      isAndroid: false,
      isStandalone: false,
      needsIOSHomeScreen: false,
    };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIPadOS;
  const isAndroid = /android/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as {standalone?: boolean}).standalone === true;
  const hasServiceWorker = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;
  const hasNotification = 'Notification' in window;
  const needsIOSHomeScreen = isIOS && !isStandalone;
  const supported = hasNotification && !needsIOSHomeScreen;

  return {
    supported,
    permission: hasNotification ? Notification.permission : 'unsupported',
    hasServiceWorker,
    hasPushManager,
    isIOS,
    isAndroid,
    isStandalone,
    needsIOSHomeScreen,
  };
}

export type NotificationCategoryKind =
  | 'morning_greeting'
  | 'morning_adhkar'
  | 'evening_adhkar'
  | 'prayer'
  | 'habit'
  | 'motivation'
  | 'task';

export function cleanPreferredName(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
}

/**
 * Resolves a strict single language ('ar' or 'en') for a notification.
 */
export function resolveNotificationLanguage(
  preference: NotificationLanguage | undefined,
  appMode: 'ar' | 'en',
): NotificationLanguage {
  if (preference === 'ar' || preference === 'en') return preference;
  return appMode === 'ar' ? 'ar' : 'en';
}

interface SingleLangTemplate {
  withName: string;
  neutral: string;
}

const NOTIFICATION_TEMPLATES: Record<NotificationLanguage, Record<NotificationCategoryKind, SingleLangTemplate[]>> = {
  ar: {
    morning_greeting: [
      {
        withName: 'صباح الخير يا {name}، نتمنى لك يومًا جميلًا 🌸',
        neutral: 'صباح الخير، نتمنى لك يومًا جميلًا 🌸',
      },
    ],
    morning_adhkar: [
      {
        withName: 'يا {name}، متنسيش أذكار الصباح 🤍',
        neutral: 'متنسيش أذكار الصباح 🤍',
      },
    ],
    evening_adhkar: [
      {
        withName: 'يا {name}، حان وقت أذكار المساء لسكينة قلبك 🌙',
        neutral: 'حان وقت أذكار المساء لسكينة قلبك 🌙',
      },
    ],
    prayer: [
      {
        withName: 'حان وقت الصلاة يا {name}، ربنا يتقبل منك.',
        neutral: 'حان وقت الصلاة، ربنا يتقبل منك.',
      },
    ],
    habit: [
      {
        withName: 'خطوة صغيرة يا {name}، بتقربك من هدفك!',
        neutral: 'خطوة صغيرة كل يوم بتقربك من هدفك!',
      },
    ],
    motivation: [
      {
        withName: 'يا {name}، خدي استراحة صغيرة واهتمي بنفسك.',
        neutral: 'خدي استراحة صغيرة واهتمي بنفسك.',
      },
      {
        withName: 'أنتِ بتعملي أحسن ما عندك يا {name}، وده كفاية.',
        neutral: 'أنتِ بتعملي أحسن ما عندك، وده كفاية.',
      },
    ],
    task: [
      {
        withName: 'تذكير لطيف بمهمتك يا {name}، خديها خطوة بخطوة.',
        neutral: 'تذكير لطيف بمهمتك، خديها خطوة بخطوة.',
      },
    ],
  },
  en: {
    morning_greeting: [
      {
        withName: 'Good morning, {name}! Have a lovely day ☀️',
        neutral: 'Good morning! Have a lovely day ☀️',
      },
    ],
    morning_adhkar: [
      {
        withName: 'A quiet moment for Morning Adhkar, {name} 🤍',
        neutral: 'A quiet moment for Morning Adhkar 🤍',
      },
    ],
    evening_adhkar: [
      {
        withName: 'Time to unwind with Evening Adhkar, {name} 🌙',
        neutral: 'Time to unwind with Evening Adhkar 🌙',
      },
    ],
    prayer: [
      {
        withName: 'It is time for prayer, {name}. May it bring you peace.',
        neutral: 'It is time for prayer. May it bring you peace.',
      },
    ],
    habit: [
      {
        withName: "You've got this, {name}! Keep going.",
        neutral: "You've got this! One small step at a time.",
      },
    ],
    motivation: [
      {
        withName: 'A gentle reminder for you, {name} 💗',
        neutral: 'A gentle reminder to pause and care for yourself 💗',
      },
      {
        withName: "Your progress matters, {name}, even when it's slow.",
        neutral: "Your progress matters, even when it's slow.",
      },
    ],
    task: [
      {
        withName: 'A calm nudge for your task, {name}.',
        neutral: 'A calm nudge for your task.',
      },
    ],
  },
};

const NOTIFICATION_TITLES: Record<NotificationLanguage, Record<NotificationCategoryKind, string>> = {
  ar: {
    morning_greeting: 'روح يومي',
    morning_adhkar: 'أذكار الصباح',
    evening_adhkar: 'أذكار المساء',
    prayer: 'موعد الصلاة',
    habit: 'تذكير لطيف',
    motivation: 'رسالة لكِ',
    task: 'تذكير بالمهمة',
  },
  en: {
    morning_greeting: 'YOUMI',
    morning_adhkar: 'Morning Adhkar',
    evening_adhkar: 'Evening Adhkar',
    prayer: 'Prayer Time',
    habit: 'Habit Reminder',
    motivation: 'Gentle Note',
    task: 'Task Reminder',
  },
};

/**
 * Builds a single-language (never mixed) notification title and body.
 * Uses the saved local name naturally and occasionally (or always when forceIncludeName is true for previews).
 * Never outputs raw `{name}` placeholders or awkward punctuation.
 */
export function buildPersonalizedNotification(options: {
  category: NotificationCategoryKind;
  lang: NotificationLanguage;
  preferredName?: string;
  personalizeEnabled: boolean;
  occurrenceIndex?: number;
  forceIncludeName?: boolean;
}): {title: string; body: string; dir: 'rtl' | 'ltr'; lang: NotificationLanguage; usedName: boolean} {
  const {category, lang, personalizeEnabled, occurrenceIndex = 0, forceIncludeName = false} = options;
  const safeName = cleanPreferredName(options.preferredName ?? '');
  const list = NOTIFICATION_TEMPLATES[lang][category];
  const tpl = list[Math.abs(occurrenceIndex) % list.length];
  // Use the name naturally on ~half of automated notifications so it never feels repetitive
  const occasionallyUse = occurrenceIndex % 2 === 0;
  const usedName = Boolean(safeName && personalizeEnabled && (forceIncludeName || occasionallyUse));
  const body = usedName ? tpl.withName.replaceAll('{name}', safeName) : tpl.neutral;

  return {
    title: NOTIFICATION_TITLES[lang][category],
    body,
    dir: lang === 'ar' ? 'rtl' : 'ltr',
    lang,
    usedName,
  };
}

export async function sendLocalPreviewNotification(options: {
  title: string;
  body: string;
  dir?: 'rtl' | 'ltr';
  lang?: string;
  url?: string;
  silent?: boolean;
}): Promise<{ok: boolean; reason?: string}> {
  const status = getNotificationSupportStatus();
  if (status.needsIOSHomeScreen) {
    return {ok: false, reason: 'ios_install_required'};
  }
  if (!('Notification' in window)) {
    return {ok: false, reason: 'unsupported'};
  }
  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {ok: false, reason: 'denied'};
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(options.title, {
          body: options.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          dir: options.dir ?? 'auto',
          lang: options.lang,
          silent: options.silent ?? false,
          tag: 'youmi-companion-preview',
          data: {url: options.url ?? '/?section=companion&tab=adhkar&adhkar=morning'},
        });
        return {ok: true};
      }
    }
    new Notification(options.title, {
      body: options.body,
      icon: '/pwa-192x192.png',
      dir: options.dir ?? 'auto',
      lang: options.lang,
      silent: options.silent ?? false,
      tag: 'youmi-companion-preview',
    });
    return {ok: true};
  } catch {
    return {ok: false, reason: 'error'};
  }
}
