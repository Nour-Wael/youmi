import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Clock,
  Flower2,
  Globe,
  Heart,
  Info,
  MapPin,
  Moon,
  Navigation,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {authFetch} from '../../lib/auth-client.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {
  ADHKAR_CATEGORIES,
  CALCULATION_METHODS,
  PRAYER_META,
  VERIFIED_ADHKAR,
} from '../../lib/ibadahData.ts';
import {
  getCachedPrayerTimes,
  getCompanionSettings,
  saveCachedPrayerTimes,
  saveCompanionSettings,
} from '../../lib/localRepository.ts';
import {
  NOTIFICATION_SOUND_OPTIONS,
  playNotificationSound,
} from '../../lib/notificationSounds.ts';
import {
  buildPersonalizedNotification,
  createDefaultCompanionSettings,
  detectBrowserTimezone,
  formatMinutesCountdown,
  getCurrentTimeInTimezone,
  getDayOfWeekInTimezone,
  getDefaultSelectedDaysForFrequency,
  getLocalDateInTimezone,
  getNextPrayerCountdown,
  getNotificationSupportStatus,
  HABIT_COMPLETE_MESSAGES,
  HABIT_MISSED_MESSAGES,
  isWithinQuietHours,
  makeLocationCacheKey,
  MOTIVATIONAL_MESSAGES,
  pickNextMotivationalMessage,
  QUICK_CITY_PRESETS,
  resolveNotificationLanguage,
  sendLocalPreviewNotification,
  WEEKDAY_OPTIONS,
  type NotificationCategoryKind,
  type NotificationSupportStatus,
} from '../../lib/spiritualCompanion.ts';
import type {
  AdhkarCategory,
  AdhkarLog,
  CompanionNotificationSettings,
  CompanionTab,
  Habit,
  HabitLog,
  IbadahSettings,
  LeadTimeMinutes,
  MotivationFrequency,
  NotificationSoundId,
  PrayerKey,
  PrayerLog,
  PrayerTimesResponse,
} from '../../types/planner.ts';
import {FlowerIcon} from '../BotanicalSVGs.tsx';
import {LocalPersonalizationCard} from '../settings/LocalPersonalizationCard.tsx';

const SPIRITUAL_BANNER = '/src/assets/images/storybook_ibadah_banner_1798052952772.jpg';

interface SpiritualCompanionViewProps {
  profileId: string;
  todayIso: string;
  initialTab?: CompanionTab;
  initialAdhkarCat?: AdhkarCategory;
  ibadahSettings: IbadahSettings;
  prayerLogs: PrayerLog[];
  adhkarLogs: AdhkarLog[];
  adhkarFavorites: string[];
  habits: Habit[];
  habitLogs: HabitLog[];
  onUpdateIbadahSettings: (patch: Partial<IbadahSettings>) => Promise<void>;
  onTogglePrayer: (date: string, prayerKey: PrayerKey, completed: boolean, onTime?: boolean) => Promise<void>;
  onUpdateAdhkar: (
    date: string,
    dhikrId: string,
    category: AdhkarCategory,
    count: number,
    completed: boolean,
  ) => Promise<void>;
  onToggleAdhkarFavorite: (dhikrId: string) => Promise<void>;
  onToggleHabit: (habitId: number, date: string) => Promise<void>;
  onUpdateHabit: (id: number, patch: Partial<Omit<Habit, 'id' | 'createdAt'>>) => Promise<void>;
  onOpenIbadah: () => void;
  onCompanionSettingsChanged?: (next: CompanionNotificationSettings) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        checked ? 'bg-[var(--accent-lavender)]' : 'bg-[var(--border-subtle)]'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform ${
          checked
            ? 'translate-x-5.5 rtl:-translate-x-5.5'
            : 'translate-x-0.5 rtl:-translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function SpiritualCompanionView({
  profileId,
  todayIso,
  initialTab = 'overview',
  initialAdhkarCat = 'morning',
  ibadahSettings,
  prayerLogs,
  adhkarLogs,
  adhkarFavorites,
  habits,
  habitLogs,
  onUpdateIbadahSettings,
  onTogglePrayer,
  onUpdateAdhkar,
  onToggleAdhkarFavorite,
  onToggleHabit,
  onUpdateHabit,
  onOpenIbadah,
  onCompanionSettingsChanged,
  onNotify,
}: SpiritualCompanionViewProps) {
  const {t, mode, formatNumber} = useLanguage();
  const isAr = mode === 'ar';

  const [tab, setTab] = useState<CompanionTab>(initialTab);
  const [adhkarCat, setAdhkarCat] = useState<AdhkarCategory>(initialAdhkarCat);
  const [showFavOnly, setShowFavOnly] = useState(false);

  const [settings, setSettings] = useState<CompanionNotificationSettings>(() =>
    createDefaultCompanionSettings(ibadahSettings),
  );
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResponse | null>(null);
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerError, setPrayerError] = useState<string | null>(null);
  const [cityInput, setCityInput] = useState(ibadahSettings.city);
  const [countryInput, setCountryInput] = useState(ibadahSettings.country);
  const [methodInput, setMethodInput] = useState(ibadahSettings.calculationMethod || 5);
  const [locating, setLocating] = useState(false);

  const [supportStatus, setSupportStatus] = useState<NotificationSupportStatus>(() =>
    getNotificationSupportStatus(),
  );
  const [testingPush, setTestingPush] = useState(false);
  const [previewCategory, setPreviewCategory] =
    useState<NotificationCategoryKind>('morning_greeting');
  const [previewingSoundId, setPreviewingSoundId] = useState<NotificationSoundId | null>(null);
  const [clockTick, setClockTick] = useState(0);

  // Sync deep-link props when parent changes them
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  useEffect(() => {
    setAdhkarCat(initialAdhkarCat);
  }, [initialAdhkarCat]);

  useEffect(() => {
    setCityInput(ibadahSettings.city);
    setCountryInput(ibadahSettings.country);
    setMethodInput(ibadahSettings.calculationMethod || 5);
  }, [ibadahSettings.city, ibadahSettings.country, ibadahSettings.calculationMethod]);

  // Minute ticker for live next-prayer countdown & quiet-hours badge
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((v) => v + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Load companion settings from additive IndexedDB store (strictly scoped to profileId)
  useEffect(() => {
    let active = true;
    setSettingsLoaded(false);
    void (async () => {
      try {
        const loaded = await getCompanionSettings(profileId, ibadahSettings);
        if (!active) return;
        setSettings(loaded);
        onCompanionSettingsChanged?.(loaded);
      } catch {
        // Keep safe defaults in memory if storage fails
      } finally {
        if (active) setSettingsLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const persistSettings = useCallback(
    async (patch: Partial<CompanionNotificationSettings>) => {
      const next: CompanionNotificationSettings = {
        ...settings,
        ...patch,
        prayerToggles: patch.prayerToggles
          ? {...settings.prayerToggles, ...patch.prayerToggles}
          : settings.prayerToggles,
        motivationWindows: patch.motivationWindows
          ? {...settings.motivationWindows, ...patch.motivationWindows}
          : settings.motivationWindows,
        habitOverrides: patch.habitOverrides
          ? {...settings.habitOverrides, ...patch.habitOverrides}
          : settings.habitOverrides,
        updatedAt: new Date().toISOString(),
      };
      setSettings(next);
      onCompanionSettingsChanged?.(next);
      try {
        await saveCompanionSettings(profileId, next);
      } catch {
        onNotify(
          t('Could not save reminder settings locally.', 'تعذر حفظ إعدادات التذكير محليًا.'),
          'error',
        );
      }
    },
    [settings, profileId, onCompanionSettingsChanged, onNotify, t],
  );

  // Local date & time inside user's active timezone
  const activeTimezone = settings.timezone || detectBrowserTimezone();
  const tzTodayIso = useMemo(
    () => getLocalDateInTimezone(activeTimezone, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTimezone, clockTick],
  );
  const tzNowHHMM = useMemo(
    () => getCurrentTimeInTimezone(activeTimezone, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTimezone, clockTick],
  );
  const tzDayOfWeek = useMemo(
    () => getDayOfWeekInTimezone(activeTimezone, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTimezone, clockTick],
  );

  // Load cached prayer times or refresh live from AlAdhan proxy (never hardcoded!)
  const fetchPrayerTimes = useCallback(
    async (forceRefresh = false) => {
      const hasGeo = Boolean(ibadahSettings.latitude.trim() && ibadahSettings.longitude.trim());
      const hasCity = Boolean(ibadahSettings.city.trim() && ibadahSettings.country.trim());
      if (!hasGeo && !hasCity) {
        setPrayerTimes(null);
        setPrayerError(null);
        return;
      }

      const locKey = makeLocationCacheKey(ibadahSettings);
      if (!forceRefresh) {
        try {
          const cached = await getCachedPrayerTimes(profileId);
          if (
            cached &&
            cached.locationKey === locKey &&
            cached.date === tzTodayIso &&
            cached.prayerTimes
          ) {
            setPrayerTimes(cached.prayerTimes);
            setPrayerError(null);
            return;
          }
        } catch {
          // Proceed to network fetch
        }
      }

      setPrayerLoading(true);
      setPrayerError(null);
      try {
        const qs = new URLSearchParams({
          date: tzTodayIso,
          method: String(ibadahSettings.calculationMethod || 5),
        });
        if (hasGeo) {
          qs.set('lat', ibadahSettings.latitude.trim());
          qs.set('lng', ibadahSettings.longitude.trim());
        }
        if (ibadahSettings.city.trim()) qs.set('city', ibadahSettings.city.trim());
        if (ibadahSettings.country.trim()) qs.set('country', ibadahSettings.country.trim());

        const res = await authFetch(`/api/ibadah/prayer-times?${qs.toString()}`);
        const json = (await res.json().catch(() => ({}))) as {
          prayerTimes?: PrayerTimesResponse;
          error?: string;
        };
        if (!res.ok || !json.prayerTimes) {
          throw new Error(
            json.error || t('Could not load live prayer times.', 'تعذر تحميل مواقيت الصلاة الآن.'),
          );
        }
        setPrayerTimes(json.prayerTimes);

        const resolvedTz = json.prayerTimes.timezone || activeTimezone;
        await saveCachedPrayerTimes(profileId, {
          date: getLocalDateInTimezone(resolvedTz, new Date()),
          locationKey: locKey,
          timezone: resolvedTz,
          prayerTimes: json.prayerTimes,
          fetchedAt: new Date().toISOString(),
        });

        // Keep timezone synced cleanly when location changes to a new region
        if (json.prayerTimes.timezone && json.prayerTimes.timezone !== settings.timezone) {
          void persistSettings({timezone: json.prayerTimes.timezone});
        }
      } catch (err) {
        setPrayerError(
          err instanceof Error
            ? err.message
            : t('Could not load live prayer times.', 'تعذر تحميل مواقيت الصلاة الآن.'),
        );
      } finally {
        setPrayerLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      profileId,
      tzTodayIso,
      ibadahSettings.city,
      ibadahSettings.country,
      ibadahSettings.latitude,
      ibadahSettings.longitude,
      ibadahSettings.calculationMethod,
      activeTimezone,
    ],
  );

  useEffect(() => {
    if (!settingsLoaded) return;
    void fetchPrayerTimes(false);
  }, [settingsLoaded, fetchPrayerTimes]);

  // Daily gentle motivational message with anti-repeat memory
  const activeDailyMotivation = useMemo(() => {
    if (settings.lastDailyMessageId) {
      const found = MOTIVATIONAL_MESSAGES.find((m) => m.id === settings.lastDailyMessageId);
      if (found && settings.lastDailyMessageDate === tzTodayIso) {
        return found;
      }
    }
    return MOTIVATIONAL_MESSAGES[0];
  }, [settings.lastDailyMessageId, settings.lastDailyMessageDate, tzTodayIso]);

  useEffect(() => {
    if (!settingsLoaded) return;
    if (settings.lastDailyMessageDate === tzTodayIso && settings.lastDailyMessageId) return;
    const {message, nextSeenIds} = pickNextMotivationalMessage(
      settings.seenMotivationIds,
      tzNowHHMM,
      settings.lastDailyMessageId,
    );
    void persistSettings({
      lastDailyMessageId: message.id,
      lastDailyMessageDate: tzTodayIso,
      seenMotivationIds: nextSeenIds,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLoaded, tzTodayIso]);

  const handleShuffleMotivation = () => {
    const {message, nextSeenIds} = pickNextMotivationalMessage(
      settings.seenMotivationIds,
      tzNowHHMM,
      activeDailyMotivation.id,
    );
    void persistSettings({
      lastDailyMessageId: message.id,
      lastDailyMessageDate: tzTodayIso,
      seenMotivationIds: nextSeenIds,
    });
  };

  // Next prayer countdown
  const nextPrayer = useMemo(
    () => getNextPrayerCountdown(prayerTimes, activeTimezone, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prayerTimes, activeTimezone, clockTick],
  );

  const prayerLogMap = useMemo(() => {
    const m = new Map<PrayerKey, PrayerLog>();
    for (const log of prayerLogs) {
      if (log.date === todayIso) m.set(log.prayerKey, log);
    }
    return m;
  }, [prayerLogs, todayIso]);

  const adhkarMap = useMemo(() => {
    const m = new Map<string, AdhkarLog>();
    for (const log of adhkarLogs) {
      if (log.date === todayIso) m.set(log.dhikrId, log);
    }
    return m;
  }, [adhkarLogs, todayIso]);

  const favSet = useMemo(() => new Set(adhkarFavorites), [adhkarFavorites]);

  const morningItems = useMemo(() => VERIFIED_ADHKAR.filter((d) => d.category === 'morning'), []);
  const eveningItems = useMemo(() => VERIFIED_ADHKAR.filter((d) => d.category === 'evening'), []);
  const morningDone = morningItems.filter((d) => adhkarMap.get(d.id)?.completed).length;
  const eveningDone = eveningItems.filter((d) => adhkarMap.get(d.id)?.completed).length;

  const filteredAdhkar = useMemo(
    () =>
      VERIFIED_ADHKAR.filter((item) => {
        if (item.category !== adhkarCat) return false;
        if (showFavOnly && !favSet.has(item.id)) return false;
        return true;
      }),
    [adhkarCat, showFavOnly, favSet],
  );

  const activeCategoryItems = useMemo(
    () => VERIFIED_ADHKAR.filter((d) => d.category === adhkarCat),
    [adhkarCat],
  );
  const activeCategoryDone = activeCategoryItems.filter((d) => adhkarMap.get(d.id)?.completed).length;

  const completedHabitsToday = useMemo(() => {
    const set = new Set<number>();
    for (const log of habitLogs) {
      if (log.date === todayIso) set.add(log.habitId);
    }
    return set;
  }, [habitLogs, todayIso]);

  const quietNow =
    settings.quietHoursEnabled &&
    isWithinQuietHours(tzNowHHMM, settings.quietHoursStart, settings.quietHoursEnd);

  // Explicit user location detection
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      onNotify(
        t('Location detection is not supported on this device.', 'تحديد الموقع غير مدعوم على هذا الجهاز.'),
        'error',
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await onUpdateIbadahSettings({
            latitude: pos.coords.latitude.toFixed(4),
            longitude: pos.coords.longitude.toFixed(4),
            calculationMethod: methodInput,
          });
          onNotify(
            t('Location updated — refreshing prayer times.', 'تم تحديث موقعك — جارٍ تحديث المواقيت.'),
            'success',
          );
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        onNotify(
          t(
            'Permission denied. Please choose your city manually.',
            'تم رفض إذن الموقع. يمكنك اختيار المدينة يدويًا.',
          ),
          'error',
        );
      },
      {enableHighAccuracy: false, timeout: 10_000},
    );
  };

  const handleSaveCityLocation = async (city = cityInput, country = countryInput, method = methodInput) => {
    const c = city.trim();
    const co = country.trim();
    if (!c || !co) {
      onNotify(t('Please enter both city and country.', 'يرجى إدخال المدينة والدولة.'), 'error');
      return;
    }
    setCityInput(c);
    setCountryInput(co);
    setMethodInput(method);
    await onUpdateIbadahSettings({
      city: c,
      country: co,
      latitude: '',
      longitude: '',
      calculationMethod: method,
    });
    onNotify(t('Location saved.', 'تم حفظ الموقع.'), 'success');
  };

  const handleApplyCityPreset = async (preset: (typeof QUICK_CITY_PRESETS)[number]) => {
    setCityInput(preset.city);
    setCountryInput(preset.country);
    setMethodInput(preset.suggestedMethod);
    await onUpdateIbadahSettings({
      city: preset.city,
      country: preset.country,
      latitude: '',
      longitude: '',
      calculationMethod: preset.suggestedMethod,
    });
    await persistSettings({timezone: preset.timezone});
    onNotify(
      t(`Set to ${preset.labelEn} · Method updated.`, `تم اختيار ${preset.labelAr}.`),
      'success',
    );
  };

  // Explicit permission request ONLY when user toggles Master ON
  const handleToggleMaster = async (next: boolean) => {
    if (!next) {
      await persistSettings({masterEnabled: false});
      await onUpdateIbadahSettings({reminderEnabled: false});
      return;
    }
    const status = getNotificationSupportStatus();
    setSupportStatus(status);
    if (status.needsIOSHomeScreen) {
      onNotify(
        t(
          'On iPhone/iPad, please add YOUMI to your Home Screen from Safari first.',
          'على آيفون وآيباد، يُرجى إضافة يومي للشاشة الرئيسية من سفاري أولًا.',
        ),
        'info',
      );
      await persistSettings({masterEnabled: true});
      return;
    }
    if ('Notification' in window && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      setSupportStatus(getNotificationSupportStatus());
      if (perm !== 'granted') {
        onNotify(
          t(
            'Notifications were blocked by the browser. You can allow them anytime in browser settings.',
            'تم حظر الإشعارات من المتصفح. يمكنك السماح بها لاحقًا من إعدادات المتصفح.',
          ),
          'info',
        );
        return;
      }
    }
    await persistSettings({masterEnabled: true});
    await onUpdateIbadahSettings({
      reminderEnabled: settings.prayerEnabled,
      reminderMinutesBefore: settings.prayerMinutesBefore || 10,
    });
    onNotify(t('Spiritual reminders enabled.', 'تم تفعيل تذكيرات روح يومي.'), 'success');
  };

  const handlePreviewSound = async (soundId: NotificationSoundId) => {
    setPreviewingSoundId(soundId);
    const res = await playNotificationSound(soundId, settings.soundVolume ?? 0.65);
    window.setTimeout(() => {
      setPreviewingSoundId((cur) => (cur === soundId ? null : cur));
    }, 900);
    if (!res.ok) {
      onNotify(
        t(
          'Sound preview is unavailable in this browser or blocked until you interact.',
          'معاينة الصوت غير متاحة أو مقيدة من إعدادات المتصفح.',
        ),
        'info',
      );
    }
  };

  const handleTestNotification = async () => {
    setTestingPush(true);
    try {
      const notifLang = resolveNotificationLanguage(settings.notificationLanguage, mode);
      const preview = buildPersonalizedNotification({
        category: previewCategory,
        lang: notifLang,
        preferredName: settings.preferredName,
        personalizeEnabled: settings.personalizeNotifications ?? true,
        forceIncludeName: true,
      });
      const isPrayerSilent = previewCategory === 'prayer' && Boolean(settings.prayerSilent);
      const shouldPlaySound = settings.soundEnabled !== false && !isPrayerSilent;

      const targetUrl =
        previewCategory === 'evening_adhkar'
          ? '/?section=companion&tab=adhkar&adhkar=evening'
          : previewCategory === 'morning_adhkar'
            ? '/?section=companion&tab=adhkar&adhkar=morning'
            : previewCategory === 'prayer'
              ? '/?section=companion&tab=overview'
              : previewCategory === 'habit'
                ? '/?section=companion&tab=habits'
                : previewCategory === 'task'
                  ? '/?section=planner'
                  : '/?section=companion&tab=overview';

      const result = await sendLocalPreviewNotification({
        title: preview.title,
        body: preview.body,
        dir: preview.dir,
        lang: preview.lang,
        url: targetUrl,
        silent: !shouldPlaySound,
      });
      if (result.ok && shouldPlaySound) {
        void playNotificationSound(settings.soundId ?? 'soft-chime', settings.soundVolume ?? 0.65);
      }
      setSupportStatus(getNotificationSupportStatus());
      if (result.ok) {
        onNotify(
          isPrayerSilent
            ? t(
                'Silent prayer preview notification sent.',
                'تم إرسال معاينة صامتة لتذكير الصلاة.',
              )
            : t(
                'Local preview notification sent.',
                'تم إرسال إشعار المعاينة المحلي.',
              ),
          'success',
        );
      } else if (result.reason === 'ios_install_required') {
        onNotify(
          t(
            'Add YOUMI to your Home Screen in Safari to enable iOS notifications.',
            'أضيفي يومي للشاشة الرئيسية عبر سفاري لتفعيل إشعارات آيفون.',
          ),
          'info',
        );
      } else if (result.reason === 'denied') {
        onNotify(
          t(
            'Permission is denied. Enable notifications in your browser or device settings.',
            'تم رفض الإذن. فعّلي الإشعارات من إعدادات المتصفح أو الجهاز.',
          ),
          'error',
        );
      } else {
        onNotify(
          t('Notifications are not supported in this browser.', 'الإشعارات غير مدعومة في هذا المتصفح.'),
          'error',
        );
      }
    } finally {
      setTestingPush(false);
    }
  };

  const updateHabitOverride = (
    habit: Habit,
    patch: Partial<{enabled: boolean; time: string; selectedDays: number[]}>,
  ) => {
    const existing = settings.habitOverrides[habit.id] ?? {
      enabled: Boolean(habit.reminderTime),
      time: habit.reminderTime || '08:00',
      selectedDays: habit.selectedDays ?? getDefaultSelectedDaysForFrequency(habit.frequency),
    };
    const nextOverride = {...existing, ...patch};
    void persistSettings({
      habitOverrides: {
        ...settings.habitOverrides,
        [habit.id]: nextOverride,
      },
    });
    // Keep existing habit reminderTime & selectedDays synchronized in IndexedDB
    if (patch.time !== undefined || patch.selectedDays !== undefined) {
      void onUpdateHabit(habit.id, {
        ...(patch.time !== undefined ? {reminderTime: patch.time} : {}),
        ...(patch.selectedDays !== undefined ? {selectedDays: patch.selectedDays} : {}),
      });
    }
  };

  const toggleHabitDay = (habit: Habit, day: number) => {
    const override = settings.habitOverrides[habit.id];
    const currentDays =
      override?.selectedDays ??
      habit.selectedDays ??
      getDefaultSelectedDaysForFrequency(habit.frequency);
    const exists = currentDays.includes(day);
    const nextDays = exists ? currentDays.filter((d) => d !== day) : [...currentDays, day];
    updateHabitOverride(habit, {selectedDays: nextDays.length > 0 ? nextDays : [day]});
  };

  const tabs: Array<{id: CompanionTab; en: string; ar: string; icon: typeof Sparkles}> = [
    {id: 'overview', en: 'Today', ar: 'اليوم', icon: Sparkles},
    {id: 'adhkar', en: 'Adhkar', ar: 'الأذكار', icon: Sun},
    {id: 'habits', en: 'Habit Reminders', ar: 'تذكير العادات', icon: Flower2},
    {id: 'settings', en: 'Notifications', ar: 'الإشعارات', icon: Bell},
  ];

  return (
    <div className="animate-fade-rise mx-auto max-w-5xl space-y-5 pb-10">
      {/* Warm Pastel Storybook Hero Banner */}
      <div className="youmi-surface relative overflow-hidden rounded-[28px] border border-[var(--border-subtle)] shadow-[0_18px_48px_-28px_rgba(81,68,95,0.28)]">
        <div className="relative h-44 w-full overflow-hidden sm:h-52">
          <img
            src={SPIRITUAL_BANNER}
            alt={t('Peaceful morning sky with soft clouds and botanicals', 'سماء صباحية هادئة وزهور ناعمة')}
            className="h-full w-full object-cover object-center"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(35,28,48,0.12) 0%, rgba(35,28,48,0.34) 65%, var(--bg-surface) 100%)',
            }}
          />
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 px-5 pb-4 sm:px-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/88 px-3 py-1 text-[11px] font-bold text-[#6B548B] shadow-xs backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-[#A995D1]" />
                {t('My Daily Spiritual Companion', 'رفيقكِ الروحي اليومي')}
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {mode === 'ar' ? 'روح يومي' : 'Rouh Youmi'}
              </h1>
            </div>
            <button
              type="button"
              onClick={onOpenIbadah}
              className="cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs backdrop-blur-sm hover:bg-[var(--bg-tint-lavender)]"
            >
              {t('Open Quran & Ibadah', 'فتح القرآن وعباداتي')}
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  active
                    ? 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{t(item.en, item.ar)}</span>
              </button>
            );
          })}
          {quietNow && (
            <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-[#EAE3F6] px-3 py-1 text-[11px] font-semibold text-[#5E4A7D] dark:bg-[#3A314A] dark:text-[#DFD4F5]">
              <Moon className="h-3.5 w-3.5" />
              {t('Quiet hours active', 'ساعات الهدوء مفعّلة')}
            </span>
          )}
        </div>
      </div>

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* Daily Gentle Motivation Card */}
          <div className="youmi-surface relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-br from-[#FAF3F8] via-[var(--bg-surface)] to-[#F2EEF9] p-5 sm:p-6 dark:from-[#2F2739] dark:via-[var(--bg-surface)] dark:to-[#282233]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[var(--accent-lavender)]">
                  <Heart className="h-3.5 w-3.5" />
                  {t('A gentle word for today', 'رسالة لطيفة ليومكِ')}
                </p>
                {mode === 'ar' ? (
                  <p dir="rtl" className="font-arabic text-start text-xl leading-[1.65] font-bold text-[var(--text-primary)] sm:text-2xl">
                    «{activeDailyMotivation.ar}»
                  </p>
                ) : (
                  <p
                    dir="ltr"
                    className="text-start text-lg font-bold text-[var(--text-primary)] sm:text-xl"
                  >
                    “{activeDailyMotivation.en}”
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleShuffleMotivation}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs transition-colors hover:bg-[var(--bg-tint-lavender)]"
              >
                <Shuffle className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                {t('Another message', 'رسالة أخرى')}
              </button>
            </div>
          </div>

          {/* Next Prayer & Five Daily Prayers */}
          <div className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('Daily Prayer Times', 'مواقيت الصلاة اليوم')}
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                  <span>
                    {prayerTimes?.locationLabel ||
                      (ibadahSettings.city
                        ? `${ibadahSettings.city}, ${ibadahSettings.country}`
                        : t('Set your location for live prayer times', 'حددي موقعكِ لعرض المواقيت الحية'))}
                  </span>
                  {prayerTimes?.hijriDate && (
                    <>
                      <span>·</span>
                      <span>{prayerTimes.hijriDate}</span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {nextPrayer && (
                  <span className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--bg-tint-lavender)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-lavender)]">
                    <Clock className="h-3.5 w-3.5" />
                    {(() => {
                      const meta = PRAYER_META.find((p) => p.key === nextPrayer.prayerKey);
                      const label = meta ? t(meta.en, meta.ar) : nextPrayer.prayerKey;
                      const cd = formatMinutesCountdown(nextPrayer.minutesRemaining, isAr);
                      return isAr
                        ? `القادمة: ${label} بعد ${cd}`
                        : `Next: ${label} in ${cd}`;
                    })()}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void fetchPrayerTimes(true)}
                  disabled={prayerLoading}
                  className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                  aria-label={t('Refresh prayer times', 'تحديث مواقيت الصلاة')}
                  title={t('Refresh prayer times', 'تحديث مواقيت الصلاة')}
                >
                  <RefreshCw className={`h-4 w-4 ${prayerLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {!prayerTimes && !prayerLoading && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/70 p-4">
                <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                  {prayerError ||
                    t(
                      'Choose Cairo or any city, or allow location access to load accurate live times via AlAdhan (Egyptian Survey method default).',
                      'اختاري القاهرة أو مدينتكِ أو اسمحي بتحديد الموقع لجلب المواقيت الحية الدقيقة عبر AlAdhan (الهيئة المصرية العامة للمساحة افتراضيًا).',
                    )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleApplyCityPreset(QUICK_CITY_PRESETS[0])}
                    className="cursor-pointer rounded-xl bg-[var(--accent-lavender)] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    {t('Use Cairo, Egypt', 'استخدام القاهرة، مصر')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('settings')}
                    className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t('Other city / GPS', 'مدينة أخرى / موقعي')}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {PRAYER_META.map((p) => {
                const time = prayerTimes?.timings[p.key];
                const done = prayerLogMap.get(p.key)?.completed ?? false;
                const bellOn = settings.masterEnabled && settings.prayerEnabled && settings.prayerToggles[p.key];
                const isNext = nextPrayer?.prayerKey === p.key && !nextPrayer.isTomorrow;
                return (
                  <div
                    key={p.key}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 transition-all ${
                      isNext
                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/45 shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--text-primary)]">
                        {t(p.en, p.ar)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void persistSettings({
                            prayerToggles: {
                              ...settings.prayerToggles,
                              [p.key]: !settings.prayerToggles[p.key],
                            },
                          });
                        }}
                        className={`cursor-pointer rounded-lg p-1.5 transition-colors ${
                          settings.prayerToggles[p.key]
                            ? 'bg-[var(--bg-surface)] text-[var(--accent-lavender)]'
                            : 'text-[var(--text-muted)] opacity-60'
                        }`}
                        title={
                          settings.prayerToggles[p.key]
                            ? t('Prayer reminder enabled', 'تذكير الصلاة مفعّل')
                            : t('Prayer reminder muted', 'تذكير الصلاة مكتوم')
                        }
                        aria-label={t(`Toggle ${p.en} reminder`, `تبديل تذكير ${p.ar}`)}
                      >
                        {bellOn ? (
                          <BellRing className="h-3.5 w-3.5" />
                        ) : settings.prayerToggles[p.key] ? (
                          <Bell className="h-3.5 w-3.5" />
                        ) : (
                          <BellOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <p dir="ltr" className="my-2 text-start text-lg font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                      {time || '—'}
                    </p>

                    <button
                      type="button"
                      onClick={() => void onTogglePrayer(todayIso, p.key, !done, true)}
                      className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        done
                          ? 'bg-[#B8CEB2]/45 text-[#2E4D29] dark:bg-[#2F462B] dark:text-[#CBE3C6]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]/60'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                      {done ? t('Prayed', 'تمت') : t('Mark prayed', 'تسجيل')}
                    </button>
                  </div>
                );
              })}
            </div>

            {prayerTimes && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
                <span>
                  {t('Calculation:', 'طريقة الحساب:')} {prayerTimes.methodName || 'Egyptian General Authority of Survey'}
                </span>
                <span dir="ltr">{activeTimezone}</span>
              </div>
            )}
          </div>

          {/* Morning & Evening Adhkar Quick Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setAdhkarCat('morning');
                setTab('adhkar');
              }}
              className="youmi-surface flex cursor-pointer flex-col gap-3 rounded-3xl p-5 text-start transition-transform hover:-translate-y-0.5"
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF0D6] text-[#B07A2E] dark:bg-[#423624] dark:text-[#F4D08B]">
                  <Sunrise className="h-5 w-5" />
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                  {settings.morningAdhkarTime}
                </span>
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Morning Adhkar', 'أذكار الصباح')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  <span dir="ltr" className="inline-block font-semibold">
                    {formatNumber(morningDone)} / {formatNumber(morningItems.length)}
                  </span>{' '}
                  {t('completed today', 'مكتمل اليوم')}
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                <div
                  className="h-full rounded-full bg-[#EBC67E] transition-all"
                  style={{width: `${morningItems.length ? Math.round((morningDone / morningItems.length) * 100) : 0}%`}}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdhkarCat('evening');
                setTab('adhkar');
              }}
              className="youmi-surface flex cursor-pointer flex-col gap-3 rounded-3xl p-5 text-start transition-transform hover:-translate-y-0.5"
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAE3F6] text-[#6E5696] dark:bg-[#3A314A] dark:text-[#D5C5F2]">
                  <Sunset className="h-5 w-5" />
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                  {settings.eveningAdhkarTime}
                </span>
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Evening Adhkar', 'أذكار المساء')}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  <span dir="ltr" className="inline-block font-semibold">
                    {formatNumber(eveningDone)} / {formatNumber(eveningItems.length)}
                  </span>{' '}
                  {t('completed today', 'مكتمل اليوم')}
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-lavender)] transition-all"
                  style={{width: `${eveningItems.length ? Math.round((eveningDone / eveningItems.length) * 100) : 0}%`}}
                />
              </div>
            </button>
          </div>

          {/* Smart Habits Snapshot */}
          <div className="youmi-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E7F2E4] text-[#4E7447] dark:bg-[#2E3F2C] dark:text-[#C0DFB9]">
                <Flower2 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Smart Habit Reminders', 'تذكيرات العادات اللطيفة')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  <span dir="ltr" className="inline-block font-semibold">
                    {formatNumber(completedHabitsToday.size)} / {formatNumber(habits.length)}
                  </span>{' '}
                  {t('habits bloomed today · customize times & weekdays', 'عادة أزهرت اليوم · يمكنكِ تخصيص الأوقات والأيام')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('habits')}
              className="cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
            >
              {t('Manage reminders', 'إدارة التذكيرات')}
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: MORNING & EVENING ADHKAR ==================== */}
      {tab === 'adhkar' && (
        <div className="space-y-4">
          <div className="youmi-surface space-y-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('Morning & Evening Adhkar', 'أذكار الصباح والمساء')}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    'All texts and counts are sourced from the Quran, Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, and verified Sunnah references.',
                    'جميع الأذكار موثقة من القرآن الكريم وصحيح البخاري وصحيح مسلم وسنن أبي داود والمصادر المعتمدة.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFavOnly((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  showFavOnly
                    ? 'border-[#DC94A7] bg-[#FAE7EC] text-[#8E3C54] dark:bg-[#4B2D39] dark:text-[#F5C5D2]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${showFavOnly ? 'fill-current' : ''}`} />
                {t('Favorites', 'المفضلة')}
              </button>
            </div>

            {/* Category selector */}
            <div className="flex flex-wrap gap-1.5">
              {ADHKAR_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setAdhkarCat(cat.key)}
                  className={`cursor-pointer rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    adhkarCat === cat.key
                      ? 'bg-[var(--accent-lavender)] text-white shadow-xs'
                      : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(cat.en, cat.ar)}
                </button>
              ))}
            </div>

            {/* Progress bar + quick reminder time for Morning / Evening */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--bg-surface-soft)]/80 p-3.5">
              <div className="min-w-[180px] flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[var(--text-primary)]">{t('Today’s progress', 'إنجاز اليوم')}</span>
                  <span dir="ltr" className="text-[var(--accent-lavender)] tabular-nums">
                    {formatNumber(activeCategoryDone)} / {formatNumber(activeCategoryItems.length)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-lavender)] transition-all"
                    style={{
                      width: `${
                        activeCategoryItems.length
                          ? Math.round((activeCategoryDone / activeCategoryItems.length) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {(adhkarCat === 'morning' || adhkarCat === 'evening') && (
                <div className="flex items-center gap-2 text-xs">
                  <Bell className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                  <span className="text-[var(--text-secondary)]">
                    {t('Reminder:', 'التذكير:')}
                  </span>
                  <input
                    type="time"
                    dir="ltr"
                    value={
                      adhkarCat === 'morning'
                        ? settings.morningAdhkarTime
                        : settings.eveningAdhkarTime
                    }
                    onChange={(e) =>
                      void persistSettings(
                        adhkarCat === 'morning'
                          ? {morningAdhkarTime: e.target.value}
                          : {eveningAdhkarTime: e.target.value},
                      )
                    }
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] tabular-nums"
                  />
                  <ToggleSwitch
                    checked={
                      adhkarCat === 'morning'
                        ? settings.morningAdhkarEnabled
                        : settings.eveningAdhkarEnabled
                    }
                    onChange={(val) =>
                      void persistSettings(
                        adhkarCat === 'morning'
                          ? {morningAdhkarEnabled: val}
                          : {eveningAdhkarEnabled: val},
                      )
                    }
                    label={
                      adhkarCat === 'morning'
                        ? t('Morning Adhkar reminder', 'تذكير أذكار الصباح')
                        : t('Evening Adhkar reminder', 'تذكير أذكار المساء')
                    }
                  />
                </div>
              )}
            </div>
          </div>

          {filteredAdhkar.length === 0 ? (
            <div className="youmi-surface rounded-3xl p-8 text-center text-sm text-[var(--text-muted)]">
              {t('No favorite adhkar saved in this category yet.', 'لا توجد أذكار مفضلة في هذا القسم بعد.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredAdhkar.map((item) => {
                const log = adhkarMap.get(item.id);
                const count = log?.count ?? 0;
                const completed = log?.completed ?? count >= item.targetCount;
                const isFav = favSet.has(item.id);

                return (
                  <article
                    key={item.id}
                    className={`youmi-surface rounded-3xl border p-5 transition-all ${
                      completed
                        ? 'border-[#B8CEB2] bg-[#F4FAF3]/75 dark:border-[#496A44] dark:bg-[#232F22]/55'
                        : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center rounded-full bg-[var(--bg-surface-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                        {item.reference}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onToggleAdhkarFavorite(item.id)}
                        className={`cursor-pointer rounded-xl p-1.5 transition-colors ${
                          isFav
                            ? 'bg-[#FAE7EC] text-[#B35D72] dark:bg-[#4B2D39] dark:text-[#F5C5D2]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)]'
                        }`}
                        aria-label={t('Toggle favorite', 'إضافة للمفضلة')}
                      >
                        <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <p
                      dir="rtl"
                      className="font-arabic mt-4 text-start text-xl leading-[2.0] font-medium text-[var(--text-primary)] sm:text-2xl"
                    >
                      {item.arabic}
                    </p>

                    {mode !== 'ar' && (
                      <p dir="ltr" className="mt-3 text-start text-sm leading-relaxed text-[var(--text-secondary)]">
                        {item.translation}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const nextCount = Math.min(item.targetCount, count + 1);
                            void onUpdateAdhkar(
                              todayIso,
                              item.id,
                              item.category,
                              nextCount,
                              nextCount >= item.targetCount,
                            );
                          }}
                          disabled={completed}
                          className={`flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition-all active:scale-95 ${
                            completed
                              ? 'bg-[#B8CEB2]/55 text-[#2E4D29] dark:bg-[#314A2D] dark:text-[#CEE5C9]'
                              : 'bg-[var(--accent-lavender)] text-white shadow-xs hover:opacity-92'
                          }`}
                        >
                          {completed ? (
                            <>
                              <Check className="h-4 w-4" />
                              {t('Done', 'مكتمل')}
                            </>
                          ) : (
                            <>
                              <span>{t('Count', 'سبّحي')}</span>
                              <span dir="ltr" className="rounded-lg bg-white/25 px-2 py-0.5 text-xs tabular-nums">
                                {count}/{item.targetCount}
                              </span>
                            </>
                          )}
                        </button>
                        {count > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateAdhkar(todayIso, item.id, item.category, 0, false)
                            }
                            className="cursor-pointer rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]"
                            aria-label={t('Reset counter', 'إعادة العداد')}
                            title={t('Reset counter', 'إعادة العداد')}
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <span dir="ltr" className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                        {formatNumber(item.targetCount)}×
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: SMART HABIT REMINDERS ==================== */}
      {tab === 'habits' && (
        <div className="space-y-4">
          {/* Gentle encouragement options */}
          <div className="youmi-surface space-y-4 rounded-3xl p-5">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('Gentle Habit Encouragement', 'تشجيع العادات اللطيف')}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'Connected directly to your existing Habit Orchard — warm, supportive reminders with zero guilt.',
                  'مرتبطة مباشرة ببستان عاداتكِ — تذكيرات دافئة ولطيفة بدون أي شعور بالذنب.',
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)]/80 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {t('When a habit blooms', 'عند إنجاز عادة')}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {t(HABIT_COMPLETE_MESSAGES[0].en, HABIT_COMPLETE_MESSAGES[0].ar)}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.habitEncourageOnComplete}
                    onChange={(val) => void persistSettings({habitEncourageOnComplete: val})}
                    label={t('Completion encouragement', 'تشجيع عند الإنجاز')}
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)]/80 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {t('When a habit is missed', 'عند تفويت عادة')}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {t(HABIT_MISSED_MESSAGES[0].en, HABIT_MISSED_MESSAGES[0].ar)}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.habitGentleMissedReminder}
                    onChange={(val) => void persistSettings({habitGentleMissedReminder: val})}
                    label={t('Gentle missed-habit reminder', 'تذكير لطيف عند التفويت')}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Per-habit reminder schedules */}
          <div className="space-y-3">
            {habits.length === 0 ? (
              <div className="youmi-surface rounded-3xl p-8 text-center text-sm text-[var(--text-muted)]">
                {t(
                  'No habits yet. Plant your first flower in My Habits and its reminder will appear here.',
                  'لا توجد عادات بعد. ازرعي أول زهرة في عاداتي وسيظهر تذكيرها هنا.',
                )}
              </div>
            ) : (
              habits.map((habit) => {
                const override = settings.habitOverrides[habit.id];
                const enabled = override?.enabled ?? Boolean(habit.reminderTime);
                const time = override?.time ?? habit.reminderTime ?? '08:00';
                const selectedDays =
                  override?.selectedDays ??
                  habit.selectedDays ??
                  getDefaultSelectedDaysForFrequency(habit.frequency);
                const doneToday = completedHabitsToday.has(habit.id);

                return (
                  <div key={habit.id} className="youmi-surface space-y-3 rounded-3xl p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <FlowerIcon type={habit.flowerType} color={habit.color} bloomed={doneToday} size={36} />
                        <div className="min-w-0">
                          <h3 dir="auto" className="truncate text-sm font-bold text-[var(--text-primary)] sm:text-base">
                            {habit.name}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)]">
                            {doneToday
                              ? t('Completed today', 'أنجزتِها اليوم')
                              : selectedDays.includes(tzDayOfWeek)
                                ? t('Scheduled for today', 'مجدولة لليوم')
                                : t('Rest day today', 'يوم راحة اليوم')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void onToggleHabit(habit.id, todayIso)}
                          className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                            doneToday
                              ? 'bg-[#B8CEB2]/50 text-[#2E4D29] dark:bg-[#2F462B] dark:text-[#CBE3C6]'
                              : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]'
                          }`}
                        >
                          {doneToday ? t('Bloomed ✓', 'أزهرت ✓') : t('Mark done', 'إنجاز')}
                        </button>
                        <input
                          type="time"
                          dir="ltr"
                          value={time}
                          onChange={(e) => updateHabitOverride(habit, {time: e.target.value, enabled: true})}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] tabular-nums"
                        />
                        <ToggleSwitch
                          checked={enabled}
                          onChange={(val) => updateHabitOverride(habit, {enabled: val})}
                          label={t(`Reminder for ${habit.name}`, `تذكير ${habit.name}`)}
                        />
                      </div>
                    </div>

                    {/* Weekday pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAY_OPTIONS.map((d) => {
                          const active = selectedDays.includes(d.day);
                          return (
                            <button
                              key={d.day}
                              type="button"
                              onClick={() => toggleHabitDay(habit, d.day)}
                              className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                active
                                  ? 'bg-[var(--accent-lavender)] text-white'
                                  : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                              title={t(d.en, d.ar)}
                            >
                              {isAr ? d.shortAr : d.shortEn}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => updateHabitOverride(habit, {selectedDays: [0, 1, 2, 3, 4, 5, 6]})}
                          className="cursor-pointer rounded-lg px-2 py-1 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
                        >
                          {t('Daily', 'يوميًا')}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateHabitOverride(habit, {selectedDays: [0, 1, 2, 3, 4]})}
                          className="cursor-pointer rounded-lg px-2 py-1 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
                        >
                          {t('Sun–Thu', 'الأحد–الخميس')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: NOTIFICATION SETTINGS ==================== */}
      {tab === 'settings' && (
        <div className="space-y-4">
          {/* Honest Stage 2 Status & Permission Banner */}
          <div className="youmi-surface space-y-3 rounded-3xl border border-[var(--accent-lavender)]/35 bg-[var(--bg-tint-lavender)]/28 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--accent-lavender)] shadow-xs">
                  {supportStatus.needsIOSHomeScreen ? (
                    <Smartphone className="h-5 w-5" />
                  ) : (
                    <ShieldCheck className="h-5 w-5" />
                  )}
                </span>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                      {t('Notification Status', 'حالة الإشعارات')}
                    </h2>
                    <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-lavender)]">
                      {supportStatus.needsIOSHomeScreen
                        ? t('Add to Home Screen first', 'أضيفي التطبيق للشاشة الرئيسية')
                        : supportStatus.permission === 'granted'
                          ? t('Permission granted', 'الإذن مفعّل')
                          : supportStatus.permission === 'denied'
                            ? t('Blocked by browser', 'محظور من المتصفح')
                            : supportStatus.permission === 'unsupported'
                              ? t('Not supported', 'غير مدعوم')
                              : t('Not asked yet', 'لم يُطلب بعد')}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {supportStatus.needsIOSHomeScreen
                      ? t(
                          'On iOS 16.4+, Apple allows Web Push notifications only from the Home Screen app. Open YOUMI in Safari → tap Share → Add to Home Screen, then reopen from your Home Screen.',
                          'في نظام iOS 16.4+ يسمح آيفون بإشعارات الويب فقط عند فتح التطبيق من الشاشة الرئيسية. افتحي يومي في سفاري ← مشاركة ← إضافة للشاشة الرئيسية ثم أعيدي فتحه من هناك.',
                        )
                      : t(
                          'Stage 2 saves all your preferences locally in IndexedDB and supports local preview tests. Closed-app background Web Push & server scheduling will be connected in Stage 3 once approved.',
                          'تحفظ المرحلة الثانية جميع تفضيلاتكِ محليًا في IndexedDB وتتيح معاينة إشعار محلي. سيتم ربط الإشعارات في الخلفية والجدولة عبر الخادم في المرحلة الثالثة بعد موافقتكِ.',
                        )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={previewCategory}
                  onChange={(e) => setPreviewCategory(e.target.value as NotificationCategoryKind)}
                  aria-label={t('Preview notification type', 'نوع إشعار المعاينة')}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="morning_greeting">
                    {t('Morning greeting', 'تحية الصباح')}
                  </option>
                  <option value="morning_adhkar">{t('Morning Adhkar', 'أذكار الصباح')}</option>
                  <option value="evening_adhkar">{t('Evening Adhkar', 'أذكار المساء')}</option>
                  <option value="prayer">{t('Prayer reminder', 'تذكير الصلاة')}</option>
                  <option value="habit">{t('Habit reminder', 'تذكير العادة')}</option>
                  <option value="motivation">{t('Motivation', 'رسالة تحفيزية')}</option>
                  <option value="task">{t('Task reminder', 'تذكير المهمة')}</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  disabled={testingPush}
                  className="flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-92 disabled:opacity-50"
                >
                  <BellRing className="h-4 w-4" />
                  {testingPush
                    ? t('Sending...', 'جارٍ الإرسال...')
                    : t('Test Notification', 'تجربة إشعار')}
                </button>
              </div>
            </div>
          </div>

          {/* Local-Only Optional Name & Single-Language Personalization */}
          <LocalPersonalizationCard
            profileId={profileId}
            externalSettings={settings}
            onSettingsChanged={(next) => {
              setSettings(next);
              onCompanionSettingsChanged?.(next);
            }}
            onNotify={onNotify}
          />

          {/* Cute, Gentle Notification Sounds Card */}
          <div className="youmi-surface space-y-5 rounded-3xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-tint-blush)]/70 text-[#A85A71] dark:text-[#EBB8C7]">
                  {settings.soundEnabled !== false ? (
                    <Volume2 className="h-5 w-5" />
                  ) : (
                    <VolumeX className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {t('Notification Sounds', 'أصوات التنبيهات الهادئة')}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {t(
                      'Choose one of 4 original, gentle sounds (1–2 seconds) for prayers, Adhkar, habits, motivation, and tasks.',
                      'اختاري صوتًا لطيفًا وهادئًا (1–2 ثانية) لتذكيرات الصلاة والأذكار والعادات والتحفيز والمهام.',
                    )}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings.soundEnabled !== false}
                onChange={(val) => void persistSettings({soundEnabled: val})}
                label={t('Enable notification sounds', 'تفعيل أصوات التنبيهات')}
              />
            </div>

            {/* 4 Gentle Sound Choices */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {NOTIFICATION_SOUND_OPTIONS.map((opt) => {
                const selected = (settings.soundId ?? 'soft-chime') === opt.id;
                const isPlaying = previewingSoundId === opt.id;
                const disabled = settings.soundEnabled === false;
                return (
                  <div
                    key={opt.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition-colors ${
                      selected
                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/45'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/55'
                    } ${disabled ? 'opacity-55' : ''}`}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void persistSettings({soundId: opt.id})}
                      className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-start disabled:cursor-not-allowed"
                    >
                      <span
                        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-[var(--accent-lavender)] bg-[var(--accent-lavender)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-[var(--text-primary)]">
                          {isAr ? opt.nameAr : opt.nameEn}
                        </span>
                        <span className="block text-[11px] text-[var(--text-muted)]">
                          {isAr ? opt.descriptionAr : opt.descriptionEn}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePreviewSound(opt.id)}
                      className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        isPlaying
                          ? 'border-[var(--accent-lavender)] bg-[var(--accent-lavender)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Play className="h-3 w-3" />
                      {isPlaying ? t('Playing', 'يعمل') : t('Preview', 'معاينة')}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Volume + Silent Prayer Option */}
            <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {t('Sound volume', 'مستوى الصوت')}
                  </span>
                  <span className="font-semibold text-[var(--accent-lavender)] tabular-nums">
                    {formatNumber(Math.round((settings.soundVolume ?? 0.65) * 100))}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  disabled={settings.soundEnabled === false}
                  value={settings.soundVolume ?? 0.65}
                  onChange={(e) =>
                    void persistSettings({soundVolume: Number(e.target.value)})
                  }
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[var(--bg-surface-soft)] accent-[var(--accent-lavender)] disabled:opacity-45"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg-surface-soft)]/70 p-3">
                <div>
                  <span className="block text-xs font-bold text-[var(--text-primary)]">
                    {t('Keep prayer notifications silent', 'إبقاء تنبيهات الصلاة صامتة')}
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    {t(
                      'Shows a gentle visual alert without chime.',
                      'إشعار مرئي هادئ بدون نغمة.',
                    )}
                  </span>
                </div>
                <ToggleSwitch
                  checked={Boolean(settings.prayerSilent)}
                  disabled={settings.soundEnabled === false}
                  onChange={(val) => void persistSettings({prayerSilent: val})}
                  label={t('Keep prayer notifications silent', 'إبقاء تنبيهات الصلاة صامتة')}
                />
              </div>
            </div>

            {/* Honest Android & iOS Platform Limitations */}
            <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--bg-surface-soft)]/75 p-3.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-lavender)]" />
              <div className="space-y-1">
                <p>
                  {t(
                    'All sounds always respect your device’s silent switch and Do Not Disturb mode. Custom soft chimes play inside YOUMI and during foreground previews.',
                    'تحترم الأصوات دائمًا وضع الصامت وعدم الإزعاج على جهازكِ. تُشغَّل النغمات المخصصة داخل التطبيق وأثناء المعاينة الفورية.',
                  )}
                </p>
                <p className="text-[var(--text-muted)]">
                  {t(
                    'Platform note: On Android Chrome and iOS Home Screen PWA (16.4+), browsers do not run JavaScript audio for closed-app background push notifications, so background alerts use your operating system’s default notification sound.',
                    'ملاحظة تقنية: على أندرويد كروم وآيفون (PWA iOS 16.4+) لا تسمح المتصفحات بتشغيل ملف صوت عبر JavaScript عندما يكون التطبيق مغلقًا، لذلك تعتمد التنبيهات في الخلفية على صوت النظام الافتراضي.',
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Master & Category Toggles */}
          <div className="youmi-surface space-y-5 rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Master Notifications', 'تفعيل جميع الإشعارات')}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    'Permission is requested only when you switch this on.',
                    'يتم طلب إذن المتصفح فقط عند تفعيل هذا الخيار يدويًا.',
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.masterEnabled}
                onChange={(val) => void handleToggleMaster(val)}
                label={t('Master notifications toggle', 'مفتاح الإشعارات الرئيسي')}
              />
            </div>

            {/* Prayers */}
            <div className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('Prayer Reminders', 'تذكيرات الصلاة')}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    {settings.prayerSilent
                      ? t(
                          'Toggle each prayer separately (currently set to silent visual alerts).',
                          'تحكمي في كل صلاة على حدة (مضبوطة حاليًا على تنبيه صامت).',
                        )
                      : t(
                          'Toggle each prayer separately and choose lead time.',
                          'تحكمي في كل صلاة على حدة ووقت التنبيه قبلها.',
                        )}
                  </p>
                </div>
                <ToggleSwitch
                  checked={settings.prayerEnabled}
                  disabled={!settings.masterEnabled}
                  onChange={(val) => {
                    void persistSettings({prayerEnabled: val});
                    void onUpdateIbadahSettings({reminderEnabled: val && settings.masterEnabled});
                  }}
                  label={t('Prayer reminders', 'تذكيرات الصلاة')}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {PRAYER_META.map((p) => {
                  const on = settings.prayerToggles[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      disabled={!settings.masterEnabled || !settings.prayerEnabled}
                      onClick={() =>
                        void persistSettings({
                          prayerToggles: {...settings.prayerToggles, [p.key]: !on},
                        })
                      }
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
                        on
                          ? 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]'
                          : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)]'
                      }`}
                    >
                      {t(p.en, p.ar)}
                    </button>
                  );
                })}
                <select
                  value={settings.prayerMinutesBefore}
                  disabled={!settings.masterEnabled || !settings.prayerEnabled}
                  onChange={(e) => {
                    const mins = Number(e.target.value) as LeadTimeMinutes;
                    void persistSettings({prayerMinutesBefore: mins});
                    void onUpdateIbadahSettings({reminderMinutesBefore: mins || 5});
                  }}
                  className="ms-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-45"
                >
                  <option value={0}>{t('At prayer time', 'عند وقت الأذان')}</option>
                  <option value={5}>{t('5 min before', 'قبل 5 دقائق')}</option>
                  <option value={10}>{t('10 min before', 'قبل 10 دقائق')}</option>
                  <option value={15}>{t('15 min before', 'قبل 15 دقيقة')}</option>
                </select>
              </div>
            </div>

            {/* Adhkar */}
            <div className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('Morning & Evening Adhkar', 'أذكار الصباح والمساء')}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('Notifications will open directly to the matching Adhkar section.', 'تفتح التنبيهات قسم الأذكار المطلوب مباشرة.')}
                  </p>
                </div>
                <ToggleSwitch
                  checked={settings.adhkarEnabled}
                  disabled={!settings.masterEnabled}
                  onChange={(val) => void persistSettings({adhkarEnabled: val})}
                  label={t('Adhkar reminders', 'تذكيرات الأذكار')}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)]/70 p-3">
                  <div className="flex items-center gap-2">
                    <Sunrise className="h-4 w-4 text-[#C48C3C]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {t('Morning', 'الصباح')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      dir="ltr"
                      disabled={!settings.masterEnabled || !settings.adhkarEnabled}
                      value={settings.morningAdhkarTime}
                      onChange={(e) => void persistSettings({morningAdhkarTime: e.target.value})}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs tabular-nums disabled:opacity-45"
                    />
                    <ToggleSwitch
                      checked={settings.morningAdhkarEnabled}
                      disabled={!settings.masterEnabled || !settings.adhkarEnabled}
                      onChange={(val) => void persistSettings({morningAdhkarEnabled: val})}
                      label={t('Morning Adhkar', 'أذكار الصباح')}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)]/70 p-3">
                  <div className="flex items-center gap-2">
                    <Sunset className="h-4 w-4 text-[var(--accent-lavender)]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {t('Evening', 'المساء')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      dir="ltr"
                      disabled={!settings.masterEnabled || !settings.adhkarEnabled}
                      value={settings.eveningAdhkarTime}
                      onChange={(e) => void persistSettings({eveningAdhkarTime: e.target.value})}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs tabular-nums disabled:opacity-45"
                    />
                    <ToggleSwitch
                      checked={settings.eveningAdhkarEnabled}
                      disabled={!settings.masterEnabled || !settings.adhkarEnabled}
                      onChange={(val) => void persistSettings({eveningAdhkarEnabled: val})}
                      label={t('Evening Adhkar', 'أذكار المساء')}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Habits */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h4 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('Smart Habit Reminders', 'تذكيرات العادات الذكية')}
                </h4>
                <p className="text-xs text-[var(--text-muted)]">
                  {t('Gentle reminders at each habit’s chosen time and days.', 'تذكيرات لطيفة في وقت وأيام كل عادة بدون تكرار.')}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.habitsEnabled}
                disabled={!settings.masterEnabled}
                onChange={(val) => void persistSettings({habitsEnabled: val})}
                label={t('Habit reminders', 'تذكيرات العادات')}
              />
            </div>

            {/* Tasks */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h4 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('Task Reminders', 'تذكيرات المهام')}
                </h4>
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    'Soft nudges for scheduled planner tasks (respects quiet hours and sound choices).',
                    'تذكيرات هادئة لمهامكِ المجدولة وتحترم ساعات الهدوء وإعدادات الصوت.',
                  )}
                </p>
              </div>
              <ToggleSwitch
                checked={settings.taskRemindersEnabled !== false}
                disabled={!settings.masterEnabled}
                onChange={(val) => void persistSettings({taskRemindersEnabled: val})}
                label={t('Task reminders', 'تذكيرات المهام')}
              />
            </div>

            {/* Motivational Messages */}
            <div className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('Motivational Messages', 'الرسائل التحفيزية اللطيفة')}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('Randomized Arabic & English notes with anti-repeat memory.', 'رسائل عشوائية بالعربية والإنجليزية بدون تكرار مزعج.')}
                  </p>
                </div>
                <ToggleSwitch
                  checked={settings.motivationEnabled}
                  disabled={!settings.masterEnabled}
                  onChange={(val) => void persistSettings({motivationEnabled: val})}
                  label={t('Motivational messages', 'الرسائل التحفيزية')}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={settings.motivationFrequency}
                  disabled={!settings.masterEnabled || !settings.motivationEnabled}
                  onChange={(e) =>
                    void persistSettings({motivationFrequency: e.target.value as MotivationFrequency})
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-45"
                >
                  <option value="off">{t('Off', 'إيقاف')}</option>
                  <option value="once">{t('1 per day', 'رسالة واحدة يوميًا')}</option>
                  <option value="twice">{t('2 per day', 'رسالتان يوميًا')}</option>
                  <option value="three">{t('3 per day', '3 رسائل يوميًا')}</option>
                </select>

                {(['morning', 'afternoon', 'evening'] as const).map((win) => {
                  const active = settings.motivationWindows[win];
                  const label =
                    win === 'morning'
                      ? t('Morning', 'صباحًا')
                      : win === 'afternoon'
                        ? t('Afternoon', 'ظهرًا')
                        : t('Evening', 'مساءً');
                  return (
                    <button
                      key={win}
                      type="button"
                      disabled={!settings.masterEnabled || !settings.motivationEnabled}
                      onClick={() =>
                        void persistSettings({
                          motivationWindows: {
                            ...settings.motivationWindows,
                            [win]: !active,
                          },
                        })
                      }
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
                        active
                          ? 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]'
                          : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quiet Hours & Daily Limit */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('Quiet Hours / Do Not Disturb', 'ساعات الهدوء / عدم الإزعاج')}
                  </h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('Pause reminders overnight or whenever you rest.', 'إيقاف التنبيهات تلقائيًا أثناء وقت راحتكِ أو نومكِ.')}
                  </p>
                </div>
                <ToggleSwitch
                  checked={settings.quietHoursEnabled}
                  onChange={(val) => void persistSettings({quietHoursEnabled: val})}
                  label={t('Quiet hours', 'ساعات الهدوء')}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{t('From', 'من')}</span>
                  <input
                    type="time"
                    dir="ltr"
                    disabled={!settings.quietHoursEnabled}
                    value={settings.quietHoursStart}
                    onChange={(e) => void persistSettings({quietHoursStart: e.target.value})}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold tabular-nums disabled:opacity-45"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{t('To', 'إلى')}</span>
                  <input
                    type="time"
                    dir="ltr"
                    disabled={!settings.quietHoursEnabled}
                    value={settings.quietHoursEnd}
                    onChange={(e) => void persistSettings({quietHoursEnd: e.target.value})}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold tabular-nums disabled:opacity-45"
                  />
                </label>
                <label className="ms-auto flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{t('Daily cap', 'الحد اليومي')}</span>
                  <select
                    value={settings.maxNotificationsPerDay}
                    onChange={(e) =>
                      void persistSettings({maxNotificationsPerDay: Number(e.target.value)})
                    }
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] tabular-nums"
                  >
                    {[3, 5, 8, 10, 12, 15, 20].map((cap) => (
                      <option key={cap} value={cap}>
                        {formatNumber(cap)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>

          {/* Location, Calculation Method & Timezone */}
          <div className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {t('Prayer Location & Timezone', 'الموقع والمنطقة الزمنية')}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    'Default method: Egyptian General Authority of Survey (changeable anytime).',
                    'الطريقة الافتراضية: الهيئة المصرية العامة للمساحة (قابلة للتغيير في أي وقت).',
                  )}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                <Globe className="h-3.5 w-3.5" />
                <span dir="ltr">{activeTimezone}</span>
              </span>
            </div>

            {/* Quick city chips */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CITY_PRESETS.slice(0, 12).map((preset) => (
                <button
                  key={`${preset.city}-${preset.country}`}
                  type="button"
                  onClick={() => void handleApplyCityPreset(preset)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    ibadahSettings.city.toLowerCase() === preset.city.toLowerCase()
                      ? 'bg-[var(--accent-lavender)] text-white'
                      : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(preset.labelEn, preset.labelAr)}
                </button>
              ))}
            </div>

            {/* Manual inputs + GPS */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                dir="auto"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder={t('City (e.g. Cairo)', 'المدينة (مثل: القاهرة)')}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="text"
                dir="auto"
                value={countryInput}
                onChange={(e) => setCountryInput(e.target.value)}
                placeholder={t('Country (e.g. Egypt)', 'الدولة (مثل: مصر)')}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
              <select
                value={methodInput}
                onChange={(e) => setMethodInput(Number(e.target.value))}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {CALCULATION_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {isAr ? m.nameAr : m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void handleSaveCityLocation()}
                className="cursor-pointer rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white"
              >
                {t('Save city & refresh times', 'حفظ المدينة وتحديث المواقيت')}
              </button>
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={locating}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
              >
                <Navigation className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
                {locating
                  ? t('Detecting...', 'جارٍ التحديد...')
                  : t('Use my current location', 'استخدام موقعي الحالي')}
              </button>
            </div>

            <div className="flex items-start gap-2 rounded-2xl bg-[var(--bg-surface-soft)]/70 p-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-lavender)]" />
              <span>
                {t(
                  'Location is only requested when you click "Use my current location" and is never sent to any ad or tracking service. Prayer times are cached daily per profile.',
                  'لا يُطلب إذن الموقع إلا عند الضغط على الزر أعلاه، ويُحفظ وقت الصلاة يوميًا لكل ملف بشكل خاص ومنفصل.',
                )}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
