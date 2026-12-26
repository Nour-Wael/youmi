import type {
  AdhkarCategory,
  AdhkarLog,
  BootstrapPayload,
  Budget,
  CachedPrayerTimesRecord,
  CompanionNotificationSettings,
  FocusSession,
  Goal,
  GoalMilestone,
  GroceryItem,
  Habit,
  HabitLog,
  IbadahReflection,
  IbadahSettings,
  JournalEntry,
  JournalNotebook,
  JournalPage,
  Meal,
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
  Transaction,
  VisionItem,
  WaterLog,
  WellnessLog,
  Workout,
} from '../types/planner.ts';
import {
  clearProfileCollectionData,
  deleteScopedItem,
  getAllRaw,
  getRaw,
  getScopedItem,
  listByProfile,
  LocalStorageError,
  nextScopedId,
  patchScopedItem,
  putBatchScopedInTx,
  putRaw,
  putScopedItem,
  wipeAllProfileRecords,
  type CollectionStoreName,
  type LocalProfileRecord,
  type SyncStateRecord,
} from './localDb.ts';
import {
  generateProfileId,
  hashProfilePin,
  PROFILE_AVATAR_COLORS,
  verifyProfilePin,
} from './profileCrypto.ts';
import {buildStarterData, buildStarterNotebooks} from './starterSeed.ts';
import {createDefaultCompanionSettings, detectBrowserTimezone} from './spiritualCompanion.ts';

const ACTIVE_PROFILE_META_KEY = 'activeProfileId';

export interface PublicLocalProfile {
  id: string;
  displayName: string;
  avatarColor: string;
  createdAt: string;
  updatedAt: string;
  lastActiveAt: string;
  pinEnabled: boolean;
  cloudAccountUid?: string;
  cloudAccountEmail?: string;
  cloudMigratedAt?: string;
}

function toPublicProfile(record: LocalProfileRecord): PublicLocalProfile {
  return {
    id: record.id,
    displayName: record.displayName,
    avatarColor: record.avatarColor,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    lastActiveAt: record.lastActiveAt,
    pinEnabled: record.pinEnabled,
    cloudAccountUid: record.cloudAccountUid,
    cloudAccountEmail: record.cloudAccountEmail,
    cloudMigratedAt: record.cloudMigratedAt,
  };
}

function defaultPreferences(greetingName: string): Preferences {
  return {
    id: 1,
    userId: 1,
    greetingName: greetingName || 'Friend',
    themeMode: 'auto',
    timeOverride: 'auto',
    waterGoalMl: 2000,
    glassSizeMl: 250,
    atmosphereLabel: 'Gentle breeze · Soft light',
    languageMode: 'en',
    hasSeeded: true,
  };
}

function defaultIbadahSettings(): IbadahSettings {
  return {
    id: 1,
    userId: 1,
    city: '',
    country: '',
    latitude: '',
    longitude: '',
    calculationMethod: 5,
    dailyQuranGoalPages: 4,
    dailyQuranGoalMinutes: 15,
    reminderEnabled: false,
    reminderMinutesBefore: 10,
  };
}

// ===== Profile Management =====

export async function listLocalProfiles(): Promise<PublicLocalProfile[]> {
  const all = await getAllRaw<LocalProfileRecord>('profiles');
  return all
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(toPublicProfile);
}

export async function getLocalProfileRaw(profileId: string): Promise<LocalProfileRecord | null> {
  return (await getRaw<LocalProfileRecord>('profiles', profileId)) ?? null;
}

export async function getActiveProfileId(): Promise<string | null> {
  const meta = await getRaw<{key: string; value: string}>('meta', ACTIVE_PROFILE_META_KEY);
  return meta?.value ?? null;
}

export async function setActiveProfileId(profileId: string): Promise<void> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) {
    throw new LocalStorageError('Selected profile was not found.', 'OWNERSHIP_VIOLATION');
  }
  await putRaw('meta', {key: ACTIVE_PROFILE_META_KEY, value: profileId});
  await putRaw<LocalProfileRecord>('profiles', {
    ...profile,
    lastActiveAt: new Date().toISOString(),
  });
}

export async function createLocalProfile(options: {
  displayName: string;
  avatarColor?: string;
  seedStarter?: boolean;
  pin?: string;
}): Promise<PublicLocalProfile> {
  const id = generateProfileId();
  const now = new Date().toISOString();
  const existingCount = (await getAllRaw<LocalProfileRecord>('profiles')).length;
  const displayName = options.displayName.trim().slice(0, 50) || 'My Space';
  const avatarColor =
    options.avatarColor || PROFILE_AVATAR_COLORS[existingCount % PROFILE_AVATAR_COLORS.length];

  let pinEnabled = false;
  let pinSalt = '';
  let pinHash = '';
  let pinIterations = 0;

  if (options.pin && options.pin.trim().length > 0) {
    const hashed = await hashProfilePin(options.pin);
    pinEnabled = true;
    pinSalt = hashed.pinSalt;
    pinHash = hashed.pinHash;
    pinIterations = hashed.pinIterations;
  }

  const record: LocalProfileRecord = {
    id,
    displayName,
    avatarColor,
    createdAt: now,
    updatedAt: now,
    lastActiveAt: now,
    pinEnabled,
    pinSalt,
    pinHash,
    pinIterations,
  };

  await putRaw('profiles', record);
  await putRaw('preferences', {
    profileId: id,
    ...defaultPreferences(displayName === 'My Space' ? 'Friend' : displayName),
  });
  await putRaw('ibadah_settings', {
    profileId: id,
    ...defaultIbadahSettings(),
  });

  if (options.seedStarter !== false) {
    await seedProfileStarterData(id);
  }

  return toPublicProfile(record);
}

export async function renameLocalProfile(
  profileId: string,
  displayName: string,
  avatarColor?: string,
): Promise<PublicLocalProfile> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) {
    throw new LocalStorageError('Profile not found.', 'OWNERSHIP_VIOLATION');
  }
  const cleanName = displayName.trim().slice(0, 50) || 'My Space';
  const updated: LocalProfileRecord = {
    ...profile,
    displayName: cleanName,
    avatarColor: avatarColor || profile.avatarColor,
    updatedAt: new Date().toISOString(),
  };
  await putRaw('profiles', updated);
  return toPublicProfile(updated);
}

export async function setLocalProfilePin(
  profileId: string,
  newPin: string,
): Promise<PublicLocalProfile> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) {
    throw new LocalStorageError('Profile not found.', 'OWNERSHIP_VIOLATION');
  }
  const hashed = await hashProfilePin(newPin);
  const updated: LocalProfileRecord = {
    ...profile,
    pinEnabled: true,
    pinSalt: hashed.pinSalt,
    pinHash: hashed.pinHash,
    pinIterations: hashed.pinIterations,
    updatedAt: new Date().toISOString(),
  };
  await putRaw('profiles', updated);
  return toPublicProfile(updated);
}

export async function removeLocalProfilePin(
  profileId: string,
  currentPin: string,
): Promise<PublicLocalProfile> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) {
    throw new LocalStorageError('Profile not found.', 'OWNERSHIP_VIOLATION');
  }
  if (profile.pinEnabled) {
    const ok = await verifyProfilePin(
      currentPin,
      profile.pinSalt,
      profile.pinHash,
      profile.pinIterations,
    );
    if (!ok) {
      throw new Error('Incorrect PIN. Please try again.');
    }
  }
  const updated: LocalProfileRecord = {
    ...profile,
    pinEnabled: false,
    pinSalt: '',
    pinHash: '',
    pinIterations: 0,
    updatedAt: new Date().toISOString(),
  };
  await putRaw('profiles', updated);
  return toPublicProfile(updated);
}

export async function checkLocalProfilePin(profileId: string, pin: string): Promise<boolean> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) return false;
  if (!profile.pinEnabled) return true;
  return verifyProfilePin(pin, profile.pinSalt, profile.pinHash, profile.pinIterations);
}

export async function deleteLocalProfile(profileId: string): Promise<PublicLocalProfile[]> {
  await wipeAllProfileRecords(profileId);
  const remaining = await listLocalProfiles();
  const activeId = await getActiveProfileId();
  if (remaining.length === 0) {
    const fresh = await createLocalProfile({displayName: 'My Space', seedStarter: true});
    await setActiveProfileId(fresh.id);
    return [fresh];
  }
  if (activeId === profileId) {
    await setActiveProfileId(remaining[0].id);
  }
  return remaining;
}

export async function markProfileCloudLink(
  profileId: string,
  cloudUid: string,
  cloudEmail: string,
  migratedAt?: string,
): Promise<void> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) return;
  await putRaw<LocalProfileRecord>('profiles', {
    ...profile,
    cloudAccountUid: cloudUid,
    cloudAccountEmail: cloudEmail,
    cloudMigratedAt: migratedAt ?? profile.cloudMigratedAt,
    updatedAt: new Date().toISOString(),
  });
}

export async function getProfileSyncState(profileId: string): Promise<SyncStateRecord | null> {
  return (await getRaw<SyncStateRecord>('sync_state', profileId)) ?? null;
}

export async function saveProfileSyncState(state: SyncStateRecord): Promise<void> {
  await putRaw<SyncStateRecord>('sync_state', state);
}

export async function ensureActiveProfile(): Promise<{
  profiles: PublicLocalProfile[];
  activeProfile: PublicLocalProfile;
}> {
  let profiles = await listLocalProfiles();
  if (profiles.length === 0) {
    const first = await createLocalProfile({displayName: 'My Space', seedStarter: true});
    await setActiveProfileId(first.id);
    profiles = [first];
    return {profiles, activeProfile: first};
  }
  const activeId = await getActiveProfileId();
  const found = profiles.find((p) => p.id === activeId) ?? profiles[0];
  await setActiveProfileId(found.id);
  return {profiles, activeProfile: found};
}

// ===== Seeding & Clearing =====

export async function seedProfileStarterData(profileId: string): Promise<void> {
  const seq: Record<string, number> = {};
  const existingCounters: Array<CollectionStoreName> = [
    'tasks', 'events', 'water_logs', 'habits', 'habit_logs',
    'journal_entries', 'journal_notebooks', 'journal_pages',
    'goals', 'milestones', 'vision_items', 'wellness_logs',
    'sleep_logs', 'workouts', 'meals', 'grocery_items',
    'transactions', 'budgets', 'notes', 'focus_sessions',
  ];
  for (const store of existingCounters) {
    const c = await getRaw<{key: string; value: number}>('counters', `${profileId}:${store}`);
    seq[store] = c?.value ?? 0;
  }
  const nextId = (store: string) => {
    seq[store] = (seq[store] ?? 0) + 1;
    return seq[store];
  };
  const bundle = buildStarterData(nextId);
  await putBatchScopedInTx(profileId, {
    tasks: bundle.tasks,
    events: bundle.events,
    water_logs: bundle.waterLogs,
    habits: bundle.habits,
    habit_logs: bundle.habitLogs,
    journal_entries: bundle.journalEntries,
    journal_notebooks: bundle.journalNotebooks,
    journal_pages: bundle.journalPages,
    goals: bundle.goals,
    milestones: bundle.milestones,
    vision_items: bundle.visionItems,
    wellness_logs: bundle.wellnessLogs,
    sleep_logs: bundle.sleepLogs,
    workouts: bundle.workouts,
    meals: bundle.meals,
    grocery_items: bundle.groceryItems,
    transactions: bundle.transactions,
    budgets: bundle.budgets,
    notes: bundle.notes,
    focus_sessions: bundle.focusSessions,
  });
}

export async function seedStarterNotebooksForProfile(profileId: string): Promise<void> {
  const nbCounter = await getRaw<{key: string; value: number}>('counters', `${profileId}:journal_notebooks`);
  const pgCounter = await getRaw<{key: string; value: number}>('counters', `${profileId}:journal_pages`);
  const seq: Record<string, number> = {
    journal_notebooks: nbCounter?.value ?? 0,
    journal_pages: pgCounter?.value ?? 0,
  };
  const nextId = (store: string) => {
    seq[store] = (seq[store] ?? 0) + 1;
    return seq[store];
  };
  const {notebooks, pages} = buildStarterNotebooks(nextId);
  await putBatchScopedInTx(profileId, {
    journal_notebooks: notebooks,
    journal_pages: pages,
  });
}

export async function clearProfileData(profileId: string): Promise<void> {
  await clearProfileCollectionData(profileId);
}

// ===== Bootstrap Loader =====

export async function loadLocalBootstrap(profileId: string): Promise<BootstrapPayload> {
  const profile = await getRaw<LocalProfileRecord>('profiles', profileId);
  if (!profile) {
    throw new LocalStorageError('Local profile not found.', 'OWNERSHIP_VIOLATION');
  }

  const storedPrefs = await getRaw<Preferences & {profileId: string}>('preferences', profileId);
  const prefs: Preferences = storedPrefs
    ? {
        id: storedPrefs.id ?? 1,
        userId: storedPrefs.userId ?? 1,
        greetingName: storedPrefs.greetingName,
        themeMode: storedPrefs.themeMode,
        timeOverride: storedPrefs.timeOverride,
        waterGoalMl: storedPrefs.waterGoalMl,
        glassSizeMl: storedPrefs.glassSizeMl,
        atmosphereLabel: storedPrefs.atmosphereLabel,
        languageMode: storedPrefs.languageMode === 'ar' ? 'ar' : 'en',
        hasSeeded: true,
      }
    : defaultPreferences(profile.displayName === 'My Space' ? 'Friend' : profile.displayName);

  const storedIbadah = await getRaw<IbadahSettings & {profileId: string}>('ibadah_settings', profileId);
  const ibadahSettings: IbadahSettings = storedIbadah
    ? {
        id: storedIbadah.id ?? 1,
        userId: storedIbadah.userId ?? 1,
        city: storedIbadah.city,
        country: storedIbadah.country,
        latitude: storedIbadah.latitude,
        longitude: storedIbadah.longitude,
        calculationMethod: storedIbadah.calculationMethod,
        dailyQuranGoalPages: storedIbadah.dailyQuranGoalPages,
        dailyQuranGoalMinutes: storedIbadah.dailyQuranGoalMinutes,
        reminderEnabled: storedIbadah.reminderEnabled,
        reminderMinutesBefore: storedIbadah.reminderMinutesBefore,
      }
    : defaultIbadahSettings();

  const [
    tasks,
    events,
    waterLogs,
    habits,
    habitLogs,
    journalEntries,
    journalNotebooksRaw,
    journalPages,
    goalsRaw,
    milestones,
    visionItems,
    wellnessLogs,
    sleepLogs,
    workouts,
    meals,
    groceryItems,
    transactions,
    budgets,
    notes,
    focusSessions,
    prayerLogs,
    quranReadings,
    quranBookmarks,
    adhkarLogs,
    adhkarFavorites,
    personalDuas,
    ibadahReflections,
  ] = await Promise.all([
    listByProfile<PlannerTask>('tasks', profileId),
    listByProfile<PlannerEvent>('events', profileId),
    listByProfile<WaterLog>('water_logs', profileId),
    listByProfile<Habit>('habits', profileId),
    listByProfile<HabitLog>('habit_logs', profileId),
    listByProfile<JournalEntry>('journal_entries', profileId),
    listByProfile<JournalNotebook>('journal_notebooks', profileId),
    listByProfile<JournalPage>('journal_pages', profileId),
    listByProfile<Omit<Goal, 'milestones'>>('goals', profileId),
    listByProfile<GoalMilestone>('milestones', profileId),
    listByProfile<VisionItem>('vision_items', profileId),
    listByProfile<WellnessLog>('wellness_logs', profileId),
    listByProfile<SleepLog>('sleep_logs', profileId),
    listByProfile<Workout>('workouts', profileId),
    listByProfile<Meal>('meals', profileId),
    listByProfile<GroceryItem>('grocery_items', profileId),
    listByProfile<Transaction>('transactions', profileId),
    listByProfile<Budget>('budgets', profileId),
    listByProfile<PersonalNote>('notes', profileId),
    listByProfile<FocusSession>('focus_sessions', profileId),
    listByProfile<PrayerLog>('prayer_logs', profileId),
    listByProfile<QuranReading>('quran_readings', profileId),
    listByProfile<QuranBookmark>('quran_bookmarks', profileId),
    listByProfile<AdhkarLog>('adhkar_logs', profileId),
    listByProfile<{id: number; dhikrId: string}>('adhkar_favorites', profileId),
    listByProfile<PersonalDua>('personal_duas', profileId),
    listByProfile<IbadahReflection>('ibadah_reflections', profileId),
  ]);

  const pageCounts = new Map<number, number>();
  for (const pg of journalPages) {
    pageCounts.set(pg.notebookId, (pageCounts.get(pg.notebookId) ?? 0) + 1);
  }
  const journalNotebooks: JournalNotebook[] = journalNotebooksRaw
    .map((n) => ({
      ...n,
      pageCount: pageCounts.get(n.id) ?? 0,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id - b.id);

  const msByGoal = new Map<number, GoalMilestone[]>();
  for (const ms of milestones.sort((a, b) => a.id - b.id)) {
    const arr = msByGoal.get(ms.goalId) ?? [];
    arr.push(ms);
    msByGoal.set(ms.goalId, arr);
  }
  const goals: Goal[] = goalsRaw
    .sort((a, b) => a.id - b.id)
    .map((g) => ({
      ...g,
      milestones: msByGoal.get(g.id) ?? [],
    }));

  return {
    user: {
      id: 1,
      uid: profile.id,
      email: profile.cloudAccountEmail || '',
      displayName: profile.displayName,
      photoUrl: '',
    },
    preferences: prefs,
    tasks: tasks.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id - b.id),
    events: events.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.id - b.id),
    waterLogs: waterLogs.sort((a, b) => b.date.localeCompare(a.date)),
    habits: habits.sort((a, b) => a.id - b.id),
    habitLogs: habitLogs.sort((a, b) => b.date.localeCompare(a.date)),
    journalEntries: journalEntries.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    journalNotebooks,
    journalPages: journalPages.sort((a, b) => a.notebookId - b.notebookId || a.pageOrder - b.pageOrder || a.id - b.id),
    goals,
    visionItems: visionItems.sort((a, b) => b.id - a.id),
    wellnessLogs: wellnessLogs.sort((a, b) => b.date.localeCompare(a.date)),
    sleepLogs: sleepLogs.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    workouts: workouts.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    meals: meals.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    groceryItems: groceryItems.sort((a, b) => a.id - b.id),
    transactions: transactions.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    budgets: budgets.sort((a, b) => a.category.localeCompare(b.category)),
    notes: notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id),
    focusSessions: focusSessions.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    ibadahSettings,
    prayerLogs: prayerLogs.sort((a, b) => b.date.localeCompare(a.date)),
    quranReadings: quranReadings.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
    quranBookmarks: quranBookmarks.sort((a, b) => b.id - a.id),
    adhkarLogs: adhkarLogs.sort((a, b) => b.date.localeCompare(a.date)),
    adhkarFavorites: adhkarFavorites.map((f) => f.dhikrId),
    personalDuas: personalDuas.sort((a, b) => b.id - a.id),
    ibadahReflections: ibadahReflections.sort((a, b) => b.date.localeCompare(a.date)),
  };
}

// ===== Profile-Scoped CRUD Operations =====

export async function updateLocalPreferences(
  profileId: string,
  patch: Partial<Preferences>,
): Promise<Preferences> {
  const current = await getRaw<Preferences & {profileId: string}>('preferences', profileId);
  const next: Preferences & {profileId: string} = {
    ...(current ?? defaultPreferences('Friend')),
    ...patch,
    languageMode: (patch.languageMode ?? current?.languageMode) === 'ar' ? 'ar' : 'en',
    profileId,
    hasSeeded: true,
  };
  await putRaw('preferences', next);
  const {profileId: _pid, ...clean} = next;
  return clean;
}

export async function saveLocalTask(
  profileId: string,
  payload: Omit<PlannerTask, 'id'>,
  id?: number,
): Promise<PlannerTask> {
  if (id) {
    const updated = await patchScopedItem<PlannerTask>('tasks', profileId, id, payload);
    if (updated) return updated;
  }
  const newId = await nextScopedId('tasks', profileId);
  return putScopedItem<PlannerTask>('tasks', profileId, {...payload, id: newId});
}

export async function patchLocalTask(
  profileId: string,
  id: number,
  patch: Partial<PlannerTask>,
): Promise<PlannerTask | null> {
  return patchScopedItem<PlannerTask>('tasks', profileId, id, patch);
}

export async function deleteLocalTask(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('tasks', profileId, id);
}

export async function saveLocalEvent(
  profileId: string,
  payload: Omit<PlannerEvent, 'id'>,
  id?: number,
): Promise<PlannerEvent> {
  if (id) {
    const updated = await patchScopedItem<PlannerEvent>('events', profileId, id, payload);
    if (updated) return updated;
  }
  const newId = await nextScopedId('events', profileId);
  return putScopedItem<PlannerEvent>('events', profileId, {...payload, id: newId});
}

export async function deleteLocalEvent(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('events', profileId, id);
}

export async function putLocalWater(
  profileId: string,
  date: string,
  amountMl: number,
  glasses: number,
): Promise<WaterLog> {
  const existing = (await listByProfile<WaterLog>('water_logs', profileId)).find((w) => w.date === date);
  if (existing) {
    return (await patchScopedItem<WaterLog>('water_logs', profileId, existing.id, {amountMl, glasses}))!;
  }
  const newId = await nextScopedId('water_logs', profileId);
  return putScopedItem<WaterLog>('water_logs', profileId, {id: newId, date, amountMl, glasses});
}

export async function toggleLocalHabitLog(
  profileId: string,
  habitId: number,
  date: string,
): Promise<{completed: boolean; log?: HabitLog}> {
  const habit = await getScopedItem<Habit>('habits', profileId, habitId);
  if (!habit) {
    throw new LocalStorageError('Habit not found in this profile.', 'OWNERSHIP_VIOLATION');
  }
  const logs = await listByProfile<HabitLog>('habit_logs', profileId);
  const existing = logs.find((l) => l.habitId === habitId && l.date === date);
  if (existing) {
    await deleteScopedItem('habit_logs', profileId, existing.id);
    return {completed: false};
  }
  const newId = await nextScopedId('habit_logs', profileId);
  const created = await putScopedItem<HabitLog>('habit_logs', profileId, {
    id: newId,
    habitId,
    date,
  });
  return {completed: true, log: created};
}

export async function createLocalHabit(
  profileId: string,
  payload: Omit<Habit, 'id' | 'createdAt'>,
): Promise<Habit> {
  const newId = await nextScopedId('habits', profileId);
  return putScopedItem<Habit>('habits', profileId, {
    ...payload,
    category: payload.category ?? 'general',
    createdAt: new Date().toISOString(),
    id: newId,
  });
}

export async function updateLocalHabit(
  profileId: string,
  id: number,
  patch: Partial<Omit<Habit, 'id' | 'createdAt'>>,
): Promise<Habit | null> {
  return patchScopedItem<Habit>('habits', profileId, id, patch);
}

export async function deleteLocalHabit(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('habits', profileId, id);
  const logs = await listByProfile<HabitLog>('habit_logs', profileId);
  for (const log of logs) {
    if (log.habitId === id) {
      await deleteScopedItem('habit_logs', profileId, log.id);
    }
  }
}

export async function deleteLocalJournalEntry(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('journal_entries', profileId, id);
}

export async function createLocalNotebook(
  profileId: string,
  payload: Omit<JournalNotebook, 'id' | 'createdAt' | 'updatedAt' | 'pageCount'>,
  initialPage: Omit<JournalPage, 'id' | 'notebookId' | 'pageOrder' | 'createdAt' | 'updatedAt'>,
): Promise<{notebook: JournalNotebook; page: JournalPage}> {
  const nbId = await nextScopedId('journal_notebooks', profileId);
  const now = new Date().toISOString();
  const notebook = await putScopedItem<JournalNotebook>('journal_notebooks', profileId, {
    ...payload,
    id: nbId,
    createdAt: now,
    updatedAt: now,
    pageCount: 1,
  });
  const pgId = await nextScopedId('journal_pages', profileId);
  const page = await putScopedItem<JournalPage>('journal_pages', profileId, {
    ...initialPage,
    id: pgId,
    notebookId: nbId,
    pageOrder: 0,
    createdAt: now,
    updatedAt: now,
  });
  return {notebook, page};
}

export async function updateLocalNotebook(
  profileId: string,
  id: number,
  patch: Partial<Pick<JournalNotebook, 'title' | 'description' | 'coverStyle' | 'coverColor' | 'ribbonColor' | 'frontCover' | 'backCover'>>,
): Promise<JournalNotebook | null> {
  return patchScopedItem<JournalNotebook>('journal_notebooks', profileId, id, {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteLocalNotebook(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('journal_notebooks', profileId, id);
  const pages = await listByProfile<JournalPage>('journal_pages', profileId);
  for (const p of pages) {
    if (p.notebookId === id) {
      await deleteScopedItem('journal_pages', profileId, p.id);
    }
  }
}

export async function createLocalJournalPage(
  profileId: string,
  notebookId: number,
  payload: Omit<JournalPage, 'id' | 'notebookId' | 'pageOrder' | 'createdAt' | 'updatedAt'>,
): Promise<JournalPage> {
  const nb = await getScopedItem<JournalNotebook>('journal_notebooks', profileId, notebookId);
  if (!nb) {
    throw new LocalStorageError('Notebook not found in this profile.', 'OWNERSHIP_VIOLATION');
  }
  const pages = await listByProfile<JournalPage>('journal_pages', profileId);
  const nbPages = pages.filter((p) => p.notebookId === notebookId);
  const nextOrder = nbPages.length === 0 ? 0 : Math.max(...nbPages.map((p) => p.pageOrder)) + 1;
  const now = new Date().toISOString();
  const id = await nextScopedId('journal_pages', profileId);
  const created = await putScopedItem<JournalPage>('journal_pages', profileId, {
    ...payload,
    id,
    notebookId,
    pageOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
  });
  await patchScopedItem<JournalNotebook>('journal_notebooks', profileId, nb.id, {
    updatedAt: now,
    pageCount: nbPages.length + 1,
  });
  return created;
}

export async function updateLocalJournalPage(
  profileId: string,
  id: number,
  patch: Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>,
): Promise<JournalPage | null> {
  const now = new Date().toISOString();
  const updated = await patchScopedItem<JournalPage>('journal_pages', profileId, id, {
    ...patch,
    updatedAt: now,
  });
  if (updated) {
    await patchScopedItem<JournalNotebook>('journal_notebooks', profileId, updated.notebookId, {
      updatedAt: now,
    });
  }
  return updated;
}

export async function deleteLocalJournalPage(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('journal_pages', profileId, id);
}

export async function duplicateLocalJournalPage(
  profileId: string,
  id: number,
): Promise<JournalPage> {
  const original = await getScopedItem<JournalPage>('journal_pages', profileId, id);
  if (!original) {
    throw new LocalStorageError('Page not found in this profile.', 'OWNERSHIP_VIOLATION');
  }
  const pages = await listByProfile<JournalPage>('journal_pages', profileId);
  const siblings = pages
    .filter((p) => p.notebookId === original.notebookId)
    .sort((a, b) => a.pageOrder - b.pageOrder || a.id - b.id);
  const idx = siblings.findIndex((p) => p.id === id);
  const now = new Date().toISOString();
  const newId = await nextScopedId('journal_pages', profileId);
  const duplicated: JournalPage = {
    ...original,
    id: newId,
    title: `${original.title} (copy)`,
    pageOrder: idx + 1,
    elements: original.elements.map((el) => ({...el})),
    createdAt: now,
    updatedAt: now,
  };
  siblings.splice(idx + 1, 0, duplicated);
  for (let i = 0; i < siblings.length; i += 1) {
    await putScopedItem<JournalPage>('journal_pages', profileId, {
      ...siblings[i],
      pageOrder: i,
    });
  }
  await patchScopedItem<JournalNotebook>('journal_notebooks', profileId, original.notebookId, {
    updatedAt: now,
    pageCount: siblings.length,
  });
  return {...duplicated, pageOrder: idx + 1};
}

export async function reorderLocalJournalPages(
  profileId: string,
  notebookId: number,
  pageIds: number[],
): Promise<void> {
  const now = new Date().toISOString();
  for (let idx = 0; idx < pageIds.length; idx += 1) {
    const pg = await getScopedItem<JournalPage>('journal_pages', profileId, pageIds[idx]);
    if (pg && pg.notebookId === notebookId) {
      await patchScopedItem<JournalPage>('journal_pages', profileId, pg.id, {
        pageOrder: idx,
        updatedAt: now,
      });
    }
  }
}

export async function createLocalGoal(
  profileId: string,
  payload: Omit<Goal, 'id' | 'milestones'>,
): Promise<Goal> {
  const id = await nextScopedId('goals', profileId);
  const saved = await putScopedItem<Omit<Goal, 'milestones'>>('goals', profileId, {...payload, id});
  return {...saved, milestones: []};
}

export async function deleteLocalGoal(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('goals', profileId, id);
  const ms = await listByProfile<GoalMilestone>('milestones', profileId);
  for (const m of ms) {
    if (m.goalId === id) {
      await deleteScopedItem('milestones', profileId, m.id);
    }
  }
}

export async function addLocalMilestone(
  profileId: string,
  goalId: number,
  title: string,
): Promise<GoalMilestone> {
  const goal = await getScopedItem<Omit<Goal, 'milestones'>>('goals', profileId, goalId);
  if (!goal) {
    throw new LocalStorageError('Goal not found in this profile.', 'OWNERSHIP_VIOLATION');
  }
  const id = await nextScopedId('milestones', profileId);
  return putScopedItem<GoalMilestone>('milestones', profileId, {
    id,
    goalId,
    title,
    completed: false,
  });
}

export async function toggleLocalMilestone(
  profileId: string,
  id: number,
  completed: boolean,
): Promise<GoalMilestone | null> {
  return patchScopedItem<GoalMilestone>('milestones', profileId, id, {completed});
}

export async function deleteLocalMilestone(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('milestones', profileId, id);
}

export async function addLocalVisionItem(
  profileId: string,
  payload: Omit<VisionItem, 'id'>,
): Promise<VisionItem> {
  const id = await nextScopedId('vision_items', profileId);
  return putScopedItem<VisionItem>('vision_items', profileId, {...payload, id});
}

export async function deleteLocalVisionItem(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('vision_items', profileId, id);
}

export async function saveLocalWellness(
  profileId: string,
  date: string,
  payload: Omit<WellnessLog, 'id' | 'date'>,
): Promise<WellnessLog> {
  const existing = (await listByProfile<WellnessLog>('wellness_logs', profileId)).find(
    (w) => w.date === date,
  );
  if (existing) {
    return (await patchScopedItem<WellnessLog>('wellness_logs', profileId, existing.id, payload))!;
  }
  const id = await nextScopedId('wellness_logs', profileId);
  return putScopedItem<WellnessLog>('wellness_logs', profileId, {...payload, id, date});
}

export async function addLocalSleepLog(
  profileId: string,
  payload: Omit<SleepLog, 'id'>,
): Promise<SleepLog> {
  const id = await nextScopedId('sleep_logs', profileId);
  return putScopedItem<SleepLog>('sleep_logs', profileId, {...payload, id});
}

export async function deleteLocalSleepLog(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('sleep_logs', profileId, id);
}

export async function addLocalWorkout(
  profileId: string,
  payload: Omit<Workout, 'id'>,
): Promise<Workout> {
  const id = await nextScopedId('workouts', profileId);
  return putScopedItem<Workout>('workouts', profileId, {...payload, id});
}

export async function toggleLocalWorkout(
  profileId: string,
  id: number,
  completed: boolean,
): Promise<Workout | null> {
  return patchScopedItem<Workout>('workouts', profileId, id, {completed});
}

export async function deleteLocalWorkout(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('workouts', profileId, id);
}

export async function addLocalMeal(
  profileId: string,
  payload: Omit<Meal, 'id'>,
): Promise<Meal> {
  const id = await nextScopedId('meals', profileId);
  return putScopedItem<Meal>('meals', profileId, {...payload, id});
}

export async function deleteLocalMeal(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('meals', profileId, id);
}

export async function addLocalGrocery(
  profileId: string,
  name: string,
  category: string,
): Promise<GroceryItem> {
  const id = await nextScopedId('grocery_items', profileId);
  return putScopedItem<GroceryItem>('grocery_items', profileId, {
    id,
    name,
    category,
    checked: false,
  });
}

export async function toggleLocalGrocery(
  profileId: string,
  id: number,
  checked: boolean,
): Promise<GroceryItem | null> {
  return patchScopedItem<GroceryItem>('grocery_items', profileId, id, {checked});
}

export async function deleteLocalGrocery(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('grocery_items', profileId, id);
}

export async function addLocalTransaction(
  profileId: string,
  payload: Omit<Transaction, 'id'>,
): Promise<Transaction> {
  const id = await nextScopedId('transactions', profileId);
  return putScopedItem<Transaction>('transactions', profileId, {...payload, id});
}

export async function deleteLocalTransaction(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('transactions', profileId, id);
}

export async function saveLocalBudget(
  profileId: string,
  category: string,
  limitCents: number,
): Promise<Budget> {
  const existing = (await listByProfile<Budget>('budgets', profileId)).find(
    (b) => b.category.toLowerCase() === category.toLowerCase(),
  );
  if (existing) {
    return (await patchScopedItem<Budget>('budgets', profileId, existing.id, {limitCents}))!;
  }
  const id = await nextScopedId('budgets', profileId);
  return putScopedItem<Budget>('budgets', profileId, {id, category, limitCents});
}

export async function createLocalNote(
  profileId: string,
  payload: Omit<PersonalNote, 'id' | 'updatedAt'>,
): Promise<PersonalNote> {
  const newId = await nextScopedId('notes', profileId);
  return putScopedItem<PersonalNote>('notes', profileId, {
    ...payload,
    id: newId,
    updatedAt: new Date().toISOString(),
  });
}

export async function updateLocalNote(
  profileId: string,
  id: number,
  patch: Partial<Omit<PersonalNote, 'id' | 'updatedAt'>>,
): Promise<PersonalNote | null> {
  return patchScopedItem<PersonalNote>('notes', profileId, id, {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteLocalNote(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('notes', profileId, id);
}

export async function addLocalFocusSession(
  profileId: string,
  date: string,
  minutes: number,
  label: string,
): Promise<FocusSession> {
  const id = await nextScopedId('focus_sessions', profileId);
  return putScopedItem<FocusSession>('focus_sessions', profileId, {
    id,
    date,
    minutes,
    label,
    completedAt: new Date().toISOString(),
  });
}

// ===== Ibadah Local Operations =====

export async function updateLocalIbadahSettings(
  profileId: string,
  patch: Partial<IbadahSettings>,
): Promise<IbadahSettings> {
  const existing = await getRaw<IbadahSettings & {profileId: string}>('ibadah_settings', profileId);
  const next: IbadahSettings & {profileId: string} = {
    ...(existing ?? defaultIbadahSettings()),
    ...patch,
    profileId,
  };
  await putRaw('ibadah_settings', next);
  const {profileId: _pid, ...clean} = next;
  return clean;
}

export async function upsertLocalPrayerLog(
  profileId: string,
  date: string,
  prayerKey: PrayerKey,
  completed: boolean,
  onTime: boolean,
): Promise<PrayerLog> {
  const existing = (await listByProfile<PrayerLog>('prayer_logs', profileId)).find(
    (p) => p.date === date && p.prayerKey === prayerKey,
  );
  if (existing) {
    return (await patchScopedItem<PrayerLog>('prayer_logs', profileId, existing.id, {
      completed,
      onTime,
    }))!;
  }
  const id = await nextScopedId('prayer_logs', profileId);
  return putScopedItem<PrayerLog>('prayer_logs', profileId, {
    id,
    date,
    prayerKey,
    completed,
    onTime,
  });
}

export async function addLocalQuranReading(
  profileId: string,
  payload: Omit<QuranReading, 'id' | 'createdAt'>,
): Promise<QuranReading> {
  const id = await nextScopedId('quran_readings', profileId);
  return putScopedItem<QuranReading>('quran_readings', profileId, {
    ...payload,
    id,
    createdAt: new Date().toISOString(),
  });
}

export async function deleteLocalQuranReading(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('quran_readings', profileId, id);
}

export async function addLocalQuranBookmark(
  profileId: string,
  payload: Omit<QuranBookmark, 'id' | 'createdAt'>,
): Promise<QuranBookmark> {
  const id = await nextScopedId('quran_bookmarks', profileId);
  return putScopedItem<QuranBookmark>('quran_bookmarks', profileId, {
    ...payload,
    id,
    createdAt: new Date().toISOString(),
  });
}

export async function deleteLocalQuranBookmark(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('quran_bookmarks', profileId, id);
}

export async function upsertLocalAdhkarLog(
  profileId: string,
  payload: {date: string; category: AdhkarCategory; dhikrId: string; count: number; completed: boolean},
): Promise<AdhkarLog> {
  const existing = (await listByProfile<AdhkarLog>('adhkar_logs', profileId)).find(
    (a) => a.date === payload.date && a.dhikrId === payload.dhikrId,
  );
  if (existing) {
    return (await patchScopedItem<AdhkarLog>('adhkar_logs', profileId, existing.id, payload))!;
  }
  const id = await nextScopedId('adhkar_logs', profileId);
  return putScopedItem<AdhkarLog>('adhkar_logs', profileId, {...payload, id});
}

export async function toggleLocalAdhkarFavorite(
  profileId: string,
  dhikrId: string,
): Promise<{favorited: boolean}> {
  const favs = await listByProfile<{id: number; dhikrId: string}>('adhkar_favorites', profileId);
  const existing = favs.find((f) => f.dhikrId === dhikrId);
  if (existing) {
    await deleteScopedItem('adhkar_favorites', profileId, existing.id);
    return {favorited: false};
  }
  const id = await nextScopedId('adhkar_favorites', profileId);
  await putScopedItem('adhkar_favorites', profileId, {id, dhikrId});
  return {favorited: true};
}

export async function addLocalPersonalDua(
  profileId: string,
  payload: Omit<PersonalDua, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<PersonalDua> {
  const id = await nextScopedId('personal_duas', profileId);
  const now = new Date().toISOString();
  return putScopedItem<PersonalDua>('personal_duas', profileId, {
    ...payload,
    id,
    createdAt: now,
    updatedAt: now,
  });
}

export async function toggleLocalPersonalDuaFavorite(
  profileId: string,
  id: number,
  isFavorite: boolean,
): Promise<PersonalDua | null> {
  return patchScopedItem<PersonalDua>('personal_duas', profileId, id, {
    isFavorite,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteLocalPersonalDua(profileId: string, id: number): Promise<void> {
  await deleteScopedItem('personal_duas', profileId, id);
}

export async function saveLocalIbadahReflection(
  profileId: string,
  date: string,
  content: string,
): Promise<IbadahReflection> {
  const existing = (await listByProfile<IbadahReflection>('ibadah_reflections', profileId)).find(
    (r) => r.date === date,
  );
  const now = new Date().toISOString();
  if (existing) {
    return (await patchScopedItem<IbadahReflection>('ibadah_reflections', profileId, existing.id, {
      content,
      updatedAt: now,
    }))!;
  }
  const id = await nextScopedId('ibadah_reflections', profileId);
  return putScopedItem<IbadahReflection>('ibadah_reflections', profileId, {
    id,
    date,
    content,
    updatedAt: now,
  });
}

// ===== Safe Cloud Restore Helper (creates a brand-new local profile; never overwrites) =====

export async function createProfileFromCloudBootstrap(
  cloudPayload: BootstrapPayload,
  profileName: string,
  cloudUid: string,
  cloudEmail: string,
): Promise<PublicLocalProfile> {
  const profile = await createLocalProfile({
    displayName: profileName,
    seedStarter: false,
  });

  await putRaw('preferences', {
    profileId: profile.id,
    ...cloudPayload.preferences,
    hasSeeded: true,
  });
  await putRaw('ibadah_settings', {
    profileId: profile.id,
    ...cloudPayload.ibadahSettings,
  });

  const goalsOnly = cloudPayload.goals.map(({milestones: _m, ...rest}) => rest);
  const allMilestones = cloudPayload.goals.flatMap((g) => g.milestones ?? []);

  await putBatchScopedInTx(profile.id, {
    tasks: cloudPayload.tasks,
    events: cloudPayload.events,
    water_logs: cloudPayload.waterLogs,
    habits: cloudPayload.habits,
    habit_logs: cloudPayload.habitLogs,
    journal_entries: cloudPayload.journalEntries,
    journal_notebooks: cloudPayload.journalNotebooks,
    journal_pages: cloudPayload.journalPages,
    goals: goalsOnly,
    milestones: allMilestones,
    vision_items: cloudPayload.visionItems,
    wellness_logs: cloudPayload.wellnessLogs,
    sleep_logs: cloudPayload.sleepLogs,
    workouts: cloudPayload.workouts,
    meals: cloudPayload.meals,
    grocery_items: cloudPayload.groceryItems,
    transactions: cloudPayload.transactions,
    budgets: cloudPayload.budgets,
    notes: cloudPayload.notes,
    focus_sessions: cloudPayload.focusSessions,
    prayer_logs: cloudPayload.prayerLogs,
    quran_readings: cloudPayload.quranReadings,
    quran_bookmarks: cloudPayload.quranBookmarks,
    adhkar_logs: cloudPayload.adhkarLogs,
    adhkar_favorites: cloudPayload.adhkarFavorites.map((dhikrId, idx) => ({id: idx + 1, dhikrId})),
    personal_duas: cloudPayload.personalDuas,
    ibadah_reflections: cloudPayload.ibadahReflections,
  });

  const now = new Date().toISOString();
  await markProfileCloudLink(profile.id, cloudUid, cloudEmail, now);
  await saveProfileSyncState({
    profileId: profile.id,
    cloudUid,
    status: 'synced',
    lastSyncedAt: now,
  });
  await setActiveProfileId(profile.id);
  const updated = await getLocalProfileRaw(profile.id);
  return toPublicProfile(updated!);
}

// ===== روح يومي | My Daily Spiritual Companion (Additive v2 Stores) =====

export async function getCompanionSettings(
  profileId: string,
  fallbackIbadah?: IbadahSettings,
): Promise<CompanionNotificationSettings> {
  const stored = await getRaw<CompanionNotificationSettings & {profileId: string}>(
    'companion_settings',
    profileId,
  );
  if (!stored) {
    const defaults = createDefaultCompanionSettings(fallbackIbadah);
    await putRaw('companion_settings', {...defaults, profileId});
    return defaults;
  }
  const {profileId: _pid, ...clean} = stored;
  const defaults = createDefaultCompanionSettings(fallbackIbadah);
  return {
    ...defaults,
    ...clean,
    timezone: clean.timezone || detectBrowserTimezone(),
    prayerToggles: {...defaults.prayerToggles, ...(clean.prayerToggles ?? {})},
    motivationWindows: {...defaults.motivationWindows, ...(clean.motivationWindows ?? {})},
    habitOverrides: clean.habitOverrides ?? {},
    seenMotivationIds: Array.isArray(clean.seenMotivationIds) ? clean.seenMotivationIds : [],
    soundEnabled: clean.soundEnabled ?? true,
    soundId: clean.soundId ?? 'soft-chime',
    soundVolume: typeof clean.soundVolume === 'number' ? Math.max(0.1, Math.min(1, clean.soundVolume)) : 0.65,
    prayerSilent: clean.prayerSilent ?? false,
    taskRemindersEnabled: clean.taskRemindersEnabled ?? true,
    preferredName: typeof clean.preferredName === 'string' ? clean.preferredName : '',
    personalizeNotifications: clean.personalizeNotifications ?? true,
  };
}

export async function saveCompanionSettings(
  profileId: string,
  next: CompanionNotificationSettings,
): Promise<CompanionNotificationSettings> {
  const stamped: CompanionNotificationSettings = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  await putRaw('companion_settings', {...stamped, profileId});
  return stamped;
}

export async function getCachedPrayerTimes(
  profileId: string,
): Promise<CachedPrayerTimesRecord | null> {
  const stored = await getRaw<CachedPrayerTimesRecord & {profileId: string}>(
    'prayer_times_cache',
    profileId,
  );
  if (!stored) return null;
  const {profileId: _pid, ...clean} = stored;
  return clean;
}

export async function saveCachedPrayerTimes(
  profileId: string,
  record: CachedPrayerTimesRecord,
): Promise<void> {
  await putRaw('prayer_times_cache', {...record, profileId});
}

