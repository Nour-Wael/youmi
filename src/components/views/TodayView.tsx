import {
  ArrowRight,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  NotebookPen,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  CATEGORY_COLORS,
  HERO_SCENES,
  addDays,
  calculateHabitStreak,
  fromIsoDate,
  getWeekDates,
} from '../../lib/dateUtils.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {CATEGORY_LABELS, SCENE_LABELS, SCENE_MODE_LABELS, translateLookup} from '../../lib/translations.ts';
import type {
  FocusSession,
  Habit,
  HabitLog,
  NavSection,
  PlannerEvent,
  PlannerTask,
  Preferences,
  TimeOfDay,
  WaterLog,
} from '../../types/planner.ts';
import {FlowerIcon} from '../BotanicalSVGs.tsx';
import {WaterGlass} from '../WaterGlass.tsx';

interface TodayViewProps {
  todayIso: string;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  preferences: Preferences;
  activeScene: TimeOfDay;
  onChangeScene: (scene: 'auto' | TimeOfDay) => void;
  tasks: PlannerTask[];
  events: PlannerEvent[];
  habits: Habit[];
  habitLogs: HabitLog[];
  waterLog?: WaterLog;
  focusSessions: FocusSession[];
  onToggleTask: (task: PlannerTask) => void;
  onOpenAddTask: () => void;
  onEditTask: (task: PlannerTask) => void;
  onDeleteTask: (id: number) => void;
  onOpenAddEvent: () => void;
  onEditEvent: (event: PlannerEvent) => void;
  onDeleteEvent: (id: number) => void;
  onOpenAddNote: () => void;
  onOpenFocus: () => void;
  onToggleHabit: (habitId: number, date: string) => void;
  onAddWater: () => void;
  onRemoveWater: () => void;
  onUpdateWaterGoal: (newGoalMl: number) => void;
  onNavigate: (section: NavSection) => void;
}

const SCENE_ORDER: Array<'auto' | TimeOfDay> = ['auto', 'dawn', 'morning', 'afternoon', 'sunset', 'night'];

export function TodayView({
  todayIso,
  selectedDate,
  onSelectDate,
  preferences,
  activeScene,
  onChangeScene,
  tasks,
  events,
  habits,
  habitLogs,
  waterLog,
  focusSessions,
  onToggleTask,
  onOpenAddTask,
  onEditTask,
  onDeleteTask,
  onOpenAddEvent,
  onEditEvent,
  onDeleteEvent,
  onOpenAddNote,
  onOpenFocus,
  onToggleHabit,
  onAddWater,
  onRemoveWater,
  onUpdateWaterGoal,
  onNavigate,
}: TodayViewProps) {
  const {t, bi, mode: langMode, isRtl, formatDate, formatShortDate, formatNumber, formatTime} = useLanguage();
  const [recentBlooms, setRecentBlooms] = useState<Record<number, number>>({});
  const scene = HERO_SCENES[activeScene];
  const sceneText = SCENE_LABELS[activeScene];

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const dayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => (a.completed === b.completed ? (a.time || '99:99').localeCompare(b.time || '99:99') : a.completed ? 1 : -1)),
    [tasks, selectedDate],
  );

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [events, selectedDate],
  );

  const timelineItems = useMemo(() => {
    const items: Array<
      | {kind: 'event'; sortKey: string; event: PlannerEvent}
      | {kind: 'task'; sortKey: string; task: PlannerTask}
    > = [];
    for (const ev of dayEvents) {
      items.push({kind: 'event', sortKey: `${ev.startTime}-0`, event: ev});
    }
    for (const t of dayTasks) {
      items.push({kind: 'task', sortKey: `${t.time || '23:59'}-1-${t.completed ? 1 : 0}`, task: t});
    }
    return items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [dayEvents, dayTasks]);

  const completedCount = dayTasks.filter((t) => t.completed).length;
  const remainingCount = dayTasks.length - completedCount;
  const focusMinutesToday = focusSessions
    .filter((s) => s.date === selectedDate)
    .reduce((acc, s) => acc + s.minutes, 0);

  const nextUpcomingEvent = useMemo(() => {
    if (dayEvents.length === 0) return null;
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (selectedDate === todayIso) {
      return dayEvents.find((e) => e.startTime >= currentHHMM) ?? dayEvents[0];
    }
    return dayEvents[0];
  }, [dayEvents, selectedDate, todayIso]);

  const completedHabitsSet = useMemo(
    () => new Set(habitLogs.filter((l) => l.date === selectedDate).map((l) => l.habitId)),
    [habitLogs, selectedDate],
  );

  const dayIndicatorSet = useMemo(() => {
    const map = new Map<string, {tasks: number; events: number}>();
    for (const d of weekDates) map.set(d, {tasks: 0, events: 0});
    for (const t of tasks) {
      const entry = map.get(t.date);
      if (entry) entry.tasks += 1;
    }
    for (const e of events) {
      const entry = map.get(e.date);
      if (entry) entry.events += 1;
    }
    return map;
  }, [weekDates, tasks, events]);

  const handleFlowerTap = (habitId: number) => {
    const wasBloomed = completedHabitsSet.has(habitId);
    if (!wasBloomed) {
      setRecentBlooms((prev) => ({...prev, [habitId]: Date.now()}));
    }
    onToggleHabit(habitId, selectedDate);
  };

  const progressPct =
    dayTasks.length + habits.length > 0
      ? Math.round(
          ((completedCount + completedHabitsSet.size) / (dayTasks.length + habits.length)) * 100,
        )
      : 0;

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      {/* 1. Large Nature Hero Section with Smooth Cross-Fading Photography */}
      <section className="relative overflow-hidden rounded-[2rem] border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
        <div className={`relative min-h-[250px] sm:min-h-[296px] lg:min-h-[316px] bg-gradient-to-br ${scene.fallbackGradient}`}>
          {(Object.keys(HERO_SCENES) as TimeOfDay[]).map((key) => (
            <img
              key={key}
              src={HERO_SCENES[key].image}
              alt={`${HERO_SCENES[key].label} landscape`}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
                key === activeScene ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}

          {/* Measured scrim for crisp AA contrast */}
          <div className={`absolute inset-0 transition-colors duration-700 ${scene.scrimClass}`} />

          <div className="relative z-10 flex min-h-[250px] flex-col justify-between p-6 text-white sm:min-h-[296px] sm:p-8 lg:min-h-[316px] lg:p-10">
            {/* Top atmosphere & scene preview selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium tracking-wide text-white/90">
                <span className="font-semibold">{t('Today', 'يومي')}</span>
                <span className="mx-2 opacity-60">·</span>
                <span>{formatDate(selectedDate, {weekday: 'long', month: 'long', day: 'numeric'})}</span>
                <span className="mx-2 opacity-60">·</span>
                <span>{bi(sceneText.label)}</span>
                {preferences.atmosphereLabel && (
                  <>
                    <span className="mx-2 hidden opacity-60 sm:inline">·</span>
                    <span className="hidden sm:inline">{preferences.atmosphereLabel}</span>
                  </>
                )}
              </div>

              <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl bg-black/22 p-1 backdrop-blur-md no-scrollbar">
                {SCENE_ORDER.map((sceneKey) => (
                  <button
                    key={sceneKey}
                    type="button"
                    onClick={() => onChangeScene(sceneKey)}
                    className={`whitespace-nowrap rounded-xl px-2.5 py-1 text-xs font-medium transition-colors ${
                      preferences.timeOverride === sceneKey
                        ? 'bg-white/90 text-[#3B3048]'
                        : 'text-white/85 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {bi(SCENE_MODE_LABELS[sceneKey])}
                  </button>
                ))}
              </div>
            </div>

            {/* Greeting & Handwritten Affirmation */}
            <div className="mt-10 max-w-2xl">
              <h1
                className="text-[32px] leading-[1.28] font-bold tracking-tight text-white drop-shadow-sm sm:text-[36px] lg:text-[40px]"
                style={{textWrap: 'balance'}}
              >
                {langMode === 'ar'
                  ? `${sceneText.greeting.ar}، ${preferences.greetingName || 'صديقتي'}`
                  : `${sceneText.greeting.en}, ${preferences.greetingName || 'Friend'}`}
              </h1>
              <p className="font-hand mt-2 text-2xl leading-snug text-white/95 drop-shadow-sm sm:text-[1.75rem]">
                {langMode === 'ar' ? sceneText.message.ar : sceneText.message.en}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Quick Actions Strip */}
      <section aria-label={t('Quick actions', 'إجراءات سريعة')} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={onOpenAddTask}
          className="youmi-surface flex items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-all hover:-translate-y-0.5 hover:bg-[var(--bg-tint-lavender)]/45 active:translate-y-0"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]">
            <Plus className="h-4.5 w-4.5" />
          </span>
          <span className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{t('Add a task', 'إضافة مهمة')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAddEvent}
          className="youmi-surface flex items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-all hover:-translate-y-0.5 hover:bg-[var(--bg-tint-blush)]/45 active:translate-y-0"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-tint-blush)] text-[var(--accent-blush)]">
            <CalendarPlus className="h-4.5 w-4.5" />
          </span>
          <span className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{t('Add event', 'إضافة موعد')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenAddNote}
          className="youmi-surface flex items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-all hover:-translate-y-0.5 hover:bg-[var(--bg-tint-sage)]/55 active:translate-y-0"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-tint-sage)] text-[var(--accent-sage)]">
            <NotebookPen className="h-4.5 w-4.5" />
          </span>
          <span className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{t('Add a note', 'كتابة ملاحظة')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenFocus}
          className="youmi-surface flex items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-all hover:-translate-y-0.5 hover:bg-[var(--bg-surface-soft)] active:translate-y-0"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-soft)] text-[var(--accent-amber)]">
            <Timer className="h-4.5 w-4.5" />
          </span>
          <span className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{t('Focus session', 'جلسة تركيز')}</span>
        </button>
      </section>

      {/* 3. Weekly Overview Strip */}
      <section aria-label={t('Weekly overview', 'نظرة أسبوعية')} className="youmi-surface rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {formatDate(selectedDate, {month: 'long', year: 'numeric'})}
            </h2>
            {selectedDate !== todayIso && (
              <button
                type="button"
                onClick={() => onSelectDate(todayIso)}
                className="text-xs font-semibold text-[var(--accent-lavender)] hover:underline"
              >
                {t('Back to today', 'العودة لليوم')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, -7))}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
              aria-label={t('Previous week', 'الأسبوع السابق')}
            >
              {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, 7))}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
              aria-label={t('Next week', 'الأسبوع القادم')}
            >
              {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {weekDates.map((iso) => {
            const d = fromIsoDate(iso);
            const isSelected = iso === selectedDate;
            const isToday = iso === todayIso;
            const counts = dayIndicatorSet.get(iso) ?? {tasks: 0, events: 0};
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDate(iso)}
                className={`flex min-h-[70px] flex-col items-center justify-center rounded-2xl px-1 py-2.5 transition-all sm:min-h-[76px] ${
                  isSelected
                    ? 'bg-[var(--accent-lavender)] text-white shadow-sm'
                    : isToday
                      ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]'
                }`}
              >
                <span className={`text-[11px] font-medium ${isSelected ? 'text-white/85' : 'text-[var(--text-muted)]'}`}>
                  {formatDate(iso, {weekday: 'short'})}
                </span>
                <span className="mt-1 text-base font-bold tabular-nums sm:text-lg">{formatNumber(d.getDate())}</span>
                <span className="mt-1 flex h-1.5 items-center gap-1" aria-hidden="true">
                  {counts.events > 0 && (
                    <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-[var(--accent-blush)]'}`} />
                  )}
                  {counts.tasks > 0 && (
                    <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white/75' : 'bg-[var(--accent-sage)]'}`} />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Main Asymmetric Dashboard Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Daily Overview */}
          <section className="youmi-surface rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('Daily progress', 'إنجازات اليوم')}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {selectedDate === todayIso
                    ? t('A calm snapshot of today', 'ملخص هادئ ليومك')
                    : t(`Planned for ${formatShortDate(selectedDate)}`, `خطة يوم ${formatShortDate(selectedDate)}`)}
                </p>
              </div>
              <span className="text-sm font-semibold text-[var(--accent-lavender)] tabular-nums">
                {t(`${progressPct}% flow`, `${formatNumber(progressPct)}٪ إنجاز`)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('Completed', 'مكتمل')}</p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {formatNumber(completedCount)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{t('tasks done', 'مهام منجزة')}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('Remaining', 'متبقي')}</p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {formatNumber(remainingCount)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{t('to tend to', 'بانتظارك بلطف')}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('Habits bloomed', 'عادات أزهرت')}</p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  <span dir="ltr" className="inline-block">
                    {formatNumber(completedHabitsSet.size)}/{formatNumber(habits.length)}
                  </span>
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{t('flowers open', 'زهور متفتحة')}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('Focus logged', 'وقت التركيز')}</p>
                <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                  {formatNumber(focusMinutesToday)}{' '}
                  <span className="text-xs font-medium text-[var(--text-muted)]">{t('min', 'دقيقة')}</span>
                </p>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  {nextUpcomingEvent
                    ? t(`Next: ${formatTime(nextUpcomingEvent.startTime)}`, `التالي: ${formatTime(nextUpcomingEvent.startTime)}`)
                    : t('No events scheduled', 'لا توجد مواعيد مجدولة')}
                </p>
              </div>
            </div>

            {nextUpcomingEvent && (
              <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-surface-soft)] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    {t('Upcoming event', 'الموعد القادم')} · {formatTime(nextUpcomingEvent.startTime)}
                  </p>
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {nextUpcomingEvent.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-[var(--accent-lavender)] hover:underline"
                >
                  {t('Calendar', 'التقويم')} <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              </div>
            )}
          </section>

          {/* Daily Agenda Timeline */}
          <section className="youmi-surface rounded-3xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('Daily agenda', 'جدول اليوم')}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(
                    `${dayEvents.length} events · ${dayTasks.length} tasks`,
                    `${formatNumber(dayEvents.length)} مواعيد · ${formatNumber(dayTasks.length)} مهام`,
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddTask}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--bg-surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-lavender)]"
              >
                <Plus className="h-3.5 w-3.5" /> {t('Add new', 'إضافة جديدة')}
              </button>
            </div>

            {timelineItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] px-6 py-9 text-center">
                <div className="mb-3 h-24 w-24 overflow-hidden rounded-2xl bg-[#FFF8F0] p-1 shadow-xs">
                  <img
                    src="/src/assets/images/storybook_empty_garden_1798052435165.jpg"
                    alt={t('Peaceful garden illustration', 'رسم حديقة هادئة')}
                    className="h-full w-full rounded-xl object-cover"
                  />
                </div>
                <p className="font-hand text-2xl text-[var(--text-secondary)]">
                  {t('An open, peaceful day', 'لا توجد مهام حتى الآن')}
                </p>
                <p className="mt-1 max-w-xs text-xs text-[var(--text-muted)]">
                  {t(
                    "Add a gentle priority or calendar block whenever you're ready.",
                    'أضيفي أولوية لطيفة أو موعدًا عندما تكونين مستعدة.',
                  )}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenAddTask}
                    className="rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {t('Add a task', 'إضافة مهمة')}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAddEvent}
                    className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t('Add event', 'إضافة موعد')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {timelineItems.map((item) => {
                  if (item.kind === 'event') {
                    const ev = item.event;
                    const cat = CATEGORY_COLORS[ev.category] ?? CATEGORY_COLORS.Personal;
                    return (
                      <div
                        key={`ev-${ev.id}`}
                        className="group flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-1"
                      >
                        <div className="w-[4.5rem] shrink-0 pt-0.5 text-end text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                          {formatTime(ev.startTime)}
                        </div>
                        <div className={`flex flex-1 items-start justify-between gap-3 rounded-2xl px-4 py-3 ${cat.bg}`}>
                          <div className="min-w-0">
                            <p dir="auto" className="text-sm font-semibold text-[var(--text-primary)]">{ev.title}</p>
                            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                              {translateLookup(CATEGORY_LABELS, ev.category, langMode)} · {formatNumber(ev.durationMinutes)} {t('min', 'دقيقة')}
                              {ev.description ? ` · ${ev.description}` : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => onEditEvent(ev)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                              aria-label={t('Edit event', 'تعديل الموعد')}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEvent(ev.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[#B35D72]"
                              aria-label={t('Delete event', 'حذف الموعد')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const task = item.task;
                  const cat = CATEGORY_COLORS[task.category] ?? CATEGORY_COLORS.Personal;
                  return (
                    <div
                      key={`t-${task.id}`}
                      className="group flex items-start gap-3.5 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="w-[4.5rem] shrink-0 pt-2 text-end text-xs text-[var(--text-muted)] tabular-nums">
                        {task.time ? formatTime(task.time) : t('Anytime', 'أي وقت')}
                      </div>
                      <div className="flex flex-1 items-start gap-3 rounded-2xl px-2 py-1.5 transition-colors hover:bg-[var(--bg-surface-soft)]">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task)}
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all ${
                            task.completed
                              ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-lavender)]'
                          }`}
                          aria-label={task.completed ? t('Mark incomplete', 'إلغاء الإنجاز') : t('Complete task', 'إنجاز المهمة')}
                        >
                          {task.completed && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            dir="auto"
                            className={`text-sm font-medium transition-colors ${
                              task.completed
                                ? 'text-[var(--text-muted)] line-through'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)]">
                            <span className={cat.text}>{translateLookup(CATEGORY_LABELS, task.category, langMode)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" /> {formatNumber(task.durationMinutes)} {t('min', 'دقيقة')}
                            </span>
                            {task.priority === 'high' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#B96F82] dark:text-[#F1C5D0]">{t('Focus', 'أولوية')}</span>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                            aria-label={t('Edit task', 'تعديل المهمة')}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[#B35D72]"
                            aria-label={t('Delete task', 'حذف المهمة')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Blooming Flower Habits */}
          <section className="youmi-surface rounded-3xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('Blooming habits', 'عاداتي المتفتحة')}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t('Tap a bud to bloom it and grow your orchard.', 'اضغطي على الزهرة لتتفتح وينمو بستانك.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[var(--accent-lavender)] hover:underline"
              >
                {t('Open Orchard', 'فتح البستان')} <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {habits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center">
                <p className="text-sm text-[var(--text-secondary)]">
                  {t('Plant your first habit flower to start your orchard.', 'ازرعي أول زهرة عادة لتبدأي بستانك.')}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('habits')}
                  className="mt-3 rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {t('Create habit', 'إضافة عادة')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {habits.map((h) => {
                  const bloomed = completedHabitsSet.has(h.id);
                  const streak = calculateHabitStreak(h.id, habitLogs, todayIso);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleFlowerTap(h.id)}
                      className={`group flex flex-col items-center rounded-2xl border p-3.5 text-center transition-all active:scale-[0.97] ${
                        bloomed
                          ? 'border-[var(--border-strong)] bg-[var(--bg-tint-lavender)]/45 shadow-sm'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/70 hover:border-[var(--border-strong)]'
                      }`}
                      aria-pressed={bloomed}
                    >
                      <FlowerIcon
                        key={`${h.id}-${recentBlooms[h.id] ?? 0}-${bloomed ? 'b' : 'c'}`}
                        type={h.flowerType}
                        color={h.color}
                        bloomed={bloomed}
                        size={48}
                        animate={Boolean(recentBlooms[h.id])}
                      />
                      <span dir="auto" className="mt-1.5 line-clamp-1 text-xs font-semibold text-[var(--text-primary)]">
                        {h.name}
                      </span>
                      <span className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                        {bloomed ? t('Bloomed', 'مكتمل') : t('Tap to bloom', 'اضغطي للتفتح')} · {formatNumber(streak)}{t('d', 'ي')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Side Column — Signature Hydration Glass + Quiet Journal Prompt */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          <div className="flex-1">
            <WaterGlass
              amountMl={waterLog?.amountMl ?? 0}
              glasses={waterLog?.glasses ?? 0}
              goalMl={preferences.waterGoalMl}
              glassSizeMl={preferences.glassSizeMl}
              onAddGlass={onAddWater}
              onRemoveGlass={onRemoveWater}
              onUpdateGoal={onUpdateWaterGoal}
            />
          </div>

          <section className="youmi-surface paper-grain relative overflow-hidden rounded-3xl p-5 sm:p-6">
            <div className="pointer-events-none absolute -end-8 -top-8 h-28 w-28 rounded-full bg-[var(--bg-tint-lavender)]/55 blur-2xl" />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {t('Evening reflection', 'تأملات يومية')}
              </p>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="opacity-75">
                <path d="M12 20 Q12 13 12 6" stroke="#8FAF87" strokeWidth="1.6" strokeLinecap="round" />
                <ellipse cx="8.5" cy="14.5" rx="3.4" ry="1.8" transform="rotate(-28 8.5 14.5)" fill="#A9C7A1" />
                <ellipse cx="15.5" cy="12" rx="3.2" ry="1.7" transform="rotate(28 15.5 12)" fill="#94B58D" />
                <circle cx="12" cy="5.5" r="2.2" fill="#F0C1B6" />
                <circle cx="12" cy="5.5" r="1" fill="#F2D893" />
              </svg>
            </div>
            <p className="font-hand relative mt-2 text-2xl leading-snug text-[var(--text-primary)]">
              {t(
                '"What small moment brought a quiet sense of ease today?"',
                '«ما اللحظة الصغيرة التي جلبت لكِ شعورًا هادئًا بالراحة اليوم؟»',
              )}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="relative mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-blush)]"
            >
              {t('Open Journal', 'فتح مذكراتي')} <ArrowRight className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
