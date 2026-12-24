import {
  BookHeart,
  Calendar,
  Dumbbell,
  Flower2,
  HeartPulse,
  Home,
  Menu,
  Moon,
  MoonStar,
  NotebookText,
  Settings,
  Sparkles,
  Sun,
  Target,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {YoumiLogo} from './components/BotanicalSVGs.tsx';
import {FocusModal} from './components/FocusModal.tsx';
import {OfflineIndicator, PWAInstallButton} from './components/PWAWidgets.tsx';
import {EventModal, QuickNoteModal, TaskModal} from './components/QuickModals.tsx';
import {SignInScreen} from './components/SignInScreen.tsx';
import {ToastContainer, type ToastItem} from './components/ui/Modal.tsx';
import {CalendarView} from './components/views/CalendarView.tsx';
import {FinanceView} from './components/views/FinanceView.tsx';
import {FitnessView} from './components/views/FitnessView.tsx';
import {GoalsView} from './components/views/GoalsView.tsx';
import {HabitsOrchardView} from './components/views/HabitsOrchardView.tsx';
import {IbadahView} from './components/views/IbadahView.tsx';
import {JournalView} from './components/views/JournalView.tsx';
import {NotesView} from './components/views/NotesView.tsx';
import {NutritionView} from './components/views/NutritionView.tsx';
import {RamadanSoonView} from './components/views/RamadanSoonView.tsx';
import {SettingsView} from './components/views/SettingsView.tsx';
import {TodayView} from './components/views/TodayView.tsx';
import {WellnessSleepView} from './components/views/WellnessSleepView.tsx';
import {detectTimeOfDay, isNightHour, toIsoDate} from './lib/dateUtils.ts';
import {
  authFetch,
  confirmPasswordReset,
  getAuthConfig,
  getCurrentUser,
  loginWithEmail,
  logoutSession,
  registerWithEmail,
  requestPasswordReset,
  signInWithGoogleOAuth,
  type AuthConfig,
  type AuthUser,
} from './lib/auth-client.ts';
import {LanguageProvider, LanguageSwitcher} from './lib/i18n.tsx';
import {
  clearOfflineData,
  enqueueOfflineMutation,
  flushOfflineQueue,
  loadCachedBootstrap,
  saveCachedBootstrap,
} from './lib/offlineCache.ts';
import {JOURNAL_TEMPLATES} from './components/journal/JournalTemplates.ts';
import type {
  AdhkarCategory,
  AdhkarLog,
  BootstrapPayload,
  Goal,
  Habit,
  IbadahReflection,
  IbadahSettings,
  JournalNotebook,
  JournalPage,
  LanguageMode,
  Meal,
  NavSection,
  NotebookCoverStyle,
  PersonalDua,
  PersonalNote,
  PlannerEvent,
  PlannerTask,
  PrayerKey,
  PrayerLog,
  Preferences,
  QuranBookmark,
  QuranReading,
  SleepLog,
  TimeOfDay,
  Transaction,
  VisionItem,
  WellnessLog,
  Workout,
} from './types/planner.ts';

interface NavItem {
  id: NavSection;
  en: string;
  ar: string;
  icon: typeof Home;
  badge?: string;
}

const NAV_PRIMARY: NavItem[] = [
  {id: 'today', en: 'Today', ar: 'يومي', icon: Home},
  {id: 'calendar', en: 'Calendar', ar: 'التقويم', icon: Calendar},
  {id: 'habits', en: 'My Habits', ar: 'عاداتي', icon: Flower2},
  {id: 'journal', en: 'My Journal', ar: 'مذكراتي', icon: BookHeart},
  {id: 'goals', en: 'Goals', ar: 'أهدافي', icon: Target},
];

const NAV_SPIRITUAL: NavItem[] = [
  {id: 'ibadah', en: 'My Ibadah', ar: 'عباداتي', icon: Sparkles},
  {id: 'ramadan', en: 'Ramadan', ar: 'رمضان', icon: MoonStar, badge: 'SOON'},
];

const NAV_LIFE: NavItem[] = [
  {id: 'wellness', en: 'Wellness', ar: 'العافية', icon: HeartPulse},
  {id: 'fitness', en: 'Fitness', ar: 'الحركة', icon: Dumbbell},
  {id: 'nutrition', en: 'Nutrition', ar: 'التغذية', icon: Utensils},
  {id: 'finance', en: 'Finance', ar: 'المالية', icon: Wallet},
  {id: 'notes', en: 'Personal', ar: 'مساحتي', icon: NotebookText},
];

function navText(item: NavItem, mode: LanguageMode): string {
  if (mode === 'ar') return item.ar;
  if (mode === 'en') return item.en;
  return `${item.en} | ${item.ar}`;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    googleEnabled: false,
    emailRecoveryEnabled: false,
  });
  const [resetToken, setResetToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    if (window.location.pathname === '/reset-password') {
      return new URLSearchParams(window.location.search).get('token');
    }
    return null;
  });
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<BootstrapPayload | null>(null);

  const [section, setSection] = useState<NavSection>('today');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  // Local theme fallback before sign-in
  const [guestDark, setGuestDark] = useState(() => isNightHour());
  const [clockTick, setClockTick] = useState(0);

  // Quick action modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [focusModalOpen, setFocusModalOpen] = useState(false);

  // Toasts (centralized Arabic localization)
  const langModeRef = useRef<LanguageMode>('mixed');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const arMap: Record<string, string> = {
      'Signed out gently.': 'تم تسجيل الخروج بهدوء.',
      'Preferences saved.': 'تم حفظ التفضيلات.',
      'Could not save preferences.': 'تعذر حفظ التفضيلات.',
      'Task updated.': 'تم تحديث المهمة.',
      'Task added.': 'تمت إضافة المهمة.',
      'Task completed.': 'تم إنجاز المهمة.',
      'Could not update task.': 'تعذر تحديث المهمة.',
      'Task removed.': 'تم حذف المهمة.',
      'Could not delete task.': 'تعذر حذف المهمة.',
      'Event updated.': 'تم تحديث الموعد.',
      'Event scheduled.': 'تمت جدولة الموعد.',
      'Event deleted.': 'تم حذف الموعد.',
      'Could not delete event.': 'تعذر حذف الموعد.',
      'Could not save hydration update.': 'تعذر حفظ تحديث شرب الماء.',
      'Could not update habit.': 'تعذر تحديث العادة.',
      'New habit flower planted.': 'تمت زراعة زهرة عادة جديدة.',
      'Habit updated.': 'تم تحديث العادة.',
      'Habit removed.': 'تم حذف العادة.',
      'Journal entry deleted.': 'تم حذف التدوينة.',
      'Notebook cover updated.': 'تم تحديث غلاف الدفتر.',
      'Notebook deleted.': 'تم حذف الدفتر.',
      'Four starter journals added to your shelf.': 'تمت إضافة أربعة دفاتر بداية إلى مكتبتك.',
      'Goal created.': 'تم إنشاء الهدف.',
      'Added to your vision board.': 'تمت الإضافة إلى لوحة الرؤية.',
      'Wellness check-in saved.': 'تم حفظ تسجيل العافية.',
      'Sleep logged.': 'تم تسجيل النوم.',
      'Movement logged.': 'تم تسجيل التمرين.',
      'Meal logged.': 'تم تسجيل الوجبة.',
      'Transaction saved.': 'تم حفظ المعاملة.',
      'Page saved.': 'تم حفظ الصفحة.',
      'Could not save prayer status.': 'تعذر حفظ حالة الصلاة.',
      'All planner entries cleared. Welcome to a fresh start.': 'تم مسح جميع البيانات. أهلاً ببداية جديدة.',
      'Gentle starter examples restored.': 'تمت استعادة الأمثلة اللطيفة.',
      'Reflection saved.': 'تم حفظ التأمل.',
      'Dua saved.': 'تم حفظ الدعاء.',
      'Dua deleted.': 'تم حذف الدعاء.',
      'Bookmark saved.': 'تم حفظ العلامة المرجعية.',
      'Reading logged.': 'تم تسجيل ورد القراءة.',
      'Settings saved.': 'تم حفظ الإعدادات.',
      'Could not save settings.': 'تعذر حفظ الإعدادات.',
      'Could not update location.': 'تعذر تحديث الموقع.',
      'Location detected.': 'تم تحديد موقعك.',
      'Unable to detect location.': 'تعذر تحديد الموقع.',
      'Showing saved offline data.': 'نُعرض بياناتك المحفوظة دون اتصال.',
      'Synced offline changes.': 'تمت مزامنة التغييرات المحفوظة.',
      'Saved offline — will sync when online.': 'حُفظ محليًا — ستتم المزامنة عند عودة الاتصال.',
    };
    let display = message;
    if (langModeRef.current === 'ar') {
      if (arMap[message]) {
        display = arMap[message];
      } else if (message.startsWith('Created "') && message.endsWith('".')) {
        display = `تم إنشاء "${message.slice(9, -2)}".`;
      } else if (message.endsWith(' budget updated.')) {
        display = 'تم تحديث الميزانية.';
      } else if (message.startsWith('Logged ') && message.endsWith(' min focus session.')) {
        const mins = message.replace('Logged ', '').replace(' min focus session.', '');
        display = `تم حفظ جلسة تركيز (${mins} دقيقة).`;
      }
    }
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), {id, message: display, tone}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Re-evaluate time of day gently every 5 minutes
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  // Load Express session user & public auth config
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [config, user] = await Promise.all([getAuthConfig(), getCurrentUser()]);
        if (!active) return;
        setAuthConfig(config);
        setCurrentUser(user);
        if (!user) {
          setData(null);
          setLoadError(null);
        }
      } catch {
        if (!active) return;
        setCurrentUser(null);
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const currentUid = currentUser?.uid;

  const fetchBootstrap = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    const uid = currentUid;
    try {
      const res = await authFetch('/api/bootstrap');
      if (res.status === 401) {
        setCurrentUser(null);
        setData(null);
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not load your planner right now.');
      }
      const payload = (await res.json()) as BootstrapPayload;
      setData(payload);
      if (uid) saveCachedBootstrap(uid, payload);
    } catch (err) {
      if (uid) {
        const cached = loadCachedBootstrap(uid);
        if (cached) {
          setData(cached);
          setLoadError(null);
          notify('Showing saved offline data.', 'info');
          setLoadingData(false);
          return;
        }
      }
      console.error('Bootstrap error:', err);
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to your planner.');
    } finally {
      setLoadingData(false);
    }
  }, [currentUid, notify]);

  useEffect(() => {
    if (currentUser) {
      void fetchBootstrap();
    }
  }, [currentUser, fetchBootstrap]);

  // Persist local read cache whenever planner data changes (debounced gently)
  useEffect(() => {
    if (!currentUser || !data) return;
    const timer = window.setTimeout(() => {
      saveCachedBootstrap(currentUser.uid, data);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [currentUser, data]);

  // Replay queued offline updates when connection returns
  useEffect(() => {
    if (!currentUser) return;
    const syncQueue = async () => {
      if (!navigator.onLine) return;
      const {synced} = await flushOfflineQueue(currentUser.uid, authFetch);
      if (synced > 0) {
        notify('Synced offline changes.', 'success');
        void fetchBootstrap();
      }
    };
    window.addEventListener('online', syncQueue);
    return () => window.removeEventListener('online', syncQueue);
  }, [currentUser, fetchBootstrap, notify]);

  // Compute active theme & hero scene
  const isDark = useMemo(() => {
    const mode = data?.preferences.themeMode;
    if (!mode) return guestDark;
    if (mode === 'night') return true;
    if (mode === 'morning') return false;
    return isNightHour();
  }, [data?.preferences.themeMode, guestDark, clockTick]);

  const activeScene: TimeOfDay = useMemo(() => {
    const override = data?.preferences.timeOverride;
    if (override && override !== 'auto') return override;
    return detectTimeOfDay();
  }, [data?.preferences.timeOverride, clockTick]);

  // Apply .dark class + ALL theme-color meta tags
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => {
      meta.setAttribute('content', isDark ? '#1F1B26' : '#FFF8F0');
    });
  }, [isDark]);

  // Helper for JSON API calls (queues supported updates safely while offline)
  const makeQueuedError = () => {
    const e = new Error('Saved offline — will sync when online.');
    e.name = 'OfflineQueuedError';
    return e;
  };
  const isQueuedError = (err: unknown) =>
    err instanceof Error && err.name === 'OfflineQueuedError';

  async function apiJson<T>(url: string, init: RequestInit): Promise<T> {
    const uid = currentUser?.uid;
    const method = (init.method ?? 'GET').toUpperCase();
    const canQueue = method === 'PATCH' || method === 'PUT' || method === 'DELETE';

    if (typeof navigator !== 'undefined' && !navigator.onLine && canQueue && uid) {
      if (enqueueOfflineMutation(uid, url, init)) {
        notify('Saved offline — will sync when online.', 'info');
        throw makeQueuedError();
      }
    }

    try {
      const res = await authFetch(url, init);
      if (res.status === 401) {
        setCurrentUser(null);
        setData(null);
        throw new Error('Please sign in again.');
      }
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Request failed. Please try again.');
      }
      return (await res.json()) as T;
    } catch (err) {
      if (canQueue && uid && (err instanceof TypeError || !navigator.onLine)) {
        if (enqueueOfflineMutation(uid, url, init)) {
          notify('Saved offline — will sync when online.', 'info');
          throw makeQueuedError();
        }
      }
      throw err;
    }
  }

  // Auth handlers
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      const user = await signInWithGoogleOAuth();
      if (user) {
        setCurrentUser(user);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google. Please try again.');
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setAuthError(null);
    const user = await loginWithEmail({email, password});
    setCurrentUser(user);
  };

  const handleEmailRegister = async (displayName: string, email: string, password: string) => {
    setAuthError(null);
    const user = await registerWithEmail({displayName, email, password});
    setCurrentUser(user);
  };

  const handleClearResetToken = () => {
    setResetToken(null);
    if (window.location.pathname === '/reset-password') {
      window.history.replaceState({}, document.title, '/');
    }
  };

  const handleSignOut = async () => {
    clearOfflineData(currentUser?.uid);
    await logoutSession();
    setCurrentUser(null);
    setData(null);
    setLoadError(null);
    setSection('today');
    notify('Signed out gently.');
  };

  // Preferences
  const updatePreferences = async (patch: Partial<Preferences>) => {
    if (!data) return;
    const prev = data.preferences;
    setData({...data, preferences: {...prev, ...patch}});
    try {
      const res = await apiJson<{preferences: Preferences}>('/api/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setData((curr) => (curr ? {...curr, preferences: res.preferences} : curr));
      if (patch.greetingName || patch.waterGoalMl || patch.glassSizeMl) {
        notify('Preferences saved.', 'success');
      }
    } catch (err) {
      if (isQueuedError(err)) return;
      setData((curr) => (curr ? {...curr, preferences: prev} : curr));
      notify(err instanceof Error ? err.message : 'Could not save preferences.', 'error');
    }
  };

  const toggleQuickTheme = () => {
    if (!data) {
      setGuestDark((v) => !v);
      return;
    }
    void updatePreferences({themeMode: isDark ? 'morning' : 'night'});
  };

  // Tasks CRUD
  const handleSaveTask = async (payload: Omit<PlannerTask, 'id' | 'completed'>, id?: number) => {
    if (id) {
      const res = await apiJson<{task: PlannerTask}>(`/api/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setData((c) => (c ? {...c, tasks: c.tasks.map((t) => (t.id === id ? res.task : t))} : c));
      notify('Task updated.', 'success');
    } else {
      const res = await apiJson<{task: PlannerTask}>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setData((c) => (c ? {...c, tasks: [...c.tasks, res.task]} : c));
      notify('Task added.', 'success');
    }
  };

  const handleToggleTask = async (task: PlannerTask) => {
    const next = !task.completed;
    setData((c) => (c ? {...c, tasks: c.tasks.map((t) => (t.id === task.id ? {...t, completed: next} : t))} : c));
    try {
      await apiJson(`/api/tasks/${task.id}`, {method: 'PATCH', body: JSON.stringify({completed: next})});
      if (next) notify('Task completed.', 'success');
    } catch {
      setData((c) => (c ? {...c, tasks: c.tasks.map((t) => (t.id === task.id ? task : t))} : c));
      notify('Could not update task.', 'error');
    }
  };

  const handleDeleteTask = async (id: number) => {
    const prev = data?.tasks ?? [];
    setData((c) => (c ? {...c, tasks: c.tasks.filter((t) => t.id !== id)} : c));
    try {
      await apiJson(`/api/tasks/${id}`, {method: 'DELETE'});
      notify('Task removed.');
    } catch {
      setData((c) => (c ? {...c, tasks: prev} : c));
      notify('Could not delete task.', 'error');
    }
  };

  // Events CRUD
  const handleSaveEvent = async (payload: Omit<PlannerEvent, 'id'>, id?: number) => {
    if (id) {
      const res = await apiJson<{event: PlannerEvent}>(`/api/events/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setData((c) => (c ? {...c, events: c.events.map((e) => (e.id === id ? res.event : e))} : c));
      notify('Event updated.', 'success');
    } else {
      const res = await apiJson<{event: PlannerEvent}>('/api/events', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setData((c) => (c ? {...c, events: [...c.events, res.event]} : c));
      notify('Event scheduled.', 'success');
    }
  };

  const handleDeleteEvent = async (id: number) => {
    const prev = data?.events ?? [];
    setData((c) => (c ? {...c, events: c.events.filter((e) => e.id !== id)} : c));
    try {
      await apiJson(`/api/events/${id}`, {method: 'DELETE'});
      notify('Event deleted.');
    } catch {
      setData((c) => (c ? {...c, events: prev} : c));
      notify('Could not delete event.', 'error');
    }
  };

  // Water Tracker
  const adjustWater = async (deltaGlasses: number) => {
    if (!data) return;
    const current = data.waterLogs.find((w) => w.date === selectedDate) ?? {
      id: -1,
      date: selectedDate,
      amountMl: 0,
      glasses: 0,
    };
    const nextGlasses = Math.max(0, current.glasses + deltaGlasses);
    const nextMl = Math.max(0, nextGlasses * data.preferences.glassSizeMl);

    setData((c) => {
      if (!c) return c;
      const others = c.waterLogs.filter((w) => w.date !== selectedDate);
      return {...c, waterLogs: [{...current, glasses: nextGlasses, amountMl: nextMl}, ...others]};
    });

    try {
      const res = await apiJson<{waterLog: {id: number; date: string; amountMl: number; glasses: number}}>(
        `/api/water/${selectedDate}`,
        {method: 'PUT', body: JSON.stringify({amountMl: nextMl, glasses: nextGlasses})},
      );
      setData((c) => {
        if (!c) return c;
        const others = c.waterLogs.filter((w) => w.date !== selectedDate);
        return {...c, waterLogs: [res.waterLog, ...others]};
      });
    } catch (err) {
      if (isQueuedError(err)) return;
      notify('Could not save hydration update.', 'error');
      void fetchBootstrap();
    }
  };

  // Habits & Orchard
  const handleToggleHabit = async (habitId: number, date: string) => {
    if (!data) return;
    const exists = data.habitLogs.some((l) => l.habitId === habitId && l.date === date);
    setData((c) => {
      if (!c) return c;
      if (exists) {
        return {...c, habitLogs: c.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date))};
      }
      return {...c, habitLogs: [{id: -Date.now(), habitId, date}, ...c.habitLogs]};
    });
    try {
      const res = await apiJson<{completed: boolean; log?: {id: number; habitId: number; date: string}}>(
        `/api/habits/${habitId}/toggle`,
        {method: 'POST', body: JSON.stringify({date})},
      );
      if (res.completed && res.log) {
        setData((c) =>
          c
            ? {
                ...c,
                habitLogs: [res.log!, ...c.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date))],
              }
            : c,
        );
      }
    } catch {
      notify('Could not update habit.', 'error');
      void fetchBootstrap();
    }
  };

  const handleCreateHabit = async (payload: Omit<Habit, 'id' | 'createdAt'>) => {
    const res = await apiJson<{habit: Habit}>('/api/habits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setData((c) => (c ? {...c, habits: [...c.habits, res.habit]} : c));
    notify('New habit flower planted.', 'success');
  };

  const handleUpdateHabit = async (id: number, payload: Partial<Omit<Habit, 'id' | 'createdAt'>>) => {
    const res = await apiJson<{habit: Habit}>(`/api/habits/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setData((c) => (c ? {...c, habits: c.habits.map((h) => (h.id === id ? res.habit : h))} : c));
    notify('Habit updated.', 'success');
  };

  const handleDeleteHabit = async (id: number) => {
    await apiJson(`/api/habits/${id}`, {method: 'DELETE'});
    setData((c) =>
      c ? {...c, habits: c.habits.filter((h) => h.id !== id), habitLogs: c.habitLogs.filter((l) => l.habitId !== id)} : c,
    );
    notify('Habit removed.');
  };

  // Journal & Scrapbooks
  const handleDeleteJournal = async (id: number) => {
    await apiJson(`/api/journal/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, journalEntries: c.journalEntries.filter((j) => j.id !== id)} : c));
    notify('Journal entry deleted.');
  };

  const handleCreateNotebook = async (payload: {
    title: string;
    description: string;
    coverStyle: NotebookCoverStyle;
    coverColor: string;
    ribbonColor: string;
    templateId: string;
  }): Promise<JournalNotebook> => {
    const tpl = JOURNAL_TEMPLATES.find((t) => t.id === payload.templateId) ?? JOURNAL_TEMPLATES[0];
    const res = await apiJson<{notebook: JournalNotebook; page: JournalPage | null}>('/api/notebooks', {
      method: 'POST',
      body: JSON.stringify({
        title: payload.title,
        description: payload.description,
        coverStyle: payload.coverStyle,
        coverColor: payload.coverColor,
        ribbonColor: payload.ribbonColor,
        initialPage: {
          title: tpl.name === 'Blank Notebook' ? 'First page' : tpl.name,
          date: todayIso,
          mood: 'calm',
          paperStyle: tpl.paperStyle,
          paperTint: tpl.paperTint,
          borderStyle: tpl.borderStyle,
          templateId: tpl.id,
          elements: tpl.build(todayIso),
        },
      }),
    });
    setData((c) =>
      c
        ? {
            ...c,
            journalNotebooks: [res.notebook, ...c.journalNotebooks],
            journalPages: res.page ? [...c.journalPages, res.page] : c.journalPages,
          }
        : c,
    );
    notify(`Created "${res.notebook.title}".`, 'success');
    return res.notebook;
  };

  const handleUpdateNotebook = async (
    id: number,
    patch: Partial<Pick<JournalNotebook, 'title' | 'description' | 'coverStyle' | 'coverColor' | 'ribbonColor'>>,
  ) => {
    const res = await apiJson<{notebook: JournalNotebook}>(`/api/notebooks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setData((c) =>
      c
        ? {
            ...c,
            journalNotebooks: c.journalNotebooks.map((n) =>
              n.id === id ? {...n, ...res.notebook, pageCount: n.pageCount} : n,
            ),
          }
        : c,
    );
    notify('Notebook cover updated.', 'success');
  };

  const handleDeleteNotebook = async (id: number) => {
    await apiJson(`/api/notebooks/${id}`, {method: 'DELETE'});
    setData((c) =>
      c
        ? {
            ...c,
            journalNotebooks: c.journalNotebooks.filter((n) => n.id !== id),
            journalPages: c.journalPages.filter((p) => p.notebookId !== id),
          }
        : c,
    );
    notify('Notebook deleted.');
  };

  const handleSeedStarterNotebooks = async () => {
    await apiJson('/api/notebooks/starter', {method: 'POST'});
    await fetchBootstrap();
    notify('Four starter journals added to your shelf.', 'success');
  };

  const handleCreatePage = async (
    notebookId: number,
    payload: Omit<JournalPage, 'id' | 'notebookId' | 'pageOrder' | 'createdAt' | 'updatedAt'>,
  ): Promise<JournalPage> => {
    const res = await apiJson<{page: JournalPage}>(`/api/notebooks/${notebookId}/pages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setData((c) =>
      c
        ? {
            ...c,
            journalPages: [...c.journalPages, res.page],
            journalNotebooks: c.journalNotebooks.map((n) =>
              n.id === notebookId ? {...n, pageCount: n.pageCount + 1, updatedAt: res.page.updatedAt} : n,
            ),
          }
        : c,
    );
    return res.page;
  };

  const handleUpdatePage = async (
    pageId: number,
    patch: Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>,
  ) => {
    try {
      const res = await apiJson<{page: JournalPage}>(`/api/pages/${pageId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setData((c) =>
        c
          ? {
              ...c,
              journalPages: c.journalPages.map((p) => (p.id === pageId ? res.page : p)),
              journalNotebooks: c.journalNotebooks.map((n) =>
                n.id === res.page.notebookId ? {...n, updatedAt: res.page.updatedAt} : n,
              ),
            }
          : c,
      );
    } catch (err) {
      if (isQueuedError(err)) {
        setData((c) =>
          c
            ? {
                ...c,
                journalPages: c.journalPages.map((p) =>
                  p.id === pageId ? {...p, ...patch, updatedAt: new Date().toISOString()} : p,
                ),
              }
            : c,
        );
        return;
      }
      throw err;
    }
  };

  const handleDuplicatePage = async (pageId: number): Promise<JournalPage> => {
    const res = await apiJson<{page: JournalPage}>(`/api/pages/${pageId}/duplicate`, {
      method: 'POST',
    });
    setData((c) => {
      if (!c) return c;
      const siblings = c.journalPages
        .filter((p) => p.notebookId === res.page.notebookId)
        .sort((a, b) => a.pageOrder - b.pageOrder || a.id - b.id);
      const others = c.journalPages.filter((p) => p.notebookId !== res.page.notebookId);
      const idx = siblings.findIndex((p) => p.id === pageId);
      siblings.splice(idx + 1, 0, res.page);
      const reindexed = siblings.map((p, i) => ({...p, pageOrder: i}));
      return {
        ...c,
        journalPages: [...others, ...reindexed],
        journalNotebooks: c.journalNotebooks.map((n) =>
          n.id === res.page.notebookId ? {...n, pageCount: n.pageCount + 1, updatedAt: res.page.updatedAt} : n,
        ),
      };
    });
    return res.page;
  };

  const handleReorderPages = async (notebookId: number, orderedPageIds: number[]) => {
    await apiJson('/api/pages/reorder', {
      method: 'POST',
      body: JSON.stringify({notebookId, orderedPageIds}),
    });
    const orderMap = new Map(orderedPageIds.map((id, i) => [id, i]));
    setData((c) =>
      c
        ? {
            ...c,
            journalPages: c.journalPages.map((p) =>
              p.notebookId === notebookId && orderMap.has(p.id) ? {...p, pageOrder: orderMap.get(p.id)!} : p,
            ),
          }
        : c,
    );
  };

  const handleDeletePage = async (pageId: number) => {
    const target = data?.journalPages.find((p) => p.id === pageId);
    await apiJson(`/api/pages/${pageId}`, {method: 'DELETE'});
    setData((c) =>
      c
        ? {
            ...c,
            journalPages: c.journalPages.filter((p) => p.id !== pageId),
            journalNotebooks: target
              ? c.journalNotebooks.map((n) =>
                  n.id === target.notebookId ? {...n, pageCount: Math.max(0, n.pageCount - 1)} : n,
                )
              : c.journalNotebooks,
          }
        : c,
    );
  };

  // Goals & Vision
  const handleCreateGoal = async (payload: Omit<Goal, 'id' | 'milestones'>) => {
    const res = await apiJson<{goal: Goal}>('/api/goals', {method: 'POST', body: JSON.stringify(payload)});
    setData((c) => (c ? {...c, goals: [...c.goals, res.goal]} : c));
    notify('Goal created.', 'success');
  };
  const handleDeleteGoal = async (id: number) => {
    await apiJson(`/api/goals/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, goals: c.goals.filter((g) => g.id !== id)} : c));
  };
  const handleAddMilestone = async (goalId: number, title: string) => {
    const res = await apiJson<{milestone: Goal['milestones'][number]}>(`/api/goals/${goalId}/milestones`, {
      method: 'POST',
      body: JSON.stringify({title}),
    });
    setData((c) =>
      c ? {...c, goals: c.goals.map((g) => (g.id === goalId ? {...g, milestones: [...g.milestones, res.milestone]} : g))} : c,
    );
  };
  const handleToggleMilestone = async (id: number, completed: boolean) => {
    setData((c) =>
      c
        ? {
            ...c,
            goals: c.goals.map((g) => ({
              ...g,
              milestones: g.milestones.map((m) => (m.id === id ? {...m, completed} : m)),
            })),
          }
        : c,
    );
    await apiJson(`/api/milestones/${id}`, {method: 'PATCH', body: JSON.stringify({completed})});
  };
  const handleDeleteMilestone = async (id: number) => {
    await apiJson(`/api/milestones/${id}`, {method: 'DELETE'});
    setData((c) =>
      c ? {...c, goals: c.goals.map((g) => ({...g, milestones: g.milestones.filter((m) => m.id !== id)}))} : c,
    );
  };
  const handleCreateVision = async (payload: Omit<VisionItem, 'id'>) => {
    const res = await apiJson<{item: VisionItem}>('/api/vision', {method: 'POST', body: JSON.stringify(payload)});
    setData((c) => (c ? {...c, visionItems: [res.item, ...c.visionItems]} : c));
    notify('Added to your vision board.', 'success');
  };
  const handleDeleteVision = async (id: number) => {
    await apiJson(`/api/vision/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, visionItems: c.visionItems.filter((v) => v.id !== id)} : c));
  };

  // Wellness & Sleep
  const handleSaveWellness = async (date: string, payload: Omit<WellnessLog, 'id' | 'date'>) => {
    const res = await apiJson<{wellnessLog: WellnessLog}>(`/api/wellness/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setData((c) =>
      c ? {...c, wellnessLogs: [res.wellnessLog, ...c.wellnessLogs.filter((w) => w.date !== date)]} : c,
    );
    notify('Wellness check-in saved.', 'success');
  };
  const handleAddSleep = async (payload: Omit<SleepLog, 'id'>) => {
    const res = await apiJson<{sleepLog: SleepLog}>('/api/sleep', {method: 'POST', body: JSON.stringify(payload)});
    setData((c) => (c ? {...c, sleepLogs: [res.sleepLog, ...c.sleepLogs]} : c));
    notify('Sleep logged.', 'success');
  };
  const handleDeleteSleep = async (id: number) => {
    await apiJson(`/api/sleep/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, sleepLogs: c.sleepLogs.filter((s) => s.id !== id)} : c));
  };

  // Fitness
  const handleAddWorkout = async (payload: Omit<Workout, 'id'>) => {
    const res = await apiJson<{workout: Workout}>('/api/workouts', {method: 'POST', body: JSON.stringify(payload)});
    setData((c) => (c ? {...c, workouts: [res.workout, ...c.workouts]} : c));
    notify('Movement logged.', 'success');
  };
  const handleToggleWorkout = async (id: number, completed: boolean) => {
    const res = await apiJson<{workout: Workout}>(`/api/workouts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({completed}),
    });
    setData((c) => (c ? {...c, workouts: c.workouts.map((w) => (w.id === id ? res.workout : w))} : c));
  };
  const handleDeleteWorkout = async (id: number) => {
    await apiJson(`/api/workouts/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, workouts: c.workouts.filter((w) => w.id !== id)} : c));
  };

  // Nutrition
  const handleAddMeal = async (payload: Omit<Meal, 'id'>) => {
    const res = await apiJson<{meal: Meal}>('/api/meals', {method: 'POST', body: JSON.stringify(payload)});
    setData((c) => (c ? {...c, meals: [...c.meals, res.meal]} : c));
    notify('Meal logged.', 'success');
  };
  const handleDeleteMeal = async (id: number) => {
    await apiJson(`/api/meals/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, meals: c.meals.filter((m) => m.id !== id)} : c));
  };
  const handleAddGrocery = async (name: string, category: string) => {
    const res = await apiJson<{item: {id: number; name: string; category: string; checked: boolean}}>('/api/grocery', {
      method: 'POST',
      body: JSON.stringify({name, category}),
    });
    setData((c) => (c ? {...c, groceryItems: [...c.groceryItems, res.item]} : c));
  };
  const handleToggleGrocery = async (id: number, checked: boolean) => {
    setData((c) => (c ? {...c, groceryItems: c.groceryItems.map((g) => (g.id === id ? {...g, checked} : g))} : c));
    await apiJson(`/api/grocery/${id}`, {method: 'PATCH', body: JSON.stringify({checked})});
  };
  const handleDeleteGrocery = async (id: number) => {
    await apiJson(`/api/grocery/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, groceryItems: c.groceryItems.filter((g) => g.id !== id)} : c));
  };

  // Finance
  const handleAddTransaction = async (payload: Omit<Transaction, 'id'>) => {
    const res = await apiJson<{transaction: Transaction}>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setData((c) => (c ? {...c, transactions: [res.transaction, ...c.transactions]} : c));
    notify('Transaction saved.', 'success');
  };
  const handleDeleteTransaction = async (id: number) => {
    await apiJson(`/api/transactions/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, transactions: c.transactions.filter((t) => t.id !== id)} : c));
  };
  const handleUpdateBudget = async (category: string, limitCents: number) => {
    const res = await apiJson<{budget: {id: number; category: string; limitCents: number}}>(
      `/api/budgets/${encodeURIComponent(category)}`,
      {method: 'PUT', body: JSON.stringify({limitCents})},
    );
    setData((c) =>
      c ? {...c, budgets: [...c.budgets.filter((b) => b.category !== category), res.budget]} : c,
    );
    notify(`${category} budget updated.`, 'success');
  };

  // Notes & Lists
  const handleCreateNote = async (payload: Omit<PersonalNote, 'id' | 'updatedAt'>) => {
    const res = await apiJson<{note: PersonalNote}>('/api/notes', {method: 'POST', body: JSON.stringify(payload)});
    setData((c) => (c ? {...c, notes: [res.note, ...c.notes]} : c));
    notify('Page saved.', 'success');
  };
  const handleUpdateNote = async (id: number, patch: Partial<Omit<PersonalNote, 'id' | 'updatedAt'>>) => {
    const res = await apiJson<{note: PersonalNote}>(`/api/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setData((c) => (c ? {...c, notes: c.notes.map((n) => (n.id === id ? res.note : n))} : c));
  };
  const handleDeleteNote = async (id: number) => {
    await apiJson(`/api/notes/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, notes: c.notes.filter((n) => n.id !== id)} : c));
  };

  // Focus sessions
  const handleCompleteFocus = async (minutes: number, label: string) => {
    const res = await apiJson<{session: {id: number; date: string; minutes: number; label: string; completedAt: string}}>(
      '/api/focus',
      {method: 'POST', body: JSON.stringify({date: selectedDate, minutes, label})},
    );
    setData((c) => (c ? {...c, focusSessions: [res.session, ...c.focusSessions]} : c));
    notify(`Logged ${minutes} min focus session.`, 'success');
  };

  // My Ibadah handlers
  const handleUpdateIbadahSettings = async (patch: Partial<IbadahSettings>) => {
    const res = await apiJson<{settings: IbadahSettings}>('/api/ibadah/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setData((c) => (c ? {...c, ibadahSettings: res.settings} : c));
  };

  const handleTogglePrayer = async (date: string, prayerKey: PrayerKey, completed: boolean, onTime = true) => {
    setData((c) => {
      if (!c) return c;
      const others = c.prayerLogs.filter((l) => !(l.date === date && l.prayerKey === prayerKey));
      return {...c, prayerLogs: [{id: -Date.now(), date, prayerKey, completed, onTime}, ...others]};
    });
    try {
      const res = await apiJson<{prayerLog: PrayerLog}>('/api/ibadah/prayers', {
        method: 'PUT',
        body: JSON.stringify({date, prayerKey, completed, onTime}),
      });
      setData((c) => {
        if (!c) return c;
        const others = c.prayerLogs.filter((l) => !(l.date === date && l.prayerKey === prayerKey));
        return {...c, prayerLogs: [res.prayerLog, ...others]};
      });
    } catch {
      notify('Could not save prayer status.', 'error');
      void fetchBootstrap();
    }
  };

  const handleAddQuranReading = async (payload: Omit<QuranReading, 'id' | 'createdAt'>) => {
    const res = await apiJson<{reading: QuranReading}>('/api/ibadah/quran', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setData((c) => (c ? {...c, quranReadings: [res.reading, ...c.quranReadings]} : c));
  };

  const handleDeleteQuranReading = async (id: number) => {
    await apiJson(`/api/ibadah/quran/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, quranReadings: c.quranReadings.filter((r) => r.id !== id)} : c));
  };

  const handleAddBookmark = async (payload: Omit<QuranBookmark, 'id' | 'createdAt'>) => {
    const res = await apiJson<{bookmark: QuranBookmark}>('/api/ibadah/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setData((c) => (c ? {...c, quranBookmarks: [res.bookmark, ...c.quranBookmarks]} : c));
  };

  const handleDeleteBookmark = async (id: number) => {
    await apiJson(`/api/ibadah/bookmarks/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, quranBookmarks: c.quranBookmarks.filter((b) => b.id !== id)} : c));
  };

  const handleUpdateAdhkar = async (
    date: string,
    dhikrId: string,
    category: AdhkarCategory,
    count: number,
    completed: boolean,
  ) => {
    setData((c) => {
      if (!c) return c;
      const others = c.adhkarLogs.filter((a) => !(a.date === date && a.dhikrId === dhikrId));
      return {...c, adhkarLogs: [{id: -Date.now(), date, dhikrId, category, count, completed}, ...others]};
    });
    const res = await apiJson<{adhkarLog: AdhkarLog}>('/api/ibadah/adhkar', {
      method: 'PUT',
      body: JSON.stringify({date, dhikrId, category, count, completed}),
    });
    setData((c) => {
      if (!c) return c;
      const others = c.adhkarLogs.filter((a) => !(a.date === date && a.dhikrId === dhikrId));
      return {...c, adhkarLogs: [res.adhkarLog, ...others]};
    });
  };

  const handleToggleAdhkarFavorite = async (dhikrId: string) => {
    const res = await apiJson<{favorited: boolean; dhikrId: string}>('/api/ibadah/adhkar/favorite', {
      method: 'POST',
      body: JSON.stringify({dhikrId}),
    });
    setData((c) => {
      if (!c) return c;
      const next = res.favorited
        ? Array.from(new Set([...c.adhkarFavorites, dhikrId]))
        : c.adhkarFavorites.filter((id) => id !== dhikrId);
      return {...c, adhkarFavorites: next};
    });
  };

  const handleAddPersonalDua = async (payload: Omit<PersonalDua, 'id' | 'createdAt' | 'updatedAt'>) => {
    const res = await apiJson<{dua: PersonalDua}>('/api/ibadah/duas', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setData((c) => (c ? {...c, personalDuas: [res.dua, ...c.personalDuas]} : c));
  };

  const handleTogglePersonalDuaFavorite = async (dua: PersonalDua) => {
    const res = await apiJson<{dua: PersonalDua}>(`/api/ibadah/duas/${dua.id}`, {
      method: 'PATCH',
      body: JSON.stringify({isFavorite: !dua.isFavorite}),
    });
    setData((c) => (c ? {...c, personalDuas: c.personalDuas.map((d) => (d.id === dua.id ? res.dua : d))} : c));
  };

  const handleDeletePersonalDua = async (id: number) => {
    await apiJson(`/api/ibadah/duas/${id}`, {method: 'DELETE'});
    setData((c) => (c ? {...c, personalDuas: c.personalDuas.filter((d) => d.id !== id)} : c));
  };

  const handleSaveIbadahReflection = async (date: string, content: string) => {
    const res = await apiJson<{reflection: IbadahReflection}>(`/api/ibadah/reflection/${date}`, {
      method: 'PUT',
      body: JSON.stringify({content}),
    });
    setData((c) => {
      if (!c) return c;
      const others = c.ibadahReflections.filter((r) => r.date !== date);
      return {...c, ibadahReflections: [res.reflection, ...others]};
    });
  };

  // Data reset / seed
  const handleClearData = async () => {
    await apiJson('/api/data/clear', {method: 'POST'});
    await fetchBootstrap();
    notify('All planner entries cleared. Welcome to a fresh start.', 'success');
  };

  const handleRestoreSample = async () => {
    await apiJson('/api/data/seed', {method: 'POST'});
    await fetchBootstrap();
    notify('Gentle starter examples restored.', 'success');
  };

  const navigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const activeLang: LanguageMode = data?.preferences.languageMode ?? 'mixed';
  langModeRef.current = activeLang;

  // Auth / Loading states
  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)]">
        <div className="flex flex-col items-center gap-3">
          <YoumiLogo size={46} />
          <p className="text-sm font-medium text-[var(--text-muted)]">
            {activeLang === 'ar' ? 'جارٍ فتح يومي...' : 'Opening YOUMI...'}
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LanguageProvider mode={activeLang} onChangeMode={() => {}}>
        <SignInScreen
          authConfig={authConfig}
          initialResetToken={resetToken}
          onGoogleSignIn={handleGoogleSignIn}
          onEmailLogin={handleEmailLogin}
          onEmailRegister={handleEmailRegister}
          onForgotPassword={requestPasswordReset}
          onResetPassword={confirmPasswordReset}
          onClearResetToken={handleClearResetToken}
          error={authError}
          onClearError={() => setAuthError(null)}
          isDark={isDark}
          onToggleTheme={toggleQuickTheme}
        />
      </LanguageProvider>
    );
  }

  if (loadingData && !data) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)]">
        <div className="flex flex-col items-center gap-3">
          <YoumiLogo size={48} />
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            {activeLang === 'ar' ? 'جارٍ تجهيز مخططك...' : 'Preparing your planner...'}
          </p>
        </div>
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] px-4">
        <div className="youmi-surface max-w-md rounded-3xl p-8 text-center">
          <YoumiLogo size={44} />
          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {activeLang === 'ar' ? 'تعذر تحميل مساحتك' : "Couldn't load your space"}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{loadError}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void fetchBootstrap()}
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {activeLang === 'ar' ? 'إعادة المحاولة' : 'Try again'}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-2xl border border-[var(--border-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)]"
            >
              {activeLang === 'ar' ? 'تسجيل الخروج' : 'Sign out'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const selectedWaterLog = data.waterLogs.find((w) => w.date === selectedDate);
  const todayFocusMinutes = data.focusSessions
    .filter((f) => f.date === selectedDate)
    .reduce((acc, f) => acc + f.minutes, 0);

  const langMode: LanguageMode = data.preferences.languageMode ?? 'mixed';

  return (
    <LanguageProvider
      mode={langMode}
      onChangeMode={(next) => void updatePreferences({languageMode: next})}
    >
    <div className="flex min-h-[100dvh] overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-e border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-4 py-5 backdrop-blur-md lg:flex">
        {/* Brand */}
        <button
          type="button"
          onClick={() => navigate('today')}
          className="mb-5 flex cursor-pointer items-center gap-3 px-2 text-start"
        >
          <YoumiLogo size={36} />
          <div>
            <div className="text-lg font-bold leading-none tracking-tight text-[var(--text-primary)]">
              {langMode === 'ar' ? 'يومي' : 'YOUMI'}
            </div>
            <div className="font-hand mt-0.5 text-base leading-none text-[var(--text-muted)]">
              {langMode === 'ar' ? 'يومك، بطريقتك.' : 'Your day, your way.'}
            </div>
          </div>
        </button>

        {/* Nav Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto pe-1 no-scrollbar" aria-label={langMode === 'ar' ? 'التنقل الرئيسي' : 'Main navigation'}>
          <div className="space-y-1">
            {NAV_PRIMARY.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug font-medium transition-colors ${
                    active
                      ? 'bg-[var(--bg-tint-lavender)] font-semibold text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span className="truncate py-0.5">{navText(item, langMode)}</span>
                </button>
              );
            })}
          </div>

          <div>
            <p className="mb-2 px-3.5 text-xs leading-relaxed font-semibold text-[var(--text-muted)]">
              {langMode === 'ar' ? 'الروحانية' : langMode === 'en' ? 'Faith' : 'Faith | العبادة'}
            </p>
            <div className="space-y-1">
              {NAV_SPIRITUAL.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug font-medium transition-colors ${
                      active
                        ? 'bg-[var(--bg-tint-lavender)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span className="truncate py-0.5">{navText(item, langMode)}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`shrink-0 rounded-full bg-[var(--bg-tint-lavender)] px-2 py-0.5 font-bold text-[var(--accent-lavender)] ${
                          langMode === 'ar' ? 'text-[11px] leading-snug tracking-normal' : 'text-[10px] tracking-[0.12em]'
                        }`}
                      >
                        {langMode === 'ar' ? 'قريبًا' : item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 px-3.5 text-xs leading-relaxed font-semibold text-[var(--text-muted)]">
              {langMode === 'ar' ? 'الحياة' : langMode === 'en' ? 'Life' : 'Life | الحياة'}
            </p>
            <div className="space-y-1">
              {NAV_LIFE.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug font-medium transition-colors ${
                      active
                        ? 'bg-[var(--bg-tint-lavender)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span className="truncate py-0.5">{navText(item, langMode)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Sidebar Footer Controls */}
        <div className="mt-4 space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex justify-center">
            <LanguageSwitcher
              mode={langMode}
              dark={isDark}
              onChange={(next) => void updatePreferences({languageMode: next})}
            />
          </div>

          <PWAInstallButton />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleQuickTheme}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-lavender)]"
              aria-label={langMode === 'ar' ? 'تبديل الوضع الصباحي أو الليلي' : 'Toggle Morning or Night mode'}
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{isDark ? (langMode === 'ar' ? 'صباحي' : 'Morning') : (langMode === 'ar' ? 'ليلي' : 'Night')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('settings')}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-[var(--border-subtle)] transition-colors ${
                section === 'settings'
                  ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              aria-label={langMode === 'ar' ? 'الإعدادات' : 'Settings'}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate('settings')}
            className="flex w-full items-center gap-2.5 rounded-2xl px-2 py-1.5 text-start transition-colors hover:bg-[var(--bg-surface-soft)]"
          >
            {data.user.photoUrl ? (
              <img
                src={data.user.photoUrl}
                alt={data.user.displayName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 shrink-0 rounded-xl object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-tint-blush)] text-xs font-bold text-[var(--text-primary)]">
                {(data.user.displayName[0] ?? 'Y').toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{data.user.displayName}</p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {langMode === 'ar' ? 'مساحتك الشخصية' : 'Personal space'}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Mobile Top Header (52px) */}
        <header className="pt-safe sticky top-0 z-30 flex min-h-[54px] items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/88 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => navigate('today')}
            className="flex items-center gap-2.5"
          >
            <YoumiLogo size={30} />
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
              {langMode === 'ar' ? 'يومي' : 'YOUMI'}
            </span>
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleQuickTheme}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
              aria-label={langMode === 'ar' ? 'تبديل المظهر' : 'Toggle theme'}
            >
              {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-primary)] hover:bg-[var(--bg-surface-soft)]"
              aria-label={langMode === 'ar' ? 'فتح القائمة' : 'Open menu'}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pt-7 lg:pb-10">
          {section === 'today' && (
            <TodayView
              todayIso={todayIso}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              preferences={data.preferences}
              activeScene={activeScene}
              onChangeScene={(timeOverride) => void updatePreferences({timeOverride})}
              tasks={data.tasks}
              events={data.events}
              habits={data.habits}
              habitLogs={data.habitLogs}
              waterLog={selectedWaterLog}
              focusSessions={data.focusSessions}
              onToggleTask={(t) => void handleToggleTask(t)}
              onOpenAddTask={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              onEditTask={(t) => {
                setEditingTask(t);
                setTaskModalOpen(true);
              }}
              onDeleteTask={(id) => void handleDeleteTask(id)}
              onOpenAddEvent={() => {
                setEditingEvent(null);
                setEventModalOpen(true);
              }}
              onEditEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
              onDeleteEvent={(id) => void handleDeleteEvent(id)}
              onOpenAddNote={() => setNoteModalOpen(true)}
              onOpenFocus={() => setFocusModalOpen(true)}
              onToggleHabit={(hid, d) => void handleToggleHabit(hid, d)}
              onAddWater={() => void adjustWater(1)}
              onRemoveWater={() => void adjustWater(-1)}
              onUpdateWaterGoal={(ml) => void updatePreferences({waterGoalMl: ml})}
              onNavigate={navigate}
            />
          )}

          {section === 'calendar' && (
            <CalendarView
              todayIso={todayIso}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              events={data.events}
              onAddEvent={() => {
                setEditingEvent(null);
                setEventModalOpen(true);
              }}
              onEditEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalOpen(true);
              }}
              onDeleteEvent={(id) => void handleDeleteEvent(id)}
            />
          )}

          {section === 'habits' && (
            <HabitsOrchardView
              todayIso={todayIso}
              habits={data.habits}
              habitLogs={data.habitLogs}
              onToggleHabit={(hid, d) => void handleToggleHabit(hid, d)}
              onCreateHabit={handleCreateHabit}
              onUpdateHabit={handleUpdateHabit}
              onDeleteHabit={handleDeleteHabit}
            />
          )}

          {section === 'journal' && (
            <JournalView
              todayIso={todayIso}
              entries={data.journalEntries}
              notebooks={data.journalNotebooks}
              pages={data.journalPages}
              onCreateNotebook={handleCreateNotebook}
              onUpdateNotebook={handleUpdateNotebook}
              onDeleteNotebook={handleDeleteNotebook}
              onSeedStarterNotebooks={handleSeedStarterNotebooks}
              onCreatePage={handleCreatePage}
              onUpdatePage={handleUpdatePage}
              onDuplicatePage={handleDuplicatePage}
              onReorderPages={handleReorderPages}
              onDeletePage={handleDeletePage}
              onDeleteEntry={handleDeleteJournal}
              onNotify={notify}
            />
          )}

          {section === 'ibadah' && (
            <IbadahView
              todayIso={todayIso}
              settings={data.ibadahSettings}
              prayerLogs={data.prayerLogs}
              quranReadings={data.quranReadings}
              quranBookmarks={data.quranBookmarks}
              adhkarLogs={data.adhkarLogs}
              adhkarFavorites={data.adhkarFavorites}
              personalDuas={data.personalDuas}
              reflections={data.ibadahReflections}
              habits={data.habits}
              habitLogs={data.habitLogs}
              onUpdateSettings={handleUpdateIbadahSettings}
              onTogglePrayer={handleTogglePrayer}
              onAddQuranReading={handleAddQuranReading}
              onDeleteQuranReading={handleDeleteQuranReading}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={handleDeleteBookmark}
              onUpdateAdhkar={handleUpdateAdhkar}
              onToggleAdhkarFavorite={handleToggleAdhkarFavorite}
              onAddPersonalDua={handleAddPersonalDua}
              onTogglePersonalDuaFavorite={handleTogglePersonalDuaFavorite}
              onDeletePersonalDua={handleDeletePersonalDua}
              onSaveReflection={handleSaveIbadahReflection}
              onToggleHabit={handleToggleHabit}
              onCreateIbadahHabit={handleCreateHabit}
              onNotify={notify}
            />
          )}

          {section === 'ramadan' && <RamadanSoonView />}

          {section === 'goals' && (
            <GoalsView
              goals={data.goals}
              visionItems={data.visionItems}
              onCreateGoal={handleCreateGoal}
              onDeleteGoal={handleDeleteGoal}
              onAddMilestone={handleAddMilestone}
              onToggleMilestone={handleToggleMilestone}
              onDeleteMilestone={handleDeleteMilestone}
              onCreateVision={handleCreateVision}
              onDeleteVision={handleDeleteVision}
            />
          )}

          {section === 'wellness' && (
            <WellnessSleepView
              todayIso={todayIso}
              wellnessLogs={data.wellnessLogs}
              sleepLogs={data.sleepLogs}
              onSaveWellness={handleSaveWellness}
              onAddSleep={handleAddSleep}
              onDeleteSleep={handleDeleteSleep}
            />
          )}

          {section === 'fitness' && (
            <FitnessView
              todayIso={todayIso}
              workouts={data.workouts}
              onAddWorkout={handleAddWorkout}
              onToggleWorkout={handleToggleWorkout}
              onDeleteWorkout={handleDeleteWorkout}
            />
          )}

          {section === 'nutrition' && (
            <NutritionView
              todayIso={todayIso}
              meals={data.meals}
              groceryItems={data.groceryItems}
              onAddMeal={handleAddMeal}
              onDeleteMeal={handleDeleteMeal}
              onAddGrocery={handleAddGrocery}
              onToggleGrocery={handleToggleGrocery}
              onDeleteGrocery={handleDeleteGrocery}
            />
          )}

          {section === 'finance' && (
            <FinanceView
              todayIso={todayIso}
              transactions={data.transactions}
              budgets={data.budgets}
              onAddTransaction={handleAddTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onUpdateBudget={handleUpdateBudget}
            />
          )}

          {section === 'notes' && (
            <NotesView
              notes={data.notes}
              onCreateNote={handleCreateNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              user={data.user}
              preferences={data.preferences}
              onUpdatePreferences={updatePreferences}
              onClearAllData={handleClearData}
              onRestoreSampleData={handleRestoreSample}
              onSignOut={handleSignOut}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar (56px, total sticky mobile chrome ~110px <= 15% of 812px) */}
        <nav
          className="pb-safe fixed right-0 bottom-0 left-0 z-30 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md lg:hidden"
          aria-label={langMode === 'ar' ? 'التنقل على الهاتف' : 'Mobile navigation'}
        >
          {NAV_PRIMARY.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] leading-snug font-medium transition-colors ${
                  active ? 'text-[var(--accent-lavender)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="max-w-full truncate px-0.5">{langMode === 'ar' ? item.ar : item.en}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile Drawer Menu for Life & Settings */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1D1626]/48 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="pt-safe pb-safe animate-fade-rise flex h-full w-72 flex-col bg-[var(--bg-surface)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <YoumiLogo size={32} />
                <span className="text-base font-bold text-[var(--text-primary)]">
                  {langMode === 'ar' ? 'يومي' : 'YOUMI'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)]"
                aria-label={langMode === 'ar' ? 'إغلاق القائمة' : 'Close menu'}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto">
              <div className="flex justify-center pb-1">
                <LanguageSwitcher
                  mode={langMode}
                  dark={isDark}
                  onChange={(next) => void updatePreferences({languageMode: next})}
                />
              </div>

              <div className="space-y-1">
                <p className="mb-1.5 px-3 text-xs leading-relaxed font-semibold text-[var(--text-muted)]">
                  {langMode === 'ar' ? 'المخطط' : 'Planner'}
                </p>
                {NAV_PRIMARY.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed font-medium ${
                        section === item.id ? 'bg-[var(--bg-tint-lavender)] font-semibold' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5 shrink-0" /> {navText(item, langMode)}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <p className="mb-1.5 px-3 text-xs leading-relaxed font-semibold text-[var(--text-muted)]">
                  {langMode === 'ar' ? 'الروحانية' : langMode === 'en' ? 'Faith' : 'Faith | العبادة'}
                </p>
                {NAV_SPIRITUAL.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed font-medium ${
                        section === item.id ? 'bg-[var(--bg-tint-lavender)] font-semibold' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4.5 w-4.5 shrink-0" /> {navText(item, langMode)}
                      </span>
                      {item.badge && (
                        <span
                          className={`shrink-0 rounded-full bg-[var(--bg-tint-lavender)] px-2 py-0.5 font-bold text-[var(--accent-lavender)] ${
                            langMode === 'ar' ? 'text-[11px] leading-snug tracking-normal' : 'text-[10px] tracking-[0.12em]'
                          }`}
                        >
                          {langMode === 'ar' ? 'قريبًا' : item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <p className="mb-1.5 px-3 text-xs leading-relaxed font-semibold text-[var(--text-muted)]">
                  {langMode === 'ar' ? 'الحياة' : langMode === 'en' ? 'Life' : 'Life | الحياة'}
                </p>
                {NAV_LIFE.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed font-medium ${
                        section === item.id ? 'bg-[var(--bg-tint-lavender)] font-semibold' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" /> {navText(item, langMode)}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)]"
                >
                  <Settings className="h-4.5 w-4.5" /> {langMode === 'ar' ? 'الإعدادات' : langMode === 'en' ? 'Settings' : 'Settings | الإعدادات'}
                </button>
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Modals */}
      <TaskModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        defaultDate={selectedDate}
        initialTask={editingTask}
        onSave={handleSaveTask}
      />

      <EventModal
        open={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        defaultDate={selectedDate}
        initialEvent={editingEvent}
        onSave={handleSaveEvent}
      />

      <QuickNoteModal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        onSave={async (title, content, folder) => {
          await handleCreateNote({
            title,
            content,
            folder,
            kind: 'note',
            checklist: [],
            pinned: false,
          });
        }}
      />

      <FocusModal
        open={focusModalOpen}
        onClose={() => setFocusModalOpen(false)}
        totalTodayMinutes={todayFocusMinutes}
        onCompleteSession={handleCompleteFocus}
      />

      <OfflineIndicator />
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
    </LanguageProvider>
  );
}
