import {Download, Share, WifiOff} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWA.ts';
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
