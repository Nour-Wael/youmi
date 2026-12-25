import {Cloud, CloudDownload, CloudUpload, HardDrive, LogOut, Shield} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {AuthUser} from '../../lib/auth-client.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {estimateStorageUsage} from '../../lib/localDb.ts';
import type {SyncStateRecord} from '../../lib/localDb.ts';
import type {PublicLocalProfile} from '../../lib/localRepository.ts';

interface CloudAccountSectionProps {
  activeProfile: PublicLocalProfile;
  cloudUser: AuthUser | null;
  syncState: SyncStateRecord | null;
  onOpenAuthModal: () => void;
  onSyncNow: () => Promise<void>;
  onRestoreFromCloud: () => Promise<void>;
  onCloudSignOut: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CloudAccountSection({
  activeProfile,
  cloudUser,
  syncState,
  onOpenAuthModal,
  onSyncNow,
  onRestoreFromCloud,
  onCloudSignOut,
}: CloudAccountSectionProps) {
  const {t} = useLanguage();
  const [syncing, setSyncing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{usageBytes: number; quotaBytes: number} | null>(null);

  useEffect(() => {
    void estimateStorageUsage().then((est) => setStorageInfo(est));
  }, [activeProfile.id, syncState?.lastSyncedAt]);

  return (
    <section className="youmi-surface space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[18px] leading-snug font-semibold text-[var(--text-primary)]">
            <Cloud className="h-4.5 w-4.5 text-[var(--accent-lavender)]" />
            {t('Optional Cloud Account & Backup', 'حساب سحابي اختياري ونسخ احتياطي')}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
            {t(
              'YOUMI works fully on this device without an account. Sign in only if you want cloud backup, cross-device sync, or safe restore on a new phone.',
              'يعمل يومي بالكامل على جهازك بدون حساب. يمكنك تسجيل الدخول اختياريًا فقط للنسخ الاحتياطي والمزامنة بين الأجهزة أو الاستعادة على جهاز جديد.',
            )}
          </p>
        </div>
      </div>

      {!cloudUser ? (
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/60 p-4">
          <div className="grid grid-cols-1 gap-2 text-xs text-[var(--text-secondary)] sm:grid-cols-2">
            <p className="flex items-center gap-2">
              <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--accent-sage)]" />
              {t('Encrypted private backup', 'نسخ احتياطي خاص وآمن')}
            </p>
            <p className="flex items-center gap-2">
              <CloudUpload className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lavender)]" />
              {t('Keep local guest data untouched', 'بياناتك المحلية تبقى محفوظة')}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-92"
          >
            <Cloud className="h-4 w-4" />
            {t('Sign in or create account', 'تسجيل الدخول أو إنشاء حساب')}
          </button>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {cloudUser.photoUrl ? (
                <img
                  src={cloudUser.photoUrl}
                  alt={cloudUser.displayName}
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 rounded-2xl object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-tint-lavender)] text-base font-bold text-[var(--text-primary)]">
                  {(cloudUser.displayName[0] ?? 'Y').toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">{cloudUser.displayName}</p>
                <p className="truncate text-xs text-[var(--text-muted)]">{cloudUser.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onCloudSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-blush)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('Sign out of cloud', 'تسجيل الخروج من السحابة')}
            </button>
          </div>

          {syncState?.lastSyncedAt && (
            <p className="text-xs text-[var(--text-secondary)]">
              {t('Last verified backup:', 'آخر نسخة احتياطية مؤكدة:')}{' '}
              {new Date(syncState.lastSyncedAt).toLocaleString()}
            </p>
          )}
          {syncState?.status === 'error' && syncState.lastError && (
            <p className="rounded-xl bg-[#FAE7EC] px-3 py-2 text-xs font-medium text-[#8E3C54]">
              {syncState.lastError}
            </p>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={syncing || restoring}
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncNow();
                } finally {
                  setSyncing(false);
                }
              }}
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {syncing
                ? t('Backing up...', 'جارٍ النسخ الاحتياطي...')
                : t('Back up active profile now', 'نسخ الملف النشط للسحابة')}
            </button>

            <button
              type="button"
              disabled={syncing || restoring}
              onClick={async () => {
                setRestoring(true);
                try {
                  await onRestoreFromCloud();
                } finally {
                  setRestoring(false);
                }
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
            >
              <CloudDownload className="h-3.5 w-3.5" />
              {restoring
                ? t('Restoring...', 'جارٍ الاستعادة...')
                : t('Restore into new local profile', 'استعادة في ملف محلي جديد')}
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {t(
              'Backing up never deletes your local data. Restoring always creates a separate local profile so nothing is overwritten.',
              'النسخ الاحتياطي لا يحذف بياناتك المحلية أبدًا، والاستعادة تنشئ دائمًا ملفًا محليًا منفصلاً دون استبدال بياناتك.',
            )}
          </p>
        </div>
      )}

      {storageInfo && storageInfo.usageBytes > 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <HardDrive className="h-3.5 w-3.5" />
          {t('On-device storage used:', 'المساحة المستخدمة على الجهاز:')} {formatBytes(storageInfo.usageBytes)}
          {storageInfo.quotaBytes > 0 ? ` / ${formatBytes(storageInfo.quotaBytes)}` : ''}
        </p>
      )}
    </section>
  );
}
