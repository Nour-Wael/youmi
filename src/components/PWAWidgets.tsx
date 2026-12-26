import {Check, Download, RefreshCw, Share, Sparkles, WifiOff, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useOnlineStatus, usePWAInstall, usePWAUpdate} from '../hooks/usePWA.ts';
import {useLanguage} from '../lib/i18n.tsx';
import {MobileInstallGuideModal} from './MobileInstallGuideModal.tsx';

export function PWAInstallButton({
  compact = false,
  showDesktopGuideLink = false,
}: {
  compact?: boolean;
  showDesktopGuideLink?: boolean;
}) {
  const {t} = useLanguage();
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const btnClass = `flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-lavender)] ${
    compact ? 'px-3 py-2 text-xs' : 'w-full px-3.5 py-2.5 text-sm'
  }`;

  // Native one-tap install (Android Chrome / Edge / supported Desktop browsers)
  if (isInstallable) {
    return (
      <>
        <div className={`flex ${compact ? 'flex-wrap items-center justify-center gap-2' : 'flex-col gap-2'}`}>
          <button type="button" onClick={() => void install()} className={btnClass}>
            <Download className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">{t('Install YOUMI', 'تثبيت يومي')}</span>
          </button>
          {showDesktopGuideLink && (isAndroid || isIOS) && (
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="cursor-pointer self-center text-xs font-medium text-[var(--text-secondary)] underline decoration-[var(--accent-lavender)]/50 underline-offset-4 hover:text-[var(--text-primary)]"
            >
              {t('See step-by-step steps', 'عرض خطوات التثبيت')}
            </button>
          )}
        </div>
        <MobileInstallGuideModal
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          initialPlatform={isAndroid ? 'android' : 'ios'}
        />
      </>
    );
  }

  // iPhone / iPad Safari flow (never relies on Android-only beforeinstallprompt)
  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setGuideOpen(true)} className={btnClass}>
          <Share className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{t('Add to Home Screen', 'إضافة للشاشة الرئيسية')}</span>
        </button>
        <MobileInstallGuideModal
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          initialPlatform="ios"
        />
      </>
    );
  }

  // Android browser fallback (when beforeinstallprompt is unavailable, e.g. Firefox or in-app browser)
  if (isAndroid) {
    return (
      <>
        <button type="button" onClick={() => setGuideOpen(true)} className={btnClass}>
          <Download className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{t('Install YOUMI', 'تثبيت يومي')}</span>
        </button>
        <MobileInstallGuideModal
          open={guideOpen}
          onClose={() => setGuideOpen(false)}
          initialPlatform="android"
        />
      </>
    );
  }

  // Unsupported desktop browser: do NOT show a non-working install button.
  // In Settings only, show a subtle informational link for phone setup.
  if (showDesktopGuideLink) {
    return (
      <>
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="cursor-pointer text-xs font-medium text-[var(--text-secondary)] underline decoration-[var(--accent-lavender)]/50 underline-offset-4 hover:text-[var(--text-primary)]"
        >
          {t(
            'How to install YOUMI on iPhone or Android',
            'طريقة تثبيت يومي على آيفون أو أندرويد',
          )}
        </button>
        <MobileInstallGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const {mode, t, formatNumber} = useLanguage();
  const isOnline = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const onQueueChange = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === 'number') setPendingCount(detail);
    };
    window.addEventListener('youmi-offline-queue-change', onQueueChange);
    return () => window.removeEventListener('youmi-offline-queue-change', onQueueChange);
  }, []);

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      className="fixed bottom-20 start-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-2xl bg-[#8F5F3D] px-3.5 py-2 text-xs font-medium text-white shadow-lg sm:bottom-5"
      role="status"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        {pendingCount > 0
          ? mode === 'ar'
            ? `أنتِ غير متصلة — ${formatNumber(pendingCount)} تعديلات محفوظة بانتظار المزامنة.`
            : `Offline — ${pendingCount} ${pendingCount === 1 ? 'change' : 'changes'} queued to sync.`
          : t(
              'You’re offline — showing saved planner data.',
              'أنتِ غير متصلة — نعرض بياناتك المحفوظة.',
            )}
      </span>
    </div>
  );
}

export function PWAUpdateBanner() {
  const {t} = useLanguage();
  const {
    needRefresh,
    isUpdating,
    dismissed,
    isEditing,
    hasUnsavedEdits,
    errorMessage,
    applyUpdate,
    dismissPrompt,
  } = usePWAUpdate();

  if (!needRefresh || dismissed) return null;

  const editingNotice = isEditing || hasUnsavedEdits;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-rise fixed end-4 bottom-20 z-[60] w-[min(360px,calc(100vw-2rem))] rounded-[24px] border border-[#EBC7D4] bg-[#FFFDF9]/96 p-4 shadow-[0_18px_42px_-16px_rgba(81,68,95,0.34)] backdrop-blur-md dark:border-[#624865] dark:bg-[#2B2435]/96 sm:bottom-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCE7EF] text-[#C86485] dark:bg-[#493245] dark:text-[#F5BDD0]">
          <Sparkles className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1 text-start">
          <p className="text-sm leading-snug font-bold text-[var(--text-primary)]">
            {t('A new update is waiting for you! 💗', 'في تحديث جديد مستنيكي! 💗')}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {errorMessage === 'retry'
              ? t(
                  'Almost ready — please tap Update Now once more to finish safely.',
                  'قربنا نخلص — اضغطي تحديث الآن مرة تانية لإكمال التحديث بأمان.',
                )
              : editingNotice
                ? t(
                    'You’re editing right now. Nothing updates automatically, and your changes save first.',
                    'لسه بتكتبي دلوقتي — مش هنحدّث لوحدنا، وهنحفظ تعديلاتك الأول.',
                  )
                : t(
                    'Your journal, habits, profiles, and settings stay completely safe.',
                    'مذكراتكِ وعاداتكِ وملفاتكِ وإعداداتكِ ستبقى محفوظة بالكامل.',
                  )}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => void applyUpdate()}
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#D67898] px-4 py-2 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-92 disabled:opacity-65"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
              <span>
                {isUpdating
                  ? t('Saving & updating...', 'جارٍ الحفظ والتحديث...')
                  : t('Update Now', 'تحديث الآن')}
              </span>
            </button>
            {!isUpdating && (
              <button
                type="button"
                onClick={dismissPrompt}
                className="cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {t('Later', 'لاحقًا')}
              </button>
            )}
          </div>
        </div>

        {!isUpdating && (
          <button
            type="button"
            onClick={dismissPrompt}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]"
            aria-label={t('Dismiss update message', 'إخفاء رسالة التحديث')}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function PWAUpdateCheckButton() {
  const {t} = useLanguage();
  const {needRefresh, isChecking, checkStatus, checkForUpdate, reopenPrompt} = usePWAUpdate();

  const handleClick = () => {
    if (needRefresh) {
      reopenPrompt();
      return;
    }
    void checkForUpdate(true);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={isChecking}
        onClick={handleClick}
        className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-lavender)] disabled:opacity-60"
      >
        {needRefresh ? (
          <Sparkles className="h-4 w-4 text-[#D67898]" />
        ) : (
          <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
        )}
        <span>
          {needRefresh
            ? t('Show available update', 'عرض التحديث المتاح')
            : isChecking
              ? t('Checking...', 'جارٍ التحقق...')
              : t('Check for updates', 'التحقق من التحديثات')}
        </span>
      </button>

      {checkStatus === 'up-to-date' && !needRefresh && (
        <span className="flex items-center gap-1 text-xs font-medium text-[var(--accent-sage)]">
          <Check className="h-3.5 w-3.5" />
          {t('You’re on the latest version', 'لديكِ أحدث إصدار')}
        </span>
      )}
      {checkStatus === 'offline' && (
        <span className="text-xs text-[var(--text-muted)]">
          {t('Connect to the internet to check for updates.', 'اتصلي بالإنترنت للتحقق من التحديثات.')}
        </span>
      )}
      {checkStatus === 'update-available' && (
        <span className="text-xs font-semibold text-[#C86485]">
          {t('Update ready!', 'يوجد تحديث جديد!')}
        </span>
      )}
    </div>
  );
}
