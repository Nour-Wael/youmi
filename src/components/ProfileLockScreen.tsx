import {ArrowLeftRight, Eye, EyeOff, Lock} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {useLanguage} from '../lib/i18n.tsx';
import type {PublicLocalProfile} from '../lib/localRepository.ts';
import {shortProfileTag} from '../lib/profileCrypto.ts';
import {YoumiLogo} from './BotanicalSVGs.tsx';

interface ProfileLockScreenProps {
  profile: PublicLocalProfile;
  otherProfiles: PublicLocalProfile[];
  onUnlock: (pin: string) => Promise<boolean>;
  onSwitchProfile: (profileId: string) => Promise<void>;
}

export function ProfileLockScreen({
  profile,
  otherProfiles,
  onUnlock,
  onSwitchProfile,
}: ProfileLockScreenProps) {
  const {t} = useLanguage();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSwitcher, setShowSwitcher] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);
    try {
      const ok = await onUnlock(pin);
      if (!ok) {
        setError(t('Incorrect PIN. Please try again.', 'رمز PIN غير صحيح. حاول مرة أخرى.'));
        setPin('');
      }
    } catch {
      setError(t('Could not verify PIN right now.', 'تعذر التحقق من رمز PIN الآن.'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="pt-safe pb-safe px-safe flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <div className="youmi-surface animate-fade-rise w-full max-w-sm rounded-3xl p-7 text-center shadow-[var(--shadow-float)]">
        <div className="mx-auto mb-3 flex justify-center">
          <YoumiLogo size={42} />
        </div>

        <div
          className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm"
          style={{backgroundColor: profile.avatarColor}}
        >
          {(profile.displayName[0] ?? 'Y').toUpperCase()}
        </div>

        <h1 className="text-xl font-bold text-[var(--text-primary)]">{profile.displayName}</h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          {t('Private local profile', 'ملف محلي خاص')} · {shortProfileTag(profile.id)}
        </p>

        {!showSwitcher ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3 text-start">
            <label className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Lock className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
              {t('Enter your PIN to unlock this space', 'أدخل رمز PIN لفتح هذه المساحة')}
            </label>

            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                dir="ltr"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                autoFocus
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="••••"
                className="h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-11 text-center text-lg font-semibold tracking-[0.35em] text-[var(--text-primary)] focus:border-[var(--accent-lavender)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={showPin ? t('Hide PIN', 'إخفاء الرمز') : t('Show PIN', 'إظهار الرمز')}
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {error && (
              <p className="rounded-xl bg-[#FAE7EC] px-3 py-2 text-center text-xs font-medium text-[#8E3C54] dark:bg-[#4B2D39] dark:text-[#F5C5D2]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={checking || pin.length < 4}
              className="flex h-11 w-full items-center justify-center rounded-2xl bg-[var(--accent-lavender)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
            >
              {checking ? t('Unlocking...', 'جارٍ الفتح...') : t('Unlock space', 'فتح المساحة')}
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-2 text-start">
            <p className="text-center text-xs font-medium text-[var(--text-secondary)]">
              {t('Choose another local profile on this device', 'اختر ملفًا محليًا آخر على هذا الجهاز')}
            </p>
            <div className="max-h-52 space-y-2 overflow-y-auto pt-1">
              {otherProfiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void onSwitchProfile(p.id)}
                  className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-start transition-colors hover:border-[var(--accent-lavender)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                      style={{backgroundColor: p.avatarColor}}
                    >
                      {(p.displayName[0] ?? 'Y').toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{p.displayName}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{shortProfileTag(p.id)}</p>
                    </div>
                  </div>
                  {p.pinEnabled && <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {otherProfiles.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowSwitcher((prev) => !prev);
              setError(null);
            }}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {showSwitcher
              ? t('Back to PIN entry', 'العودة لإدخال الرمز')
              : t('Switch profile', 'تبديل الملف')}
          </button>
        )}
      </div>
    </div>
  );
}
