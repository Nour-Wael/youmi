import {
  Bell,
  Bookmark,
  BookOpen,
  Check,
  Flower2,
  Heart,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {addDays} from '../../lib/dateUtils.ts';
import {authFetch} from '../../lib/auth-client.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {FLOWER_LABELS, translateLookup} from '../../lib/translations.ts';
import {
  ADHKAR_CATEGORIES,
  CALCULATION_METHODS,
  PRAYER_META,
  SURAHS,
  VERIFIED_ADHKAR,
} from '../../lib/ibadahData.ts';
import type {
  AdhkarCategory,
  AdhkarLog,
  FlowerType,
  Habit,
  HabitLog,
  IbadahReflection,
  IbadahSettings,
  PersonalDua,
  PrayerKey,
  PrayerLog,
  PrayerTimesResponse,
  QuranBookmark,
  QuranReading,
} from '../../types/planner.ts';
import {FlowerIcon} from '../BotanicalSVGs.tsx';

const IBADAH_BANNER = '/src/assets/images/storybook_ibadah_banner_1798052952772.jpg';

type IbadahTab = 'overview' | 'prayers' | 'quran' | 'adhkar' | 'habits';

interface IbadahViewProps {
  todayIso: string;
  settings: IbadahSettings;
  prayerLogs: PrayerLog[];
  quranReadings: QuranReading[];
  quranBookmarks: QuranBookmark[];
  adhkarLogs: AdhkarLog[];
  adhkarFavorites: string[];
  personalDuas: PersonalDua[];
  reflections: IbadahReflection[];
  habits: Habit[];
  habitLogs: HabitLog[];
  onUpdateSettings: (patch: Partial<IbadahSettings>) => Promise<void>;
  onTogglePrayer: (date: string, prayerKey: PrayerKey, completed: boolean, onTime?: boolean) => Promise<void>;
  onAddQuranReading: (payload: Omit<QuranReading, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteQuranReading: (id: number) => Promise<void>;
  onAddBookmark: (payload: Omit<QuranBookmark, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteBookmark: (id: number) => Promise<void>;
  onUpdateAdhkar: (date: string, dhikrId: string, category: AdhkarCategory, count: number, completed: boolean) => Promise<void>;
  onToggleAdhkarFavorite: (dhikrId: string) => Promise<void>;
  onAddPersonalDua: (payload: Omit<PersonalDua, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onTogglePersonalDuaFavorite: (dua: PersonalDua) => Promise<void>;
  onDeletePersonalDua: (id: number) => Promise<void>;
  onSaveReflection: (date: string, content: string) => Promise<void>;
  onToggleHabit: (habitId: number, date: string) => Promise<void>;
  onCreateIbadahHabit: (payload: Omit<Habit, 'id' | 'createdAt'>) => Promise<void>;
  onOpenCompanion?: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function IbadahView({
  todayIso,
  settings,
  prayerLogs,
  quranReadings,
  quranBookmarks,
  adhkarLogs,
  adhkarFavorites,
  personalDuas,
  reflections,
  habits,
  habitLogs,
  onUpdateSettings,
  onTogglePrayer,
  onAddQuranReading,
  onDeleteQuranReading,
  onAddBookmark,
  onDeleteBookmark,
  onUpdateAdhkar,
  onToggleAdhkarFavorite,
  onAddPersonalDua,
  onTogglePersonalDuaFavorite,
  onDeletePersonalDua,
  onSaveReflection,
  onToggleHabit,
  onCreateIbadahHabit,
  onOpenCompanion,
  onNotify,
}: IbadahViewProps) {
  const {t, mode, formatDate, formatNumber} = useLanguage();
  const displaySurahName = (raw: string) => {
    if (!raw.includes(' | ')) return raw;
    const [enPart, arPart] = raw.split(' | ');
    if (mode === 'ar') return arPart || raw;
    if (mode === 'en') return enPart || raw;
    return raw;
  };
  const [tab, setTab] = useState<IbadahTab>('overview');
  const [selectedDate, setSelectedDate] = useState(todayIso);

  // Live Aladhan prayer times
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResponse | null>(null);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [timesError, setTimesError] = useState<string | null>(null);
  const [cityInput, setCityInput] = useState(settings.city);
  const [countryInput, setCountryInput] = useState(settings.country);
  const [methodInput, setMethodInput] = useState(settings.calculationMethod);
  const [historyRange, setHistoryRange] = useState<'week' | 'month'>('week');

  // Quran form
  const [surahNum, setSurahNum] = useState(1);
  const [ayahFrom, setAyahFrom] = useState(1);
  const [ayahTo, setAyahTo] = useState(7);
  const [juz, setJuz] = useState(1);
  const [pageFrom, setPageFrom] = useState(1);
  const [pageTo, setPageTo] = useState(2);
  const [minutes, setMinutes] = useState(15);
  const [qReflection, setQReflection] = useState('');
  const [goalPagesInput, setGoalPagesInput] = useState(settings.dailyQuranGoalPages);

  // Bookmark form
  const [bmNote, setBmNote] = useState('');

  // Adhkar & Personal Dua state
  const [adhkarCat, setAdhkarCat] = useState<AdhkarCategory>('morning');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [duaTitle, setDuaTitle] = useState('');
  const [duaArabic, setDuaArabic] = useState('');
  const [duaTranslation, setDuaTranslation] = useState('');

  // Reflection state
  const existingReflection = reflections.find((r) => r.date === selectedDate)?.content ?? '';
  const [reflectionDraft, setReflectionDraft] = useState(existingReflection);
  const [savingReflection, setSavingReflection] = useState(false);

  // Islamic Habit form
  const [habitName, setHabitName] = useState('');
  const [habitFlower, setHabitFlower] = useState<FlowerType>('lotus');
  const [habitColor, setHabitColor] = useState('#B8CEB2');

  useEffect(() => {
    setCityInput(settings.city);
    setCountryInput(settings.country);
    setMethodInput(settings.calculationMethod);
    setGoalPagesInput(settings.dailyQuranGoalPages);
  }, [settings]);

  useEffect(() => {
    setReflectionDraft(existingReflection);
  }, [existingReflection, selectedDate]);

  const fetchPrayerTimes = useCallback(async (override?: {lat?: string; lng?: string; city?: string; country?: string; method?: number}) => {
    const hasCoords = Boolean((override?.lat ?? settings.latitude) && (override?.lng ?? settings.longitude));
    const hasCity = Boolean((override?.city ?? settings.city) && (override?.country ?? settings.country));
    if (!hasCoords && !hasCity) {
      setTimesError(null);
      setPrayerTimes(null);
      return;
    }

    setLoadingTimes(true);
    setTimesError(null);
    try {
      const qs = new URLSearchParams({date: selectedDate});
      const lat = (override?.lat ?? settings.latitude).trim();
      const lng = (override?.lng ?? settings.longitude).trim();
      const city = (override?.city ?? settings.city).trim();
      const country = (override?.country ?? settings.country).trim();
      const method = override?.method ?? settings.calculationMethod;
      if (lat && lng) {
        qs.set('lat', lat);
        qs.set('lng', lng);
      } else if (city && country) {
        qs.set('city', city);
        qs.set('country', country);
      }
      if (method !== undefined) qs.set('method', String(method));

      const res = await authFetch(`/api/ibadah/prayer-times?${qs.toString()}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || 'Could not load prayer times.');
      }
      setPrayerTimes(body.prayerTimes as PrayerTimesResponse);
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setTimesError('Live prayer times require an internet connection.');
      } else {
        setTimesError(err instanceof Error ? err.message : 'Unable to fetch live prayer times.');
      }
    } finally {
      setLoadingTimes(false);
    }
  }, [selectedDate, settings.calculationMethod, settings.city, settings.country, settings.latitude, settings.longitude]);

  useEffect(() => {
    if ((settings.city && settings.country) || (settings.latitude && settings.longitude)) {
      void fetchPrayerTimes();
    }
  }, [selectedDate, settings.calculationMethod, settings.city, settings.country, settings.latitude, settings.longitude, fetchPrayerTimes]);

  // Derived stats
  const dayPrayerMap = useMemo(() => {
    const map = new Map<PrayerKey, PrayerLog>();
    for (const log of prayerLogs) {
      if (log.date === selectedDate) map.set(log.prayerKey, log);
    }
    return map;
  }, [prayerLogs, selectedDate]);

  const prayersDoneToday = PRAYER_META.filter((p) => dayPrayerMap.get(p.key)?.completed).length;

  const weekDates = useMemo(
    () => Array.from({length: 7}).map((_, idx) => addDays(todayIso, idx - 6)),
    [todayIso],
  );

  const historyDates = useMemo(() => {
    const count = historyRange === 'week' ? 7 : 28;
    return Array.from({length: count}).map((_, idx) => addDays(todayIso, idx - (count - 1)));
  }, [todayIso, historyRange]);

  const weeklyPrayersCount = useMemo(
    () => prayerLogs.filter((l) => l.completed && weekDates.includes(l.date)).length,
    [prayerLogs, weekDates],
  );

  const todayQuranPages = useMemo(
    () => quranReadings.filter((r) => r.date === selectedDate).reduce((sum, r) => sum + r.pagesRead, 0),
    [quranReadings, selectedDate],
  );
  const totalQuranPages = useMemo(
    () => quranReadings.reduce((sum, r) => sum + r.pagesRead, 0),
    [quranReadings],
  );
  const khatmahPct = Math.min(100, Math.round(((totalQuranPages % 604) / 604) * 100));
  const completedKhatmahs = Math.floor(totalQuranPages / 604);

  const ibadahHabits = useMemo(
    () => habits.filter((h) => h.category === 'ibadah'),
    [habits],
  );

  const adhkarMap = useMemo(() => {
    const m = new Map<string, AdhkarLog>();
    for (const a of adhkarLogs) {
      if (a.date === selectedDate) m.set(a.dhikrId, a);
    }
    return m;
  }, [adhkarLogs, selectedDate]);

  const morningDone = VERIFIED_ADHKAR.filter((d) => d.category === 'morning' && adhkarMap.get(d.id)?.completed).length;
  const morningTotal = VERIFIED_ADHKAR.filter((d) => d.category === 'morning').length;
  const eveningDone = VERIFIED_ADHKAR.filter((d) => d.category === 'evening' && adhkarMap.get(d.id)?.completed).length;
  const eveningTotal = VERIFIED_ADHKAR.filter((d) => d.category === 'evening').length;

  const filteredAdhkar = VERIFIED_ADHKAR.filter((item) => {
    if (showFavoritesOnly) return adhkarFavorites.includes(item.id);
    return item.category === adhkarCat;
  });

  const handleSaveLocation = async () => {
    if (!cityInput.trim() || !countryInput.trim()) {
      onNotify(t('Please enter both city and country.', 'يرجى إدخال المدينة والدولة.'), 'error');
      return;
    }
    await onUpdateSettings({
      city: cityInput.trim(),
      country: countryInput.trim(),
      latitude: '',
      longitude: '',
      calculationMethod: methodInput,
    });
    await fetchPrayerTimes({city: cityInput.trim(), country: countryInput.trim(), method: methodInput});
    onNotify(t('Prayer location updated.', 'تم تحديث موقع مواقيت الصلاة.'), 'success');
  };

  const handleUseGeolocation = () => {
    if (!navigator.geolocation) {
      onNotify(t('Geolocation is not supported in this browser.', 'المتصفح لا يدعم تحديد الموقع.'), 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        await onUpdateSettings({latitude: lat, longitude: lng, calculationMethod: methodInput});
        await fetchPrayerTimes({lat, lng, method: methodInput});
        onNotify(t('Using your current location for live prayer times.', 'تم استخدام موقعك الحالي لمواقيت الصلاة.'), 'success');
      },
      () => onNotify(t('Could not access your location. Enter city & country instead.', 'تعذر الوصول إلى الموقع، يمكنك إدخال المدينة والدولة.'), 'error'),
    );
  };

  const handleLogQuran = async () => {
    const surah = SURAHS.find((s) => s.number === surahNum) ?? SURAHS[0];
    const pagesRead = Math.max(1, pageTo - pageFrom + 1);
    await onAddQuranReading({
      date: selectedDate,
      surahNumber: surah.number,
      surahName: `${surah.nameEn} | ${surah.nameAr}`,
      ayahFrom: Math.max(1, Math.min(ayahFrom, surah.ayahCount)),
      ayahTo: Math.max(1, Math.min(ayahTo, surah.ayahCount)),
      juz,
      pageFrom,
      pageTo: Math.max(pageFrom, pageTo),
      pagesRead,
      minutes,
      reflection: qReflection.trim(),
    });
    setQReflection('');
    onNotify(t('Quran reading session saved.', 'تم حفظ ورد القرآن.'), 'success');
  };

  const handleAddCurrentBookmark = async () => {
    const surah = SURAHS.find((s) => s.number === surahNum) ?? SURAHS[0];
    await onAddBookmark({
      surahNumber: surah.number,
      surahName: `${surah.nameEn} | ${surah.nameAr}`,
      ayah: ayahTo,
      juz,
      page: pageTo,
      note: bmNote.trim(),
    });
    setBmNote('');
    onNotify(t('Bookmark saved.', 'تم حفظ العلامة المرجعية.'), 'success');
  };

  const handleCreateDua = async () => {
    if (!duaTitle.trim()) return;
    await onAddPersonalDua({
      title: duaTitle.trim(),
      arabicText: duaArabic.trim(),
      translation: duaTranslation.trim(),
      category: 'Personal',
      isFavorite: false,
    });
    setDuaTitle('');
    setDuaArabic('');
    setDuaTranslation('');
    onNotify(t('Personal dua saved.', 'تم حفظ الدعاء الشخصي.'), 'success');
  };

  const handleSaveReflectionClick = async () => {
    setSavingReflection(true);
    try {
      await onSaveReflection(selectedDate, reflectionDraft);
      onNotify(t('Reflection saved privately.', 'تم حفظ تأملاتك بخصوصية.'), 'success');
    } finally {
      setSavingReflection(false);
    }
  };

  const handleCreateHabitSubmit = async () => {
    if (!habitName.trim()) return;
    await onCreateIbadahHabit({
      name: habitName.trim(),
      flowerType: habitFlower,
      color: habitColor,
      frequency: 'daily',
      reminderTime: '',
      description: '',
      category: 'ibadah',
    });
    setHabitName('');
  };

  const selectedSurah = SURAHS.find((s) => s.number === surahNum) ?? SURAHS[0];

  return (
    <div className="animate-fade-rise space-y-6">
      {/* Pastel Gouache Storybook Courtyard Header */}
      <div className="relative overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_18px_40px_-24px_rgba(81,68,95,0.25)]">
        <div className="relative flex min-h-[196px] w-full flex-col justify-end sm:min-h-[224px]">
          <img
            src={IBADAH_BANNER}
            alt={t('Peaceful sunlit courtyard illustration', 'رسم هادئ لفناء مشمس')}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, rgba(35,28,48,0.68) 0%, rgba(35,28,48,0.22) 55%, rgba(35,28,48,0.08) 100%)',
            }}
          />
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-3 p-5 sm:p-7">
            <div>
              <h1 className="text-[26px] leading-[1.38] font-bold text-white drop-shadow-xs sm:text-[32px]">
                {t('My Ibadah', 'عباداتي')}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-white/92 sm:text-[15px]">
                {t(
                  'A gentle daily space for prayers, Quran, remembrance, and quiet reflection.',
                  'مساحة يومية هادئة للصلاة والقرآن والأذكار والتأمل.',
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-white/40 bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#51445F] backdrop-blur-md outline-none"
                aria-label={t('Select date', 'اختيار التاريخ')}
              />
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex gap-1.5 overflow-x-auto px-4 py-3 no-scrollbar sm:px-6">
          {([
            {id: 'overview', en: 'Overview', ar: 'نظرة عامة'},
            {id: 'prayers', en: 'Prayers', ar: 'الصلوات'},
            {id: 'quran', en: 'Quran', ar: 'ورد القرآن'},
            {id: 'adhkar', en: 'Adhkar & Duas', ar: 'الأذكار والأدعية'},
            {id: 'habits', en: 'Habits', ar: 'العادات'},
          ] as Array<{id: IbadahTab; en: string; ar: string}>).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 cursor-pointer rounded-2xl px-4 py-2 text-[14px] leading-snug font-semibold transition-all ${
                  active
                    ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]'
                }`}
              >
                {mode === 'ar' ? item.ar : item.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* Daily Worship Snapshot Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setTab('prayers')}
              className="youmi-surface cursor-pointer rounded-3xl p-5 text-start transition-transform hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold text-[var(--text-muted)]">{t('Daily Prayers', 'الصلوات اليومية')}</p>
              <p className="mt-2 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {formatNumber(prayersDoneToday)} / {formatNumber(5)}
              </p>
              <div className="mt-3 flex gap-1.5">
                {PRAYER_META.map((p) => {
                  const done = dayPrayerMap.get(p.key)?.completed;
                  return (
                    <span
                      key={p.key}
                      className="h-2.5 flex-1 rounded-full transition-colors"
                      style={{backgroundColor: done ? p.accent : 'var(--border-subtle)'}}
                      title={t(p.en, p.ar)}
                    />
                  );
                })}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('quran')}
              className="youmi-surface cursor-pointer rounded-3xl p-5 text-start transition-transform hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold text-[var(--text-muted)]">{t('Quran Reading', 'ورد القرآن')}</p>
              <p className="mt-2 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {formatNumber(todayQuranPages)} / {formatNumber(settings.dailyQuranGoalPages)}
                <span className="ms-1.5 text-xs font-medium text-[var(--text-muted)]">{t('pages', 'صفحات')}</span>
              </p>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-sage)] transition-all"
                  style={{width: `${Math.min(100, Math.round((todayQuranPages / Math.max(1, settings.dailyQuranGoalPages)) * 100))}%`}}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('adhkar')}
              className="youmi-surface cursor-pointer rounded-3xl p-5 text-start transition-transform hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold text-[var(--text-muted)]">{t('Adhkar', 'الأذكار')}</p>
              <p className="mt-2 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {formatNumber(morningDone)}/{formatNumber(morningTotal)} · {formatNumber(eveningDone)}/{formatNumber(eveningTotal)}
              </p>
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                {t('Morning & Evening', 'الصباح والمساء')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('habits')}
              className="youmi-surface cursor-pointer rounded-3xl p-5 text-start transition-transform hover:-translate-y-0.5"
            >
              <p className="text-xs font-semibold text-[var(--text-muted)]">{t('Weekly Prayers', 'الصلوات هذا الأسبوع')}</p>
              <p className="mt-2 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {formatNumber(weeklyPrayersCount)} / {formatNumber(35)}
              </p>
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                {t('Every step counts warmly.', 'كل خطوة لها أثر جميل.')}
              </p>
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Quick Prayer Checklist */}
            <div className="youmi-surface rounded-3xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Today’s Prayers', 'صلوات اليوم')}
                </h2>
                {prayerTimes && (
                  <span className="text-[11px] text-[var(--text-muted)]">{prayerTimes.hijriDate}</span>
                )}
              </div>
              <div className="space-y-2">
                {PRAYER_META.map((p) => {
                  const done = Boolean(dayPrayerMap.get(p.key)?.completed);
                  const liveTime = prayerTimes?.timings[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => void onTogglePrayer(selectedDate, p.key, !done, true)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-2.5 transition-all ${
                        done
                          ? 'border-[var(--accent-sage)]/50 bg-[var(--bg-tint-sage)]/55'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--accent-lavender)]/45'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-full border transition-colors"
                          style={{
                            borderColor: done ? 'var(--accent-sage)' : 'var(--border-strong)',
                            backgroundColor: done ? 'var(--accent-sage)' : 'transparent',
                          }}
                        >
                          {done && <Check className="h-3.5 w-3.5 text-white" />}
                        </span>
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {t(p.en, p.ar)}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        {liveTime || (settings.city || settings.latitude ? '—' : t('Set city', 'حدد المدينة'))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Private Daily Worship Reflection */}
            <div className="youmi-surface flex flex-col rounded-3xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Private Reflection', 'تأملات خاصة')}
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">{formatDate(selectedDate)}</span>
              </div>
              <textarea
                dir="auto"
                value={reflectionDraft}
                onChange={(e) => setReflectionDraft(e.target.value)}
                rows={5}
                placeholder={t(
                  'A quiet gratitude, verse that touched your heart, or intention for tomorrow...',
                  'امتنان هادئ، آية لامست قلبك، أو نية جميلة للغد...',
                )}
                className="w-full flex-1 resize-none rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={savingReflection}
                  onClick={() => void handleSaveReflectionClick()}
                  className="cursor-pointer rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
                >
                  {savingReflection ? t('Saving...', 'جاري الحفظ...') : t('Save reflection', 'حفظ التأمل')}
                </button>
              </div>
            </div>
          </div>

          {/* Weekly Overview Dots */}
          <div className="youmi-surface rounded-3xl p-5">
            <h2 className="mb-3 text-base font-bold text-[var(--text-primary)]">
              {t('Weekly Worship Overview', 'نظرة على الأسبوع')}
            </h2>
            <div className="grid grid-cols-7 gap-2 text-center">
              {weekDates.map((d) => {
                const count = prayerLogs.filter((l) => l.date === d && l.completed).length;
                const readPages = quranReadings.filter((r) => r.date === d).reduce((s, r) => s + r.pagesRead, 0);
                const isToday = d === todayIso;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition-colors ${
                      selectedDate === d
                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/60'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]'
                    }`}
                  >
                    <span className={`text-[10px] font-semibold ${isToday ? 'text-[var(--accent-lavender)]' : 'text-[var(--text-muted)]'}`}>
                      {new Date(`${d}T12:00:00`).toLocaleDateString(mode === 'ar' ? 'ar-EG' : 'en-US', {weekday: 'short'})}
                    </span>
                    <div className="flex flex-wrap justify-center gap-0.5">
                      {PRAYER_META.map((p) => {
                        const ok = prayerLogs.some((l) => l.date === d && l.prayerKey === p.key && l.completed);
                        return (
                          <span
                            key={p.key}
                            className="h-2 w-2 rounded-full"
                            style={{backgroundColor: ok ? p.accent : 'var(--border-subtle)'}}
                          />
                        );
                      })}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                      {mode === 'ar'
                        ? `${formatNumber(count)}/${formatNumber(5)} · ${formatNumber(readPages)}ص`
                        : `${count}/5 · ${readPages}p`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PRAYERS TAB */}
      {tab === 'prayers' && (
        <div className="space-y-5">
          {/* Location & Live Aladhan Times Config */}
          <div className="youmi-surface rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-4.5 w-4.5 text-[var(--accent-lavender)]" />
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Live Prayer Times', 'مواقيت الصلاة الحية')}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleUseGeolocation}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <Navigation className="h-3.5 w-3.5" />
                {t('Use my location', 'استخدم موقعي')}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder={t('City (e.g. Cairo)', 'المدينة (مثال: القاهرة)')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none focus:border-[var(--accent-lavender)]"
              />
              <input
                type="text"
                value={countryInput}
                onChange={(e) => setCountryInput(e.target.value)}
                placeholder={t('Country (e.g. Egypt)', 'الدولة (مثال: مصر)')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none focus:border-[var(--accent-lavender)]"
              />
              <select
                value={methodInput}
                onChange={(e) => setMethodInput(Number(e.target.value))}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none focus:border-[var(--accent-lavender)]"
              >
                {CALCULATION_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {mode === 'ar' ? m.nameAr : m.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleSaveLocation()}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white hover:opacity-92"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingTimes ? 'animate-spin' : ''}`} />
                {t('Load live times', 'تحديث المواقيت')}
              </button>
            </div>

            {timesError && (
              <p className="rounded-2xl bg-[#FAE7EC]/70 px-3.5 py-2 text-xs text-[#9A425A]">{timesError}</p>
            )}

            {prayerTimes && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-tint-lavender)]/45 px-4 py-2.5 text-xs text-[var(--text-secondary)]">
                <span>
                  <strong>{prayerTimes.locationLabel}</strong> · {prayerTimes.methodName}
                </span>
                <span>{prayerTimes.hijriDate}</span>
              </div>
            )}

            {/* 5 Daily Prayers Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {PRAYER_META.map((p) => {
                const log = dayPrayerMap.get(p.key);
                const done = Boolean(log?.completed);
                const liveTime = prayerTimes?.timings[p.key];
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => void onTogglePrayer(selectedDate, p.key, !done, true)}
                    className={`flex cursor-pointer flex-col items-center gap-2 rounded-3xl border p-4 text-center transition-all ${
                      done
                        ? 'border-[var(--accent-sage)]/60 bg-[var(--bg-tint-sage)]/55'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--accent-lavender)]/50'
                    }`}
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors"
                      style={{
                        borderColor: done ? p.accent : 'var(--border-strong)',
                        backgroundColor: done ? p.accent : 'transparent',
                      }}
                    >
                      {done && <Check className="h-4 w-4 text-[#3F354B]" />}
                    </span>
                    <span className="text-sm font-bold text-[var(--text-primary)]">{t(p.en, p.ar)}</span>
                    <span className="text-base font-semibold text-[var(--text-secondary)]">
                      {liveTime ?? '—'}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {done ? t('Prayed', 'تمت الصلاة') : t('Tap to mark', 'اضغط للتسجيل')}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Optional Gentle Reminder toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-[var(--text-primary)]">
                <Bell className="h-4 w-4 text-[var(--accent-lavender)]" />
                <input
                  type="checkbox"
                  checked={settings.reminderEnabled}
                  onChange={(e) => void onUpdateSettings({reminderEnabled: e.target.checked})}
                  className="accent-[var(--accent-lavender)]"
                />
                <span>{t('Gentle reminder before prayer', 'تذكير لطيف قبل الصلاة')}</span>
              </label>
              {settings.reminderEnabled && (
                <select
                  value={settings.reminderMinutesBefore}
                  onChange={(e) => void onUpdateSettings({reminderMinutesBefore: Number(e.target.value)})}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1 text-xs outline-none"
                >
                  {[5, 10, 15, 20, 30].map((min) => (
                    <option key={min} value={min}>
                      {t(`${min} min before`, `قبل ${min} دقيقة`)}
                    </option>
                  ))}
                </select>
              )}
              {onOpenCompanion && (
                <button
                  type="button"
                  onClick={onOpenCompanion}
                  className="cursor-pointer rounded-xl bg-[var(--bg-tint-lavender)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-lavender)] hover:opacity-90"
                >
                  {t('Full reminder settings', 'إعدادات روح يومي')}
                </button>
              )}
            </div>
          </div>

          {/* Weekly & Monthly History */}
          <div className="youmi-surface rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t('Prayer History', 'سجل الصلوات')}
              </h3>
              <div className="inline-flex rounded-xl bg-[var(--bg-surface-soft)] p-0.5 text-[11px] font-semibold">
                {(['week', 'month'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setHistoryRange(r)}
                    className={`cursor-pointer rounded-lg px-3 py-1 ${
                      historyRange === r ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {r === 'week' ? t('7 days', '٧ أيام') : t('28 days', '٢٨ يومًا')}
                  </button>
                ))}
              </div>
            </div>

            <div className={`grid gap-2 ${historyRange === 'week' ? 'grid-cols-7' : 'grid-cols-7'}`}>
              {historyDates.map((d) => {
                const count = prayerLogs.filter((l) => l.date === d && l.completed).length;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 transition-colors ${
                      selectedDate === d
                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/55'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]'
                    }`}
                  >
                    <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                      {mode === 'ar' ? formatNumber(Number(d.slice(8))) + '/' + formatNumber(Number(d.slice(5, 7))) : d.slice(5)}
                    </span>
                    <span
                      className="h-2.5 w-full max-w-[36px] rounded-full"
                      style={{
                        backgroundColor:
                          count === 5
                            ? 'var(--accent-sage)'
                            : count > 0
                              ? 'var(--accent-lavender)'
                              : 'var(--border-subtle)',
                        opacity: count === 0 ? 0.5 : 0.4 + count * 0.12,
                      }}
                    />
                    <span className="text-[10px] font-semibold text-[var(--text-secondary)] tabular-nums">
                      {formatNumber(count)}/{formatNumber(5)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* QURAN PLANNER TAB */}
      {tab === 'quran' && (
        <div className="space-y-5">
          {/* Khatmah & Daily Goal */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="youmi-surface rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                  <BookOpen className="h-4.5 w-4.5 text-[var(--accent-sage)]" />
                  {t('Khatmah Progress', 'تقدم الختمة')}
                </h2>
                <span className="text-xs font-semibold text-[var(--accent-lavender)] tabular-nums">
                  {formatNumber(khatmahPct)}% {completedKhatmahs > 0 ? `(${formatNumber(completedKhatmahs)} ✓)` : ''}
                </span>
              </div>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent-sage)] to-[var(--accent-lavender)] transition-all"
                  style={{width: `${khatmahPct}%`}}
                />
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {t(
                  `${totalQuranPages} total pages read · 604 pages per complete Khatmah`,
                  `إجمالي ${formatNumber(totalQuranPages)} صفحة · ${formatNumber(604)} صفحة للختمة الكاملة`,
                )}
              </p>
            </div>

            <div className="youmi-surface rounded-3xl p-5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('Daily Quran Goal', 'هدف الورد اليومي')}
              </h2>
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={goalPagesInput}
                  onChange={(e) => setGoalPagesInput(Math.max(1, Number(e.target.value)))}
                  className="w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm font-semibold outline-none tabular-nums"
                />
                <span className="text-xs text-[var(--text-secondary)]">{t('pages / day', 'صفحات يوميًا')}</span>
                <button
                  type="button"
                  onClick={() => void onUpdateSettings({dailyQuranGoalPages: goalPagesInput}).then(() => onNotify(t('Daily goal saved.', 'تم حفظ الهدف اليومي.'), 'success'))}
                  className="ms-auto cursor-pointer rounded-xl bg-[var(--bg-tint-lavender)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {t('Update', 'تحديث')}
                </button>
              </div>
            </div>
          </div>

          {/* Log Reading Session */}
          <div className="youmi-surface rounded-3xl p-5 space-y-4">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('Log Reading Session', 'تسجيل جلسة تلاوة')}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                {t('Surah', 'السورة')}
                <select
                  value={surahNum}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    const s = SURAHS.find((x) => x.number === num) ?? SURAHS[0];
                    setSurahNum(num);
                    setAyahFrom(1);
                    setAyahTo(Math.min(10, s.ayahCount));
                  }}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none"
                >
                  {SURAHS.map((s) => (
                    <option key={s.number} value={s.number}>
                      {mode === 'ar'
                        ? `${formatNumber(s.number)}. سورة ${s.nameAr}`
                        : `${s.number}. ${s.nameEn}`}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('Ayah from', 'من آية')}
                  <input
                    type="number"
                    min={1}
                    max={selectedSurah.ayahCount}
                    value={ayahFrom}
                    onChange={(e) => setAyahFrom(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-2 text-xs outline-none"
                  />
                </label>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('To ayah', 'إلى آية')}
                  <input
                    type="number"
                    min={1}
                    max={selectedSurah.ayahCount}
                    value={ayahTo}
                    onChange={(e) => setAyahTo(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-2 text-xs outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('Juz', 'جزء')}
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={juz}
                    onChange={(e) => setJuz(Math.min(30, Math.max(1, Number(e.target.value))))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-2 text-xs outline-none"
                  />
                </label>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('Pg from', 'من ص')}
                  <input
                    type="number"
                    min={1}
                    max={604}
                    value={pageFrom}
                    onChange={(e) => setPageFrom(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-2 text-xs outline-none"
                  />
                </label>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('Pg to', 'إلى ص')}
                  <input
                    type="number"
                    min={1}
                    max={604}
                    value={pageTo}
                    onChange={(e) => setPageTo(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-2 text-xs outline-none"
                  />
                </label>
              </div>

              <label className="text-xs font-medium text-[var(--text-secondary)]">
                {t('Minutes', 'الدقائق')}
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none"
                />
              </label>
            </div>

            <textarea
              dir="auto"
              value={qReflection}
              onChange={(e) => setQReflection(e.target.value)}
              rows={2}
              placeholder={t('Private reflection on what you read...', 'تأمل شخصي حول ما قرأت...')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-xs outline-none focus:border-[var(--accent-lavender)]"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleLogQuran()}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-xs font-semibold text-white hover:opacity-92"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('Save session', 'حفظ الجلسة')}
              </button>
              <input
                type="text"
                dir="auto"
                value={bmNote}
                onChange={(e) => setBmNote(e.target.value)}
                placeholder={t('Bookmark note (optional)', 'ملاحظة للعلامة المرجعية')}
                className="min-w-[180px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAddCurrentBookmark()}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <Bookmark className="h-3.5 w-3.5" />
                {t('Bookmark', 'حفظ علامة')}
              </button>
            </div>
          </div>

          {/* Bookmarks & Recent Sessions */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="youmi-surface rounded-3xl p-5">
              <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                {t('Bookmarks', 'العلامات المرجعية')}
              </h3>
              {quranBookmarks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t('No bookmarks yet. Save your spot gently anytime.', 'لا توجد علامات مرجعية بعد.')}
                </p>
              ) : (
                <div className="space-y-2">
                  {quranBookmarks.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-start justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{displaySurahName(b.surahName)}</p>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {t(`Ayah ${b.ayah} · Juz ${b.juz} · Page ${b.page}`, `آية ${formatNumber(b.ayah)} · جزء ${formatNumber(b.juz)} · صفحة ${formatNumber(b.page)}`)}
                        </p>
                        {b.note && <p dir="auto" className="mt-1 text-xs text-[var(--text-secondary)]">{b.note}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteBookmark(b.id)}
                        className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover:bg-[#FAE7EC] hover:text-[#C45F7A]"
                        aria-label={t('Remove bookmark', 'حذف العلامة')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="youmi-surface rounded-3xl p-5">
              <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
                {t('Recent Sessions', 'الجلسات الأخيرة')}
              </h3>
              {quranReadings.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t('Log your first reading session above.', 'سجل أول جلسة تلاوة في الأعلى.')}
                </p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pe-1 no-scrollbar">
                  {quranReadings.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{displaySurahName(r.surahName)}</p>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {mode === 'ar'
                            ? `${formatDate(r.date)} · ${formatNumber(r.pagesRead)} ص · ${formatNumber(r.minutes)} د · جزء ${formatNumber(r.juz)}`
                            : `${r.date} · ${r.pagesRead}p · ${r.minutes}m · Juz ${r.juz}`}
                        </p>
                        {r.reflection && (
                          <p dir="auto" className="mt-1 text-xs text-[var(--text-secondary)]">{r.reflection}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteQuranReading(r.id)}
                        className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover:bg-[#FAE7EC] hover:text-[#C45F7A]"
                        aria-label={t('Delete session', 'حذف الجلسة')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADHKAR & DUAS TAB */}
      {tab === 'adhkar' && (
        <div className="space-y-5">
          {/* Category Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {ADHKAR_CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    setShowFavoritesOnly(false);
                    setAdhkarCat(c.key);
                  }}
                  className={`shrink-0 cursor-pointer rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    !showFavoritesOnly && adhkarCat === c.key
                      ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                  }`}
                >
                  {mode === 'ar' ? c.ar : c.en}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowFavoritesOnly((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold ${
                showFavoritesOnly
                  ? 'border-[#DFABB9] bg-[#FAE7EC] text-[#9A425A]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" fill={showFavoritesOnly ? 'currentColor' : 'none'} />
              {t('Favorites', 'المفضلة')}
            </button>
          </div>

          {/* Verified Authentic Adhkar Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {filteredAdhkar.map((item) => {
              const log = adhkarMap.get(item.id);
              const count = log?.count ?? 0;
              const completed = Boolean(log?.completed || count >= item.targetCount);
              const isFav = adhkarFavorites.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`youmi-surface flex flex-col justify-between rounded-3xl border p-5 transition-colors ${
                    completed ? 'border-[var(--accent-sage)]/55 bg-[var(--bg-tint-sage)]/30' : 'border-[var(--border-subtle)]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-semibold text-[var(--text-muted)]">{item.reference}</span>
                      <button
                        type="button"
                        onClick={() => void onToggleAdhkarFavorite(item.id)}
                        className="cursor-pointer rounded-lg p-1 text-[#C45F7A] hover:bg-[#FAE7EC]/60"
                        aria-label={t('Toggle favorite', 'إضافة أو إزالة من المفضلة')}
                      >
                        <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <p
                      dir="rtl"
                      className="font-quran mt-3 text-start text-[20px] leading-[2.2] text-[var(--text-primary)]"
                    >
                      {item.arabic}
                    </p>
                    {mode !== 'ar' && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {item.translation}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = count + 1;
                          void onUpdateAdhkar(selectedDate, item.id, item.category, next, next >= item.targetCount);
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-lavender)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-92"
                      >
                        <span>{completed ? <Check className="h-3.5 w-3.5" /> : `+${formatNumber(1)}`}</span>
                        <span className="tabular-nums">
                          {formatNumber(count)} / {formatNumber(item.targetCount)}
                        </span>
                      </button>
                      {count > 0 && (
                        <button
                          type="button"
                          onClick={() => void onUpdateAdhkar(selectedDate, item.id, item.category, 0, false)}
                          className="cursor-pointer rounded-xl border border-[var(--border-subtle)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          title={t('Reset', 'إعادة')}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {completed && (
                      <span className="text-[11px] font-semibold text-[var(--accent-sage)]">
                        {t('Completed', 'مكتمل')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Personal Duas Section */}
          <div className="youmi-surface rounded-3xl p-5 space-y-4">
            <h3 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <Sparkles className="h-4.5 w-4.5 text-[var(--accent-lavender)]" />
              {t('Personal Duas', 'أدعيتي الخاصة')}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                dir="auto"
                value={duaTitle}
                onChange={(e) => setDuaTitle(e.target.value)}
                placeholder={t('Title (e.g. For family & ease)', 'العنوان (مثال: للعائلة والتيسير)')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none sm:col-span-2"
              />
              <textarea
                dir="rtl"
                value={duaArabic}
                onChange={(e) => setDuaArabic(e.target.value)}
                rows={2}
                placeholder="الدعاء بالعربية (اختياري)"
                className="font-arabic rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm outline-none"
              />
              <textarea
                dir="auto"
                value={duaTranslation}
                onChange={(e) => setDuaTranslation(e.target.value)}
                rows={2}
                placeholder={t('English notes or meaning (optional)', 'ملاحظات أو معنى إضافي (اختياري)')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleCreateDua()}
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white hover:opacity-92"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('Add personal dua', 'إضافة دعاء خاص')}
            </button>

            {personalDuas.length > 0 && (
              <div className="grid gap-3 pt-2 md:grid-cols-2">
                {personalDuas.map((dua) => (
                  <div
                    key={dua.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p dir="auto" className="text-sm font-bold text-[var(--text-primary)]">{dua.title}</p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void onTogglePersonalDuaFavorite(dua)}
                          className="cursor-pointer rounded-lg p-1 text-[#C45F7A]"
                          aria-label={t('Favorite dua', 'تفضيل الدعاء')}
                        >
                          <Heart className="h-3.5 w-3.5" fill={dua.isFavorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeletePersonalDua(dua.id)}
                          className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover:text-[#C45F7A]"
                          aria-label={t('Delete dua', 'حذف الدعاء')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {dua.arabicText && (
                      <p dir="rtl" className="font-arabic mt-2 text-start text-base leading-relaxed text-[var(--text-primary)]">
                        {dua.arabicText}
                      </p>
                    )}
                    {dua.translation && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {dua.translation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ISLAMIC HABITS TAB (integrated with YOUMI's Flower Garden) */}
      {tab === 'habits' && (
        <div className="space-y-5">
          <div className="youmi-surface rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                  <Flower2 className="h-4.5 w-4.5 text-[var(--accent-sage)]" />
                  {t('Blooming Worship Habits', 'عادات العبادة المزهرة')}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {t(
                    'Synced with your YOUMI Orchard — every gentle day helps your flowers bloom.',
                    'متزامنة مع بستان يومي — كل يوم هادئ يساعد أزهارك على التفتح.',
                  )}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ibadahHabits.map((h) => {
                const bloomed = habitLogs.some((l) => l.habitId === h.id && l.date === selectedDate);
                const totalDays = habitLogs.filter((l) => l.habitId === h.id).length;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => void onToggleHabit(h.id, selectedDate)}
                    className={`flex cursor-pointer items-center gap-3.5 rounded-3xl border p-4 text-start transition-all ${
                      bloomed
                        ? 'border-[var(--accent-sage)]/55 bg-[var(--bg-tint-sage)]/45'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--accent-lavender)]/45'
                    }`}
                  >
                    <FlowerIcon type={h.flowerType} color={h.color} bloomed={bloomed} size={46} animate />
                    <div className="min-w-0">
                      <p dir="auto" className="truncate text-sm font-bold text-[var(--text-primary)]">{h.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {bloomed ? t('Bloomed today', 'تفتحت اليوم') : t('Tap to bloom', 'اضغط للتفتح')} · {formatNumber(totalDays)} {t('days', 'يوم')}
                      </p>
                    </div>
                  </button>
                );
              })}

              {ibadahHabits.length === 0 && (
                <p className="col-span-full text-xs text-[var(--text-muted)]">
                  {t('Plant your first gentle worship habit below.', 'ازرع أول عادة عبادة لطيفة في الأسفل.')}
                </p>
              )}
            </div>

            {/* Add Islamic Habit */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
              <input
                type="text"
                dir="auto"
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder={t('e.g. Witr Prayer, Charity, Evening Dhikr', 'مثال: صلاة الوتر، صدقة، أذكار المساء')}
                className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-xs outline-none focus:border-[var(--accent-lavender)] sm:min-w-[200px] sm:flex-1"
              />
              <select
                value={habitFlower}
                onChange={(e) => setHabitFlower(e.target.value as FlowerType)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs outline-none"
              >
                {(['lotus', 'lavender', 'cherry', 'chamomile', 'rose', 'tulip', 'daisy', 'sunflower'] as FlowerType[]).map((f) => (
                  <option key={f} value={f}>
                    {translateLookup(
                      Object.fromEntries(Object.entries(FLOWER_LABELS).map(([k, v]) => [k, v.label])),
                      f,
                      mode,
                    )}
                  </option>
                ))}
              </select>
              <div className="flex gap-1">
                {['#B8CEB2', '#A995D1', '#F1C5D0', '#E7C87E'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setHabitColor(c)}
                    style={{backgroundColor: c}}
                    className={`h-7 w-7 cursor-pointer rounded-full border ${
                      habitColor === c ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/40' : 'border-black/10'
                    }`}
                    aria-label={t('Select color', 'اختيار اللون')}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleCreateHabitSubmit()}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('Plant flower', 'ازرع زهرة')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
