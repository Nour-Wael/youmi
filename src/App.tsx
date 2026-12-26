import {
  Bell,
  BookHeart,
  Calendar,
  Dumbbell,
  Flower2,
  HeartPulse,
  Home,
  Lock,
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
import {JOURNAL_TEMPLATES} from './components/journal/JournalTemplates.ts';
import {ProfileLockScreen} from './components/ProfileLockScreen.tsx';
import {OfflineIndicator, PWAInstallButton, PWAUpdateBanner} from './components/PWAWidgets.tsx';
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
import {SpiritualCompanionView} from './components/views/SpiritualCompanionView.tsx';
import {TodayView} from './components/views/TodayView.tsx';
import {WellnessSleepView} from './components/views/WellnessSleepView.tsx';
import {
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
import {
  restoreCloudToNewLocalProfile,
  syncLocalProfileToCloud,
} from './lib/cloudSync.ts';
import {detectTimeOfDay, isNightHour, toIsoDate} from './lib/dateUtils.ts';
import {
  applyDocumentDirection,
  LanguageProvider,
  LanguageSwitcher,
  normalizeLanguageMode,
  readSavedLanguageMode,
} from './lib/i18n.tsx';
import type {SyncStateRecord} from './lib/localDb.ts';
import {pickRandomHabitEncouragement} from './lib/spiritualCompanion.ts';
import {
  addLocalFocusSession,
  addLocalGrocery,
  addLocalMeal,
  addLocalMilestone,
  addLocalPersonalDua,
  addLocalQuranBookmark,
  addLocalQuranReading,
  addLocalSleepLog,
  addLocalTransaction,
  addLocalVisionItem,
  addLocalWorkout,
  checkLocalProfilePin,
  clearProfileData,
  createLocalGoal,
  createLocalHabit,
  createLocalJournalPage,
  createLocalNote,
  createLocalNotebook,
  createLocalProfile,
  deleteLocalEvent,
  deleteLocalGoal,
  deleteLocalGrocery,
  deleteLocalHabit,
  deleteLocalJournalEntry,
  deleteLocalJournalPage,
  deleteLocalMeal,
  deleteLocalMilestone,
  deleteLocalNote,
  deleteLocalNotebook,
  deleteLocalPersonalDua,
  deleteLocalProfile,
  deleteLocalQuranBookmark,
  deleteLocalQuranReading,
  deleteLocalSleepLog,
  deleteLocalTask,
  deleteLocalTransaction,
  deleteLocalVisionItem,
  deleteLocalWorkout,
  duplicateLocalJournalPage,
  ensureActiveProfile,
  getCompanionSettings,
  getProfileSyncState,
  listLocalProfiles,
  loadLocalBootstrap,
  patchLocalTask,
  putLocalWater,
  removeLocalProfilePin,
  renameLocalProfile,
  reorderLocalJournalPages,
  saveLocalBudget,
  saveLocalEvent,
  saveLocalIbadahReflection,
  saveLocalTask,
  saveLocalWellness,
  seedProfileStarterData,
  seedStarterNotebooksForProfile,
  setActiveProfileId,
  setLocalProfilePin,
  toggleLocalAdhkarFavorite,
  toggleLocalGrocery,
  toggleLocalHabitLog,
  toggleLocalMilestone,
  toggleLocalPersonalDuaFavorite,
  toggleLocalWorkout,
  updateLocalHabit,
  updateLocalIbadahSettings,
  updateLocalJournalPage,
  updateLocalNote,
  updateLocalNotebook,
  updateLocalPreferences,
  upsertLocalAdhkarLog,
  upsertLocalPrayerLog,
  type PublicLocalProfile,
} from './lib/localRepository.ts';
import type {
  AdhkarCategory,
  BootstrapPayload,
  CompanionNotificationSettings,
  CompanionTab,
  Goal,
  Habit,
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
  {id: 'companion', en: 'Rouh Youmi', ar: 'روح يومي', icon: Bell},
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
  return mode === 'ar' ? item.ar : item.en;
}

export default function App() {
  // Local-first profiles state
  const [localReady, setLocalReady] = useState(false);
  const [profiles, setProfiles] = useState<PublicLocalProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PublicLocalProfile | null>(null);
  const [unlockedProfileIds, setUnlockedProfileIds] = useState<Set<string>>(() => new Set());
  const [syncState, setSyncState] = useState<SyncStateRecord | null>(null);

  // Active planner data (strictly scoped to activeProfile.id)
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<BootstrapPayload | null>(null);

  // Optional cloud account state (Settings only — never blocks startup)
  const [cloudUser, setCloudUser] = useState<AuthUser | null>(null);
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
  const [authModalOpen, setAuthModalOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname === '/reset-password';
  });
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<NavSection>(() => {
    if (typeof window === 'undefined') return 'today';
    const sec = new URLSearchParams(window.location.search).get('section');
    const valid: NavSection[] = [
      'today',
      'calendar',
      'habits',
      'journal',
      'ibadah',
      'companion',
      'ramadan',
      'goals',
      'wellness',
      'fitness',
      'nutrition',
      'finance',
      'notes',
      'settings',
    ];
    return valid.includes(sec as NavSection) ? (sec as NavSection) : 'today';
  });
  const [companionTab, setCompanionTab] = useState<CompanionTab>(() => {
    if (typeof window === 'undefined') return 'overview';
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'adhkar' || tab === 'habits' || tab === 'settings' ? tab : 'overview';
  });
  const [companionAdhkarCat, setCompanionAdhkarCat] = useState<AdhkarCategory>(() => {
    if (typeof window === 'undefined') return 'morning';
    const cat = new URLSearchParams(window.location.search).get('adhkar');
    return cat === 'morning' || cat === 'evening' || cat === 'after_prayer' || cat === 'sleep' || cat === 'daily_dua'
      ? cat
      : 'morning';
  });
  const companionSettingsRef = useRef<CompanionNotificationSettings | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [guestDark, setGuestDark] = useState(() => isNightHour());
  const [clockTick, setClockTick] = useState(0);

  // Quick action modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [focusModalOpen, setFocusModalOpen] = useState(false);

  // Toasts
  const langModeRef = useRef<LanguageMode>(readSavedLanguageMode());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const arMap: Record<string, string> = {
      'Signed out of cloud account. Your local data is still here.': 'تم تسجيل الخروج من السحابة. بياناتك المحلية ما زالت محفوظة.',
      'Cloud account connected.': 'تم ربط الحساب السحابي.',
      'Backup verified safely. Local data preserved.': 'تم تأكيد النسخة الاحتياطية بأمان وبقيت بياناتك المحلية محفوظة.',
      'Restored into a new local profile.': 'تمت الاستعادة في ملف محلي جديد.',
      'Profile created.': 'تم إنشاء الملف المحلي.',
      'Profile updated.': 'تم تحديث الملف.',
      'Profile PIN enabled.': 'تم تفعيل قفل PIN للملف.',
      'Profile PIN removed.': 'تمت إزالة قفل PIN.',
      'Profile deleted.': 'تم حذف الملف المحلي.',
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
    }, 3400);
  }, []);

  const handleStorageError = useCallback(
    (err: unknown, fallback: string) => {
      const msg = err instanceof Error ? err.message : fallback;
      notify(msg, 'error');
    },
    [notify],
  );

  // Re-evaluate time of day gently every 5 minutes
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadProfileData = useCallback(async (profile: PublicLocalProfile) => {
    setLoadError(null);
    try {
      const [snapshot, sState] = await Promise.all([
        loadLocalBootstrap(profile.id),
        getProfileSyncState(profile.id),
      ]);
      const normalizedLang = normalizeLanguageMode(snapshot.preferences.languageMode);
      langModeRef.current = normalizedLang;
      applyDocumentDirection(normalizedLang);
      setData({
        ...snapshot,
        preferences: {...snapshot.preferences, languageMode: normalizedLang},
      });
      setSyncState(sState);
      getCompanionSettings(profile.id, snapshot.ibadahSettings)
        .then((cSettings) => {
          companionSettingsRef.current = cSettings;
        })
        .catch(() => {
          companionSettingsRef.current = null;
        });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to open your local YOUMI storage.');
    }
  }, []);

  // Initialize Guest-First local profile immediately on startup (never blocks on network/auth)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const {profiles: allProfiles, activeProfile: chosen} = await ensureActiveProfile();
        if (!active) return;
        setProfiles(allProfiles);
        setActiveProfile(chosen);
        if (!chosen.pinEnabled) {
          await loadProfileData(chosen);
        } else {
          setData(null);
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Local storage is unavailable in this browser. Please allow site storage and refresh.',
        );
      } finally {
        if (active) setLocalReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadProfileData]);

  // Quietly inspect optional cloud session in the background (never blocks guest experience)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [config, user] = await Promise.all([getAuthConfig(), getCurrentUser()]);
        if (!active) return;
        setAuthConfig(config);
        setCloudUser(user);
      } catch {
        // Offline or server unreachable — guest mode continues smoothly
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const profileId = activeProfile?.id ?? '';

  const isProfileLocked = Boolean(
    activeProfile && activeProfile.pinEnabled && !unlockedProfileIds.has(activeProfile.id),
  );

  // ===== Profile Management Handlers =====
  const refreshProfilesList = useCallback(async () => {
    const all = await listLocalProfiles();
    setProfiles(all);
    return all;
  }, []);

  const handleSwitchProfile = async (nextId: string) => {
    await setActiveProfileId(nextId);
    const all = await refreshProfilesList();
    const target = all.find((p) => p.id === nextId);
    if (!target) return;
    setActiveProfile(target);
    setSection('today');
    if (target.pinEnabled && !unlockedProfileIds.has(target.id)) {
      setData(null);
    } else {
      await loadProfileData(target);
    }
  };

  const handleUnlockActiveProfile = async (pin: string): Promise<boolean> => {
    if (!activeProfile) return false;
    const ok = await checkLocalProfilePin(activeProfile.id, pin);
    if (!ok) return false;
    setUnlockedProfileIds((prev) => new Set(prev).add(activeProfile.id));
    await loadProfileData(activeProfile);
    return true;
  };

  const handleCreateProfile = async (options: {
    displayName: string;
    avatarColor: string;
    seedStarter: boolean;
    pin?: string;
  }) => {
    const created = await createLocalProfile(options);
    await setActiveProfileId(created.id);
    const all = await refreshProfilesList();
    setProfiles(all);
    setActiveProfile(created);
    if (created.pinEnabled) {
      setUnlockedProfileIds((prev) => new Set(prev).add(created.id));
    }
    await loadProfileData(created);
    notify('Profile created.', 'success');
  };

  const handleRenameProfile = async (id: string, displayName: string, avatarColor: string) => {
    const updated = await renameLocalProfile(id, displayName, avatarColor);
    await refreshProfilesList();
    if (activeProfile?.id === id) {
      setActiveProfile(updated);
      setData((c) => (c ? {...c, user: {...c.user, displayName: updated.displayName}} : c));
    }
    notify('Profile updated.', 'success');
  };

  const handleSetProfilePin = async (id: string, pin: string) => {
    const updated = await setLocalProfilePin(id, pin);
    await refreshProfilesList();
    setUnlockedProfileIds((prev) => new Set(prev).add(id));
    if (activeProfile?.id === id) {
      setActiveProfile(updated);
    }
    notify('Profile PIN enabled.', 'success');
  };

  const handleRemoveProfilePin = async (id: string, currentPin: string) => {
    const updated = await removeLocalProfilePin(id, currentPin);
    await refreshProfilesList();
    if (activeProfile?.id === id) {
      setActiveProfile(updated);
    }
    notify('Profile PIN removed.', 'success');
  };

  const handleDeleteProfile = async (id: string) => {
    const remaining = await deleteLocalProfile(id);
    setProfiles(remaining);
    setUnlockedProfileIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    const nextActive = remaining[0];
    setActiveProfile(nextActive);
    if (nextActive.pinEnabled && !unlockedProfileIds.has(nextActive.id)) {
      setData(null);
    } else {
      await loadProfileData(nextActive);
    }
    notify('Profile deleted.');
  };

  const handleLockCurrentProfileNow = () => {
    if (!activeProfile || !activeProfile.pinEnabled) return;
    setUnlockedProfileIds((prev) => {
      const next = new Set(prev);
      next.delete(activeProfile.id);
      return next;
    });
    setData(null);
  };

  // ===== Optional Cloud Auth & Sync Handlers =====
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      const user = await signInWithGoogleOAuth();
      if (user) {
        setCloudUser(user);
        setAuthModalOpen(false);
        setSection('settings');
        notify('Cloud account connected.', 'success');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google. Please try again.');
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setAuthError(null);
    const user = await loginWithEmail({email, password});
    setCloudUser(user);
    setAuthModalOpen(false);
    setSection('settings');
    notify('Cloud account connected.', 'success');
  };

  const handleEmailRegister = async (displayName: string, email: string, password: string) => {
    setAuthError(null);
    const user = await registerWithEmail({displayName, email, password});
    setCloudUser(user);
    setAuthModalOpen(false);
    setSection('settings');
    notify('Cloud account connected.', 'success');
  };

  const handleClearResetToken = () => {
    setResetToken(null);
    if (window.location.pathname === '/reset-password') {
      window.history.replaceState({}, document.title, '/');
    }
  };

  const handleCloudSignOut = async () => {
    await logoutSession();
    setCloudUser(null);
    notify('Signed out of cloud account. Your local data is still here.');
  };

  const handleSyncNow = async () => {
    if (!activeProfile || !cloudUser) return;
    try {
      await syncLocalProfileToCloud(activeProfile.id, cloudUser.uid, cloudUser.email);
      const [sState, all] = await Promise.all([
        getProfileSyncState(activeProfile.id),
        refreshProfilesList(),
      ]);
      setSyncState(sState);
      const refreshed = all.find((p) => p.id === activeProfile.id);
      if (refreshed) setActiveProfile(refreshed);
      notify('Backup verified safely. Local data preserved.', 'success');
    } catch (err) {
      const sState = await getProfileSyncState(activeProfile.id);
      setSyncState(sState);
      handleStorageError(err, 'Could not complete cloud backup.');
    }
  };

  const handleRestoreFromCloud = async () => {
    if (!cloudUser) return;
    try {
      const restored = await restoreCloudToNewLocalProfile(
        cloudUser.uid,
        cloudUser.email,
        cloudUser.displayName,
      );
      await refreshProfilesList();
      setActiveProfile(restored);
      await loadProfileData(restored);
      notify('Restored into a new local profile.', 'success');
    } catch (err) {
      handleStorageError(err, 'Could not restore cloud backup right now.');
    }
  };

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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => {
      meta.setAttribute('content', isDark ? '#1F1B26' : '#FFF8F0');
    });
  }, [isDark]);

  // ===== Local-First CRUD Handlers (strictly scoped to profileId) =====
  const updatePreferences = async (patch: Partial<Preferences>) => {
    if (!data || !profileId) return;
    const prev = data.preferences;
    const nextPatch: Partial<Preferences> = patch.languageMode
      ? {...patch, languageMode: normalizeLanguageMode(patch.languageMode)}
      : patch;
    if (nextPatch.languageMode) {
      langModeRef.current = nextPatch.languageMode;
      applyDocumentDirection(nextPatch.languageMode);
    }
    setData({...data, preferences: {...prev, ...nextPatch}});
    try {
      const updated = await updateLocalPreferences(profileId, patch);
      setData((curr) => (curr ? {...curr, preferences: updated} : curr));
      if (patch.greetingName || patch.waterGoalMl || patch.glassSizeMl) {
        notify('Preferences saved.', 'success');
      }
    } catch (err) {
      setData((curr) => (curr ? {...curr, preferences: prev} : curr));
      handleStorageError(err, 'Could not save preferences.');
    }
  };

  const toggleQuickTheme = () => {
    if (!data) {
      setGuestDark((v) => !v);
      return;
    }
    void updatePreferences({themeMode: isDark ? 'morning' : 'night'});
  };

  const handleSaveTask = async (payload: Omit<PlannerTask, 'id' | 'completed'>, id?: number) => {
    if (!profileId) return;
    const existing = id ? data?.tasks.find((t) => t.id === id) : undefined;
    const saved = await saveLocalTask(profileId, {...payload, completed: existing?.completed ?? false}, id);
    if (id) {
      setData((c) => (c ? {...c, tasks: c.tasks.map((t) => (t.id === id ? saved : t))} : c));
      notify('Task updated.', 'success');
    } else {
      setData((c) => (c ? {...c, tasks: [...c.tasks, saved]} : c));
      notify('Task added.', 'success');
    }
  };

  const handleToggleTask = async (task: PlannerTask) => {
    if (!profileId) return;
    const next = !task.completed;
    setData((c) => (c ? {...c, tasks: c.tasks.map((t) => (t.id === task.id ? {...t, completed: next} : t))} : c));
    try {
      await patchLocalTask(profileId, task.id, {completed: next});
      if (next) notify('Task completed.', 'success');
    } catch (err) {
      setData((c) => (c ? {...c, tasks: c.tasks.map((t) => (t.id === task.id ? task : t))} : c));
      handleStorageError(err, 'Could not update task.');
    }
  };

  const handleDeleteTask = async (id: number) => {
    if (!profileId) return;
    const prev = data?.tasks ?? [];
    setData((c) => (c ? {...c, tasks: c.tasks.filter((t) => t.id !== id)} : c));
    try {
      await deleteLocalTask(profileId, id);
      notify('Task removed.');
    } catch (err) {
      setData((c) => (c ? {...c, tasks: prev} : c));
      handleStorageError(err, 'Could not delete task.');
    }
  };

  const handleSaveEvent = async (payload: Omit<PlannerEvent, 'id'>, id?: number) => {
    if (!profileId) return;
    const saved = await saveLocalEvent(profileId, payload, id);
    if (id) {
      setData((c) => (c ? {...c, events: c.events.map((e) => (e.id === id ? saved : e))} : c));
      notify('Event updated.', 'success');
    } else {
      setData((c) => (c ? {...c, events: [...c.events, saved]} : c));
      notify('Event scheduled.', 'success');
    }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!profileId) return;
    const prev = data?.events ?? [];
    setData((c) => (c ? {...c, events: c.events.filter((e) => e.id !== id)} : c));
    try {
      await deleteLocalEvent(profileId, id);
      notify('Event deleted.');
    } catch (err) {
      setData((c) => (c ? {...c, events: prev} : c));
      handleStorageError(err, 'Could not delete event.');
    }
  };

  const adjustWater = async (deltaGlasses: number) => {
    if (!data || !profileId) return;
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
      const saved = await putLocalWater(profileId, selectedDate, nextMl, nextGlasses);
      setData((c) => {
        if (!c) return c;
        const others = c.waterLogs.filter((w) => w.date !== selectedDate);
        return {...c, waterLogs: [saved, ...others]};
      });
    } catch (err) {
      handleStorageError(err, 'Could not save hydration update.');
      if (activeProfile) void loadProfileData(activeProfile);
    }
  };

  const handleToggleHabit = async (habitId: number, date: string) => {
    if (!data || !profileId) return;
    const exists = data.habitLogs.some((l) => l.habitId === habitId && l.date === date);
    setData((c) => {
      if (!c) return c;
      if (exists) {
        return {...c, habitLogs: c.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date))};
      }
      return {...c, habitLogs: [{id: -Date.now(), habitId, date}, ...c.habitLogs]};
    });
    try {
      const res = await toggleLocalHabitLog(profileId, habitId, date);
      if (res.completed && res.log) {
        setData((c) =>
          c
            ? {
                ...c,
                habitLogs: [res.log!, ...c.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date))],
              }
            : c,
        );
        // Gentle encouragement when enabled in روح يومي
        const encourageOn = companionSettingsRef.current?.habitEncourageOnComplete ?? true;
        if (encourageOn && date === todayIso) {
          const msg = pickRandomHabitEncouragement('complete');
          notify(langModeRef.current === 'ar' ? msg.ar : msg.en, 'success');
        }
      }
    } catch (err) {
      handleStorageError(err, 'Could not update habit.');
      if (activeProfile) void loadProfileData(activeProfile);
    }
  };

  const handleCreateHabit = async (payload: Omit<Habit, 'id' | 'createdAt'>) => {
    if (!profileId) return;
    const habit = await createLocalHabit(profileId, payload);
    setData((c) => (c ? {...c, habits: [...c.habits, habit]} : c));
    notify('New habit flower planted.', 'success');
  };

  const handleUpdateHabit = async (id: number, payload: Partial<Omit<Habit, 'id' | 'createdAt'>>) => {
    if (!profileId) return;
    const updated = await updateLocalHabit(profileId, id, payload);
    if (updated) {
      setData((c) => (c ? {...c, habits: c.habits.map((h) => (h.id === id ? updated : h))} : c));
      notify('Habit updated.', 'success');
    }
  };

  const handleDeleteHabit = async (id: number) => {
    if (!profileId) return;
    await deleteLocalHabit(profileId, id);
    setData((c) =>
      c ? {...c, habits: c.habits.filter((h) => h.id !== id), habitLogs: c.habitLogs.filter((l) => l.habitId !== id)} : c,
    );
    notify('Habit removed.');
  };

  const handleDeleteJournal = async (id: number) => {
    if (!profileId) return;
    await deleteLocalJournalEntry(profileId, id);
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
    const {notebook, page} = await createLocalNotebook(
      profileId,
      {
        title: payload.title,
        description: payload.description,
        coverStyle: payload.coverStyle,
        coverColor: payload.coverColor,
        ribbonColor: payload.ribbonColor,
      },
      {
        title: tpl.name === 'Blank Notebook' ? 'First page' : tpl.name,
        date: todayIso,
        mood: 'calm',
        paperStyle: tpl.paperStyle,
        paperTint: tpl.paperTint,
        borderStyle: tpl.borderStyle,
        templateId: tpl.id,
        elements: tpl.build(todayIso),
      },
    );
    setData((c) =>
      c
        ? {
            ...c,
            journalNotebooks: [notebook, ...c.journalNotebooks],
            journalPages: [...c.journalPages, page],
          }
        : c,
    );
    notify(`Created "${notebook.title}".`, 'success');
    return notebook;
  };

  const handleUpdateNotebook = async (
    id: number,
    patch: Partial<Pick<JournalNotebook, 'title' | 'description' | 'coverStyle' | 'coverColor' | 'ribbonColor' | 'frontCover' | 'backCover'>>,
  ) => {
    if (!profileId) return;
    const updated = await updateLocalNotebook(profileId, id, patch);
    if (updated) {
      setData((c) =>
        c
          ? {
              ...c,
              journalNotebooks: c.journalNotebooks.map((n) =>
                n.id === id ? {...n, ...updated, pageCount: n.pageCount} : n,
              ),
            }
          : c,
      );
      const isMetadataUpdate =
        patch.title !== undefined ||
        patch.description !== undefined ||
        patch.coverStyle !== undefined ||
        patch.coverColor !== undefined ||
        patch.ribbonColor !== undefined;
      if (isMetadataUpdate) {
        notify('Notebook cover updated.', 'success');
      }
    }
  };

  const handleDeleteNotebook = async (id: number) => {
    if (!profileId) return;
    await deleteLocalNotebook(profileId, id);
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
    if (!profileId || !activeProfile) return;
    await seedStarterNotebooksForProfile(profileId);
    await loadProfileData(activeProfile);
    notify('Four starter journals added to your shelf.', 'success');
  };

  const handleCreatePage = async (
    notebookId: number,
    payload: Omit<JournalPage, 'id' | 'notebookId' | 'pageOrder' | 'createdAt' | 'updatedAt'>,
  ): Promise<JournalPage> => {
    const page = await createLocalJournalPage(profileId, notebookId, payload);
    setData((c) =>
      c
        ? {
            ...c,
            journalPages: [...c.journalPages, page],
            journalNotebooks: c.journalNotebooks.map((n) =>
              n.id === notebookId ? {...n, pageCount: n.pageCount + 1, updatedAt: page.updatedAt} : n,
            ),
          }
        : c,
    );
    return page;
  };

  const handleUpdatePage = async (
    pageId: number,
    patch: Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>,
  ) => {
    if (!profileId) return;
    try {
      const updated = await updateLocalJournalPage(profileId, pageId, patch);
      if (!updated) return;
      setData((c) =>
        c
          ? {
              ...c,
              journalPages: c.journalPages.map((p) => (p.id === pageId ? updated : p)),
              journalNotebooks: c.journalNotebooks.map((n) =>
                n.id === updated.notebookId ? {...n, updatedAt: updated.updatedAt} : n,
              ),
            }
          : c,
      );
    } catch (err) {
      handleStorageError(err, 'Could not save journal page changes.');
      throw err;
    }
  };

  const handleDuplicatePage = async (pageId: number): Promise<JournalPage> => {
    const duplicated = await duplicateLocalJournalPage(profileId, pageId);
    if (activeProfile) await loadProfileData(activeProfile);
    return duplicated;
  };

  const handleReorderPages = async (notebookId: number, orderedPageIds: number[]) => {
    if (!profileId) return;
    await reorderLocalJournalPages(profileId, notebookId, orderedPageIds);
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
    if (!profileId) return;
    const target = data?.journalPages.find((p) => p.id === pageId);
    await deleteLocalJournalPage(profileId, pageId);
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

  const handleCreateGoal = async (payload: Omit<Goal, 'id' | 'milestones'>) => {
    if (!profileId) return;
    const goal = await createLocalGoal(profileId, payload);
    setData((c) => (c ? {...c, goals: [...c.goals, goal]} : c));
    notify('Goal created.', 'success');
  };
  const handleDeleteGoal = async (id: number) => {
    if (!profileId) return;
    await deleteLocalGoal(profileId, id);
    setData((c) => (c ? {...c, goals: c.goals.filter((g) => g.id !== id)} : c));
  };
  const handleAddMilestone = async (goalId: number, title: string) => {
    if (!profileId) return;
    const milestone = await addLocalMilestone(profileId, goalId, title);
    setData((c) =>
      c ? {...c, goals: c.goals.map((g) => (g.id === goalId ? {...g, milestones: [...g.milestones, milestone]} : g))} : c,
    );
  };
  const handleToggleMilestone = async (id: number, completed: boolean) => {
    if (!profileId) return;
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
    await toggleLocalMilestone(profileId, id, completed);
  };
  const handleDeleteMilestone = async (id: number) => {
    if (!profileId) return;
    await deleteLocalMilestone(profileId, id);
    setData((c) =>
      c ? {...c, goals: c.goals.map((g) => ({...g, milestones: g.milestones.filter((m) => m.id !== id)}))} : c,
    );
  };
  const handleCreateVision = async (payload: Omit<VisionItem, 'id'>) => {
    if (!profileId) return;
    const item = await addLocalVisionItem(profileId, payload);
    setData((c) => (c ? {...c, visionItems: [item, ...c.visionItems]} : c));
    notify('Added to your vision board.', 'success');
  };
  const handleDeleteVision = async (id: number) => {
    if (!profileId) return;
    await deleteLocalVisionItem(profileId, id);
    setData((c) => (c ? {...c, visionItems: c.visionItems.filter((v) => v.id !== id)} : c));
  };

  const handleSaveWellness = async (date: string, payload: Omit<WellnessLog, 'id' | 'date'>) => {
    if (!profileId) return;
    const wellnessLog = await saveLocalWellness(profileId, date, payload);
    setData((c) =>
      c ? {...c, wellnessLogs: [wellnessLog, ...c.wellnessLogs.filter((w) => w.date !== date)]} : c,
    );
    notify('Wellness check-in saved.', 'success');
  };
  const handleAddSleep = async (payload: Omit<SleepLog, 'id'>) => {
    if (!profileId) return;
    const sleepLog = await addLocalSleepLog(profileId, payload);
    setData((c) => (c ? {...c, sleepLogs: [sleepLog, ...c.sleepLogs]} : c));
    notify('Sleep logged.', 'success');
  };
  const handleDeleteSleep = async (id: number) => {
    if (!profileId) return;
    await deleteLocalSleepLog(profileId, id);
    setData((c) => (c ? {...c, sleepLogs: c.sleepLogs.filter((s) => s.id !== id)} : c));
  };

  const handleAddWorkout = async (payload: Omit<Workout, 'id'>) => {
    if (!profileId) return;
    const workout = await addLocalWorkout(profileId, payload);
    setData((c) => (c ? {...c, workouts: [workout, ...c.workouts]} : c));
    notify('Movement logged.', 'success');
  };
  const handleToggleWorkout = async (id: number, completed: boolean) => {
    if (!profileId) return;
    const workout = await toggleLocalWorkout(profileId, id, completed);
    if (workout) {
      setData((c) => (c ? {...c, workouts: c.workouts.map((w) => (w.id === id ? workout : w))} : c));
    }
  };
  const handleDeleteWorkout = async (id: number) => {
    if (!profileId) return;
    await deleteLocalWorkout(profileId, id);
    setData((c) => (c ? {...c, workouts: c.workouts.filter((w) => w.id !== id)} : c));
  };

  const handleAddMeal = async (payload: Omit<Meal, 'id'>) => {
    if (!profileId) return;
    const meal = await addLocalMeal(profileId, payload);
    setData((c) => (c ? {...c, meals: [...c.meals, meal]} : c));
    notify('Meal logged.', 'success');
  };
  const handleDeleteMeal = async (id: number) => {
    if (!profileId) return;
    await deleteLocalMeal(profileId, id);
    setData((c) => (c ? {...c, meals: c.meals.filter((m) => m.id !== id)} : c));
  };
  const handleAddGrocery = async (name: string, category: string) => {
    if (!profileId) return;
    const item = await addLocalGrocery(profileId, name, category);
    setData((c) => (c ? {...c, groceryItems: [...c.groceryItems, item]} : c));
  };
  const handleToggleGrocery = async (id: number, checked: boolean) => {
    if (!profileId) return;
    setData((c) => (c ? {...c, groceryItems: c.groceryItems.map((g) => (g.id === id ? {...g, checked} : g))} : c));
    await toggleLocalGrocery(profileId, id, checked);
  };
  const handleDeleteGrocery = async (id: number) => {
    if (!profileId) return;
    await deleteLocalGrocery(profileId, id);
    setData((c) => (c ? {...c, groceryItems: c.groceryItems.filter((g) => g.id !== id)} : c));
  };

  const handleAddTransaction = async (payload: Omit<Transaction, 'id'>) => {
    if (!profileId) return;
    const transaction = await addLocalTransaction(profileId, payload);
    setData((c) => (c ? {...c, transactions: [transaction, ...c.transactions]} : c));
    notify('Transaction saved.', 'success');
  };
  const handleDeleteTransaction = async (id: number) => {
    if (!profileId) return;
    await deleteLocalTransaction(profileId, id);
    setData((c) => (c ? {...c, transactions: c.transactions.filter((t) => t.id !== id)} : c));
  };
  const handleUpdateBudget = async (category: string, limitCents: number) => {
    if (!profileId) return;
    const budget = await saveLocalBudget(profileId, category, limitCents);
    setData((c) =>
      c ? {...c, budgets: [...c.budgets.filter((b) => b.category !== category), budget]} : c,
    );
    notify(`${category} budget updated.`, 'success');
  };

  const handleCreateNote = async (payload: Omit<PersonalNote, 'id' | 'updatedAt'>) => {
    if (!profileId) return;
    const note = await createLocalNote(profileId, payload);
    setData((c) => (c ? {...c, notes: [note, ...c.notes]} : c));
    notify('Page saved.', 'success');
  };
  const handleUpdateNote = async (id: number, patch: Partial<Omit<PersonalNote, 'id' | 'updatedAt'>>) => {
    if (!profileId) return;
    const note = await updateLocalNote(profileId, id, patch);
    if (note) {
      setData((c) => (c ? {...c, notes: c.notes.map((n) => (n.id === id ? note : n))} : c));
    }
  };
  const handleDeleteNote = async (id: number) => {
    if (!profileId) return;
    await deleteLocalNote(profileId, id);
    setData((c) => (c ? {...c, notes: c.notes.filter((n) => n.id !== id)} : c));
  };

  const handleCompleteFocus = async (minutes: number, label: string) => {
    if (!profileId) return;
    const session = await addLocalFocusSession(profileId, selectedDate, minutes, label);
    setData((c) => (c ? {...c, focusSessions: [session, ...c.focusSessions]} : c));
    notify(`Logged ${minutes} min focus session.`, 'success');
  };

  // My Ibadah handlers (100% local IndexedDB persistence)
  const handleUpdateIbadahSettings = async (patch: Partial<IbadahSettings>) => {
    if (!profileId) return;
    const settings = await updateLocalIbadahSettings(profileId, patch);
    setData((c) => (c ? {...c, ibadahSettings: settings} : c));
  };

  const handleTogglePrayer = async (date: string, prayerKey: PrayerKey, completed: boolean, onTime = true) => {
    if (!profileId) return;
    setData((c) => {
      if (!c) return c;
      const others = c.prayerLogs.filter((l) => !(l.date === date && l.prayerKey === prayerKey));
      return {...c, prayerLogs: [{id: -Date.now(), date, prayerKey, completed, onTime}, ...others]};
    });
    try {
      const prayerLog = await upsertLocalPrayerLog(profileId, date, prayerKey, completed, onTime);
      setData((c) => {
        if (!c) return c;
        const others = c.prayerLogs.filter((l) => !(l.date === date && l.prayerKey === prayerKey));
        return {...c, prayerLogs: [prayerLog, ...others]};
      });
    } catch (err) {
      handleStorageError(err, 'Could not save prayer status.');
      if (activeProfile) void loadProfileData(activeProfile);
    }
  };

  const handleAddQuranReading = async (payload: Omit<QuranReading, 'id' | 'createdAt'>) => {
    if (!profileId) return;
    const reading = await addLocalQuranReading(profileId, payload);
    setData((c) => (c ? {...c, quranReadings: [reading, ...c.quranReadings]} : c));
  };

  const handleDeleteQuranReading = async (id: number) => {
    if (!profileId) return;
    await deleteLocalQuranReading(profileId, id);
    setData((c) => (c ? {...c, quranReadings: c.quranReadings.filter((r) => r.id !== id)} : c));
  };

  const handleAddBookmark = async (payload: Omit<QuranBookmark, 'id' | 'createdAt'>) => {
    if (!profileId) return;
    const bookmark = await addLocalQuranBookmark(profileId, payload);
    setData((c) => (c ? {...c, quranBookmarks: [bookmark, ...c.quranBookmarks]} : c));
  };

  const handleDeleteBookmark = async (id: number) => {
    if (!profileId) return;
    await deleteLocalQuranBookmark(profileId, id);
    setData((c) => (c ? {...c, quranBookmarks: c.quranBookmarks.filter((b) => b.id !== id)} : c));
  };

  const handleUpdateAdhkar = async (
    date: string,
    dhikrId: string,
    category: AdhkarCategory,
    count: number,
    completed: boolean,
  ) => {
    if (!profileId) return;
    setData((c) => {
      if (!c) return c;
      const others = c.adhkarLogs.filter((a) => !(a.date === date && a.dhikrId === dhikrId));
      return {...c, adhkarLogs: [{id: -Date.now(), date, dhikrId, category, count, completed}, ...others]};
    });
    const adhkarLog = await upsertLocalAdhkarLog(profileId, {date, dhikrId, category, count, completed});
    setData((c) => {
      if (!c) return c;
      const others = c.adhkarLogs.filter((a) => !(a.date === date && a.dhikrId === dhikrId));
      return {...c, adhkarLogs: [adhkarLog, ...others]};
    });
  };

  const handleToggleAdhkarFavorite = async (dhikrId: string) => {
    if (!profileId) return;
    const res = await toggleLocalAdhkarFavorite(profileId, dhikrId);
    setData((c) => {
      if (!c) return c;
      const next = res.favorited
        ? Array.from(new Set([...c.adhkarFavorites, dhikrId]))
        : c.adhkarFavorites.filter((id) => id !== dhikrId);
      return {...c, adhkarFavorites: next};
    });
  };

  const handleAddPersonalDua = async (payload: Omit<PersonalDua, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!profileId) return;
    const dua = await addLocalPersonalDua(profileId, payload);
    setData((c) => (c ? {...c, personalDuas: [dua, ...c.personalDuas]} : c));
  };

  const handleTogglePersonalDuaFavorite = async (dua: PersonalDua) => {
    if (!profileId) return;
    const updated = await toggleLocalPersonalDuaFavorite(profileId, dua.id, !dua.isFavorite);
    if (updated) {
      setData((c) => (c ? {...c, personalDuas: c.personalDuas.map((d) => (d.id === dua.id ? updated : d))} : c));
    }
  };

  const handleDeletePersonalDua = async (id: number) => {
    if (!profileId) return;
    await deleteLocalPersonalDua(profileId, id);
    setData((c) => (c ? {...c, personalDuas: c.personalDuas.filter((d) => d.id !== id)} : c));
  };

  const handleSaveIbadahReflection = async (date: string, content: string) => {
    if (!profileId) return;
    const reflection = await saveLocalIbadahReflection(profileId, date, content);
    setData((c) => {
      if (!c) return c;
      const others = c.ibadahReflections.filter((r) => r.date !== date);
      return {...c, ibadahReflections: [reflection, ...others]};
    });
  };

  const handleClearData = async () => {
    if (!profileId || !activeProfile) return;
    await clearProfileData(profileId);
    await loadProfileData(activeProfile);
    notify('All planner entries cleared. Welcome to a fresh start.', 'success');
  };

  const handleRestoreSample = async () => {
    if (!profileId || !activeProfile) return;
    await clearProfileData(profileId);
    await seedProfileStarterData(profileId);
    await loadProfileData(activeProfile);
    notify('Gentle starter examples restored.', 'success');
  };

  const navigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const activeLang: LanguageMode = normalizeLanguageMode(
    data?.preferences.languageMode ?? readSavedLanguageMode(),
  );
  langModeRef.current = activeLang;

  // Startup loading (brief IndexedDB open, zero network wait)
  if (!localReady) {
    return (
      <div
        dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
        lang={activeLang === 'ar' ? 'ar' : 'en'}
        className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)]"
      >
        <div className="flex flex-col items-center gap-3">
          <YoumiLogo size={46} />
          <p className="text-sm font-medium text-[var(--text-muted)]">
            {activeLang === 'ar' ? 'جارٍ فتح يومي...' : 'Opening YOUMI...'}
          </p>
        </div>
      </div>
    );
  }

  // Optional Cloud Sign-In Overlay (opened strictly from Settings or /reset-password)
  if (authModalOpen) {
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
          onClose={() => {
            setAuthModalOpen(false);
            setAuthError(null);
            if (resetToken) handleClearResetToken();
          }}
        />
      </LanguageProvider>
    );
  }

  // Local profile PIN Lock Screen (only when that profile explicitly enables PIN protection)
  if (activeProfile && isProfileLocked) {
    return (
      <LanguageProvider mode={activeLang} onChangeMode={() => {}}>
        <ProfileLockScreen
          profile={activeProfile}
          otherProfiles={profiles.filter((p) => p.id !== activeProfile.id)}
          onUnlock={handleUnlockActiveProfile}
          onSwitchProfile={handleSwitchProfile}
        />
      </LanguageProvider>
    );
  }

  if (loadError && !data) {
    return (
      <div
        dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
        lang={activeLang === 'ar' ? 'ar' : 'en'}
        className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] px-4"
      >
        <div className="youmi-surface max-w-md rounded-3xl p-8 text-center">
          <YoumiLogo size={44} />
          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {activeLang === 'ar' ? 'تعذر فتح التخزين المحلي' : "Couldn't open local storage"}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{loadError}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => activeProfile && void loadProfileData(activeProfile)}
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {activeLang === 'ar' ? 'إعادة المحاولة' : 'Try again'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data || !activeProfile) return null;

  const selectedWaterLog = data.waterLogs.find((w) => w.date === selectedDate);
  const todayFocusMinutes = data.focusSessions
    .filter((f) => f.date === selectedDate)
    .reduce((acc, f) => acc + f.minutes, 0);

  const langMode: LanguageMode = normalizeLanguageMode(data.preferences.languageMode);

  return (
    <LanguageProvider
      mode={langMode}
      onChangeMode={(next) => void updatePreferences({languageMode: next})}
    >
      <div
        dir={langMode === 'ar' ? 'rtl' : 'ltr'}
        lang={langMode === 'ar' ? 'ar' : 'en'}
        className="flex min-h-[100dvh] overflow-x-clip bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      >
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-[100dvh] w-[264px] shrink-0 flex-col border-e border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-4 py-5 backdrop-blur-md lg:flex">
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
                {langMode === 'ar' ? 'الروحانية' : 'Faith'}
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
                {langMode === 'ar' ? 'الحياة' : 'Life'}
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
              {activeProfile.pinEnabled && (
                <button
                  type="button"
                  onClick={handleLockCurrentProfileNow}
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)] hover:text-[var(--accent-lavender)]"
                  title={langMode === 'ar' ? 'قفل الملف الآن' : 'Lock profile'}
                  aria-label={langMode === 'ar' ? 'قفل الملف' : 'Lock profile'}
                >
                  <Lock className="h-4 w-4" />
                </button>
              )}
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
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                style={{backgroundColor: activeProfile.avatarColor}}
              >
                {(activeProfile.displayName[0] ?? 'Y').toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {activeProfile.displayName}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {cloudUser
                    ? langMode === 'ar' ? 'نسخة سحابية متاحة' : 'Cloud backup linked'
                    : langMode === 'ar' ? 'محفوظ على جهازك' : 'Saved on this device'}
                </p>
              </div>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="pt-safe px-safe sticky top-0 z-30 flex min-h-[54px] items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/88 px-4 backdrop-blur-md lg:hidden">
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
              {activeProfile.pinEnabled && (
                <button
                  type="button"
                  onClick={handleLockCurrentProfileNow}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
                  aria-label={langMode === 'ar' ? 'قفل الملف' : 'Lock profile'}
                >
                  <Lock className="h-4 w-4" />
                </button>
              )}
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

          <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8 lg:pt-7 lg:pb-10">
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
                onOpenCompanion={() => {
                  setCompanionTab('settings');
                  navigate('companion');
                }}
                onNotify={notify}
              />
            )}

            {section === 'companion' && (
              <SpiritualCompanionView
                profileId={profileId ?? activeProfile.id}
                todayIso={todayIso}
                initialTab={companionTab}
                initialAdhkarCat={companionAdhkarCat}
                ibadahSettings={data.ibadahSettings}
                prayerLogs={data.prayerLogs}
                adhkarLogs={data.adhkarLogs}
                adhkarFavorites={data.adhkarFavorites}
                habits={data.habits}
                habitLogs={data.habitLogs}
                onUpdateIbadahSettings={handleUpdateIbadahSettings}
                onTogglePrayer={handleTogglePrayer}
                onUpdateAdhkar={handleUpdateAdhkar}
                onToggleAdhkarFavorite={handleToggleAdhkarFavorite}
                onToggleHabit={handleToggleHabit}
                onUpdateHabit={handleUpdateHabit}
                onOpenIbadah={() => navigate('ibadah')}
                onCompanionSettingsChanged={(next) => {
                  companionSettingsRef.current = next;
                }}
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
                profiles={profiles}
                activeProfile={activeProfile}
                cloudUser={cloudUser}
                syncState={syncState}
                preferences={data.preferences}
                onUpdatePreferences={updatePreferences}
                onSwitchProfile={handleSwitchProfile}
                onCreateProfile={handleCreateProfile}
                onRenameProfile={handleRenameProfile}
                onSetProfilePin={handleSetProfilePin}
                onRemoveProfilePin={handleRemoveProfilePin}
                onDeleteProfile={handleDeleteProfile}
                onOpenAuthModal={() => setAuthModalOpen(true)}
                onSyncNow={handleSyncNow}
                onRestoreFromCloud={handleRestoreFromCloud}
                onCloudSignOut={handleCloudSignOut}
                onClearAllData={handleClearData}
                onRestoreSampleData={handleRestoreSample}
                onOpenCompanion={() => {
                  setCompanionTab('settings');
                  navigate('companion');
                }}
              />
            )}
          </main>

          <nav
            className="pb-safe px-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md lg:hidden"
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
                  className={`flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] leading-snug font-medium transition-colors ${
                    active ? 'text-[var(--accent-lavender)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="max-w-full truncate px-0.5">{langMode === 'ar' ? item.ar : item.en}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-[#1D1626]/48 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="pt-safe pb-safe animate-fade-rise flex h-full w-72 max-w-[85vw] flex-col bg-[var(--bg-surface)] p-5 shadow-2xl"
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
                    {langMode === 'ar' ? 'الروحانية' : 'Faith'}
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
                    {langMode === 'ar' ? 'الحياة' : 'Life'}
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
                        <Icon className="h-4.5 w-4.5 shrink-0" /> {navText(item, langMode)}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <button
                    type="button"
                    onClick={() => navigate('settings')}
                    className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)]"
                  >
                    <Settings className="h-4.5 w-4.5 shrink-0" /> {langMode === 'ar' ? 'الإعدادات' : 'Settings'}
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
        <PWAUpdateBanner />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    </LanguageProvider>
  );
}
