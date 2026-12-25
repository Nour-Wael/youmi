import type {BootstrapPayload} from '../types/planner.ts';
import {authFetch} from './auth-client.ts';
import {
  createProfileFromCloudBootstrap,
  loadLocalBootstrap,
  markProfileCloudLink,
  saveProfileSyncState,
  type PublicLocalProfile,
} from './localRepository.ts';

export interface CloudImportResult {
  ok: boolean;
  verified: boolean;
  importedCounts: Record<string, number>;
  serverCounts: Record<string, number>;
  totalImported: number;
}

/**
 * Uploads the active local guest profile to the authenticated cloud account.
 * Safety guarantees:
 * - Backend strictly derives account ownership from the verified HttpOnly session cookie.
 * - Backend deduplicates records so retrying an interrupted sync never creates duplicates.
 * - Local IndexedDB data is NEVER deleted during or after migration.
 */
export async function syncLocalProfileToCloud(
  profileId: string,
  cloudUid: string,
  cloudEmail: string,
): Promise<CloudImportResult> {
  await saveProfileSyncState({
    profileId,
    cloudUid,
    status: 'syncing',
  });

  try {
    const snapshot = await loadLocalBootstrap(profileId);
    const goalsOnly = snapshot.goals.map(({milestones: _m, ...rest}) => rest);
    const milestones = snapshot.goals.flatMap((g) => g.milestones ?? []);

    const res = await authFetch('/api/sync/import', {
      method: 'POST',
      body: JSON.stringify({
        preferences: snapshot.preferences,
        ibadahSettings: snapshot.ibadahSettings,
        tasks: snapshot.tasks,
        events: snapshot.events,
        waterLogs: snapshot.waterLogs,
        habits: snapshot.habits,
        habitLogs: snapshot.habitLogs,
        journalEntries: snapshot.journalEntries,
        journalNotebooks: snapshot.journalNotebooks,
        journalPages: snapshot.journalPages,
        goals: goalsOnly,
        milestones,
        visionItems: snapshot.visionItems,
        wellnessLogs: snapshot.wellnessLogs,
        sleepLogs: snapshot.sleepLogs,
        workouts: snapshot.workouts,
        meals: snapshot.meals,
        groceryItems: snapshot.groceryItems,
        transactions: snapshot.transactions,
        budgets: snapshot.budgets,
        notes: snapshot.notes,
        focusSessions: snapshot.focusSessions,
        prayerLogs: snapshot.prayerLogs,
        quranReadings: snapshot.quranReadings,
        quranBookmarks: snapshot.quranBookmarks,
        adhkarLogs: snapshot.adhkarLogs,
        adhkarFavorites: snapshot.adhkarFavorites,
        personalDuas: snapshot.personalDuas,
        ibadahReflections: snapshot.ibadahReflections,
      }),
    });

    const body = (await res.json().catch(() => ({}))) as Partial<CloudImportResult> & {error?: string};
    if (!res.ok || body.verified !== true) {
      throw new Error(body.error || 'Could not verify cloud backup right now. Your local data is safe.');
    }

    const now = new Date().toISOString();
    await markProfileCloudLink(profileId, cloudUid, cloudEmail, now);
    await saveProfileSyncState({
      profileId,
      cloudUid,
      status: 'synced',
      lastSyncedAt: now,
      lastImportedCounts: body.importedCounts ?? {},
    });

    const totalImported = Object.values(body.importedCounts ?? {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return {
      ok: true,
      verified: true,
      importedCounts: body.importedCounts ?? {},
      serverCounts: body.serverCounts ?? {},
      totalImported,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cloud backup failed. Your local data is safe.';
    await saveProfileSyncState({
      profileId,
      cloudUid,
      status: 'error',
      lastError: message,
    });
    throw new Error(message);
  }
}

/**
 * Downloads the authenticated cloud account snapshot into a BRAND NEW isolated local profile.
 * Never overwrites or deletes any existing local guest profile!
 */
export async function restoreCloudToNewLocalProfile(
  cloudUid: string,
  cloudEmail: string,
  displayName: string,
): Promise<PublicLocalProfile> {
  const res = await authFetch('/api/bootstrap');
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {error?: string};
    throw new Error(body.error || 'Could not download your cloud backup right now.');
  }
  const cloudPayload = (await res.json()) as BootstrapPayload;
  const label = displayName.trim() ? `${displayName.trim()} (Cloud)` : 'Cloud Space';
  return createProfileFromCloudBootstrap(cloudPayload, label, cloudUid, cloudEmail);
}
