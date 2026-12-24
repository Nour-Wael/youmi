import type {FlowerType, HabitLog, TimeOfDay} from '../types/planner.ts';

export const HERO_SCENES: Record<
  TimeOfDay,
  {
    image: string;
    label: string;
    greeting: string;
    message: string;
    scrimClass: string;
    fallbackGradient: string;
  }
> = {
  dawn: {
    image: '/src/assets/images/storybook_dawn_full_1798052420321.jpg',
    label: 'Dawn',
    greeting: 'Early light',
    message: 'Begin gently — the whole day is still unfolding.',
    scrimClass: 'bg-gradient-to-t from-[#342640]/72 via-[#342640]/26 to-[#342640]/8',
    fallbackGradient: 'from-[#F5DDD2] via-[#EBE4F5] to-[#6B5A7A]',
  },
  morning: {
    image: '/src/assets/images/storybook_morning_1798052403032.jpg',
    label: 'Morning',
    greeting: 'Good morning',
    message: 'One quiet step at a time makes room for joy.',
    scrimClass: 'bg-gradient-to-t from-[#283329]/70 via-[#283329]/24 to-[#283329]/8',
    fallbackGradient: 'from-[#DCE9D6] via-[#FFF8F0] to-[#7B9974]',
  },
  afternoon: {
    image: '/src/assets/images/storybook_afternoon_full_1798052418806.jpg',
    label: 'Afternoon',
    greeting: 'Good afternoon',
    message: 'Pause for a slow breath and honor what you already did.',
    scrimClass: 'bg-gradient-to-t from-[#2C313A]/68 via-[#2C313A]/22 to-[#2C313A]/8',
    fallbackGradient: 'from-[#D6E6EE] via-[#E8EFE4] to-[#7B8FA3]',
  },
  sunset: {
    image: '/src/assets/images/storybook_sunset_full_1798052419783.jpg',
    label: 'Sunset',
    greeting: 'Good evening',
    message: 'Let the day soften into warmth and quiet pride.',
    scrimClass: 'bg-gradient-to-t from-[#35243A]/74 via-[#35243A]/28 to-[#35243A]/10',
    fallbackGradient: 'from-[#F3C9BA] via-[#E3D3EE] to-[#5B4968]',
  },
  night: {
    image: '/src/assets/images/storybook_night_full_1798052421841.jpg',
    label: 'Night',
    greeting: 'Rest well',
    message: 'Tomorrow can wait — tonight belongs to calm and rest.',
    scrimClass: 'bg-gradient-to-t from-[#1D1628]/78 via-[#1D1628]/32 to-[#1D1628]/14',
    fallbackGradient: 'from-[#3E3356] via-[#2D243E] to-[#1D1728]',
  },
};

export const FLOWER_CATALOG: Array<{
  type: FlowerType;
  label: string;
  defaultColor: string;
  treeName: string;
}> = [
  {type: 'cherry', label: 'Cherry Blossom', defaultColor: '#F0BAC4', treeName: 'Blossom Tree'},
  {type: 'lavender', label: 'Lavender', defaultColor: '#AE9AD6', treeName: 'Lavender Bush'},
  {type: 'chamomile', label: 'Chamomile', defaultColor: '#A6C49E', treeName: 'Meadow Tree'},
  {type: 'lotus', label: 'Lotus', defaultColor: '#E5A8BE', treeName: 'Lotus Pond'},
  {type: 'sunflower', label: 'Sunflower', defaultColor: '#EDD084', treeName: 'Golden Oak'},
  {type: 'rose', label: 'Rose', defaultColor: '#DC92A1', treeName: 'Rose Arbor'},
  {type: 'tulip', label: 'Tulip', defaultColor: '#EBB9A8', treeName: 'Spring Maple'},
  {type: 'daisy', label: 'Daisy', defaultColor: '#A5C2DC', treeName: 'Olive Tree'},
];

export const CATEGORY_COLORS: Record<string, {dot: string; text: string; bg: string}> = {
  Work: {dot: '#A995D1', text: 'text-[#6D559E] dark:text-[#CFC0F0]', bg: 'bg-[#EAE3F6]/70 dark:bg-[#3A304C]'},
  Personal: {dot: '#E6A5B8', text: 'text-[#9F5168] dark:text-[#F1C5D0]', bg: 'bg-[#FAE7EC]/75 dark:bg-[#443140]'},
  Wellness: {dot: '#8FB386', text: 'text-[#486B41] dark:text-[#B8CEB2]', bg: 'bg-[#E6EFE3]/80 dark:bg-[#2E3B35]'},
  Social: {dot: '#DFB17B', text: 'text-[#8C612F] dark:text-[#F0CFA5]', bg: 'bg-[#F8ECDC]/80 dark:bg-[#40342A]'},
  Finance: {dot: '#8AA7C9', text: 'text-[#426285] dark:text-[#B9D0EB]', bg: 'bg-[#E6EEF6]/80 dark:bg-[#2D3847]'},
  Growth: {dot: '#B49DD9', text: 'text-[#654E8D] dark:text-[#D1C2EA]', bg: 'bg-[#ECE6F7]/80 dark:bg-[#39304A]'},
};

export const JOURNAL_PROMPTS = [
  'What small moment brought a quiet sense of ease today?',
  'Which person, place, or tiny ritual made you feel supported?',
  'What can you gently set down before tomorrow begins?',
  'When did you feel most like yourself today?',
  'What gave you energy today, and what quietly drained it?',
  'Describe one ordinary detail worth remembering from this week.',
  'What kind words would you offer yourself right now?',
];

export function detectTimeOfDay(date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 7) return 'dawn';
  if (hour >= 7 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

export function isNightHour(date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 19 || hour < 6;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(iso: string, delta: number): string {
  const d = fromIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

export function formatLongDate(iso: string): string {
  return fromIsoDate(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  return fromIsoDate(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getWeekDates(anchorIso: string): string[] {
  const anchor = fromIsoDate(anchorIso);
  const day = anchor.getDay(); // 0=Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);
  return Array.from({length: 7}, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toIsoDate(d);
  });
}

export function getMonthGridDates(year: number, monthIndex: number): Array<{iso: string; inMonth: boolean}> {
  const first = new Date(year, monthIndex, 1, 12, 0, 0);
  const startDay = first.getDay(); // 0=Sun
  const diffToMonday = startDay === 0 ? -6 : 1 - startDay;
  const start = new Date(year, monthIndex, 1 + diffToMonday, 12, 0, 0);
  return Array.from({length: 42}, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return {iso: toIsoDate(d), inMonth: d.getMonth() === monthIndex};
  });
}

export function calculateHabitStreak(habitId: number, logs: HabitLog[], refIso: string): number {
  const dates = new Set(logs.filter((l) => l.habitId === habitId).map((l) => l.date));
  let cursor = dates.has(refIso) ? refIso : addDays(refIso, -1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function calculateOrchardStage(totalCompletions: number): {
  stage: 1 | 2 | 3 | 4 | 5;
  label: string;
  nextMilestone: number;
  progress: number;
} {
  if (totalCompletions <= 1) {
    return {stage: 1, label: 'Seedling', nextMilestone: 3, progress: Math.min(1, totalCompletions / 3)};
  }
  if (totalCompletions <= 4) {
    return {stage: 2, label: 'Sprout', nextMilestone: 5, progress: (totalCompletions - 1) / 4};
  }
  if (totalCompletions <= 9) {
    return {stage: 3, label: 'Sapling', nextMilestone: 10, progress: (totalCompletions - 4) / 6};
  }
  if (totalCompletions <= 15) {
    return {stage: 4, label: 'Flowering', nextMilestone: 16, progress: (totalCompletions - 9) / 7};
  }
  return {stage: 5, label: 'Full Canopy', nextMilestone: 30, progress: 1};
}

export function formatCurrency(cents: number): string {
  const value = cents / 100;
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function computeDurationMinutes(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if ([bh, bm, wh, wm].some((n) => Number.isNaN(n))) return 480;
  let start = bh * 60 + bm;
  let end = wh * 60 + wm;
  if (end <= start) end += 24 * 60;
  return Math.max(30, Math.min(1080, end - start));
}
