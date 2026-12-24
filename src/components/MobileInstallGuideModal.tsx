import {
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {useEffect, useState, type ReactNode} from 'react';
import {usePWAInstall} from '../hooks/usePWA.ts';
import {useLanguage} from '../lib/i18n.tsx';
import {Modal} from './ui/Modal.tsx';

type GuidePlatform = 'ios' | 'android';

interface StepItem {
  icon: ReactNode;
  tintClass: string;
  title: string;
  detail: string;
}

interface MobileInstallGuideModalProps {
  open: boolean;
  onClose: () => void;
  initialPlatform?: GuidePlatform;
}

export function MobileInstallGuideModal({
  open,
  onClose,
  initialPlatform,
}: MobileInstallGuideModalProps) {
  const {mode, t, formatNumber} = useLanguage();
  const {isInstallable, isIOS, isAndroid, install} = usePWAInstall();

  const resolvedDefault: GuidePlatform =
    initialPlatform ?? (isAndroid ? 'android' : isIOS ? 'ios' : 'ios');
  const [platform, setPlatform] = useState<GuidePlatform>(resolvedDefault);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setPlatform(initialPlatform ?? (isAndroid ? 'android' : 'ios'));
      setCopied(false);
    }
  }, [open, initialPlatform, isAndroid]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const iosSteps: StepItem[] = [
    {
      icon: <Compass className="h-4.5 w-4.5" />,
      tintClass: 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]',
      title: t('Open YOUMI in Safari', 'افتحي يومي في متصفح Safari'),
      detail: t(
        'If you opened this link inside another app (like WhatsApp or Instagram), tap the Safari icon to open it directly in Safari.',
        'إذا فتحتِ الرابط داخل تطبيق آخر (مثل واتساب أو إنستغرام)، اضغطي على أيقونة Safari لفتحه في المتصفح مباشرةً.',
      ),
    },
    {
      icon: <Share className="h-4.5 w-4.5" />,
      tintClass: 'bg-[var(--bg-tint-blush)] text-[#B8637B] dark:text-[#F0BAC9]',
      title: t('Tap the Share button', 'اضغطي على زر المشاركة'),
      detail: t(
        'Look for the square with an upward arrow in Safari’s bottom toolbar (or top bar on iPad).',
        'ابحثي عن أيقونة المربع ذي السهم للأعلى في شريط Safari السفلي (أو العلوي على iPad).',
      ),
    },
    {
      icon: <PlusSquare className="h-4.5 w-4.5" />,
      tintClass: 'bg-[var(--bg-tint-sage)] text-[#5C7D55] dark:text-[#B4D3AE]',
      title: t('Select “Add to Home Screen”', 'اختاري «إضافة إلى الشاشة الرئيسية»'),
      detail: t(
        'Scroll down inside the share sheet until you see “Add to Home Screen” and tap it.',
        'مرّري للأسفل داخل قائمة المشاركة حتى تجدي خيار «إضافة إلى الشاشة الرئيسية» ثم اضغطي عليه.',
      ),
    },
    {
      icon: <CheckCircle2 className="h-4.5 w-4.5" />,
      tintClass: 'bg-[#F8EDD6] text-[#8E6C36] dark:bg-[#493D28] dark:text-[#F0D5A1]',
      title: t('Tap “Add” in the top corner', 'اضغطي «إضافة» أعلى الشاشة'),
      detail: t(
        'YOUMI will appear right on your Home Screen and open full-screen like a native app.',
        'سيظهر تطبيق يومي على شاشتكِ الرئيسية ويفتح بملء الشاشة كتطبيق مستقل.',
      ),
    },
  ];

  const androidSteps: StepItem[] = [
    {
      icon: <Compass className="h-4.5 w-4.5" />,
      tintClass: 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]',
      title: t('Open YOUMI in Google Chrome', 'افتحي يومي في متصفح Chrome'),
      detail: t(
        'For the smoothest install, open this page in Chrome (also supported in Edge and Samsung Internet).',
        'لأفضل تجربة تثبيت، افتحي هذه الصفحة في Chrome (ويعمل أيضًا على Edge وSamsung Internet).',
      ),
    },
    {
      icon: <MoreVertical className="h-4.5 w-4.5" />,
      tintClass: 'bg-[var(--bg-tint-blush)] text-[#B8637B] dark:text-[#F0BAC9]',
      title: t('Tap the Chrome menu (⋮)', 'اضغطي على قائمة Chrome (⋮)'),
      detail: t(
        'Tap the three-dot menu icon in the top corner next to the address bar.',
        'اضغطي على أيقونة النقاط الثلاث في الزاوية العلوية بجانب شريط العنوان.',
      ),
    },
    {
      icon: <Download className="h-4.5 w-4.5" />,
      tintClass: 'bg-[var(--bg-tint-sage)] text-[#5C7D55] dark:text-[#B4D3AE]',
      title: t('Tap “Install app” or “Add to Home screen”', 'اختاري «تثبيت التطبيق» أو «إضافة للشاشة الرئيسية»'),
      detail: t(
        'Choose “Install app” if shown, or “Add to Home screen” to pin YOUMI directly to your launcher.',
        'اختاري «تثبيت التطبيق» إن ظهر، أو «الإضافة إلى الشاشة الرئيسية» لتثبيت يومي مباشرةً.',
      ),
    },
    {
      icon: <CheckCircle2 className="h-4.5 w-4.5" />,
      tintClass: 'bg-[#F8EDD6] text-[#8E6C36] dark:bg-[#493D28] dark:text-[#F0D5A1]',
      title: t('Confirm by tapping “Install”', 'أكّدي بالضغط على «تثبيت»'),
      detail: t(
        'YOUMI is now saved on your Home Screen and app drawer with your full planner synced.',
        'أصبح يومي الآن على شاشتكِ الرئيسية وداخل قائمة التطبيقات مع مزامنة جميع بياناتكِ.',
      ),
    },
  ];

  const activeSteps = platform === 'ios' ? iosSteps : androidSteps;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Add YOUMI to Your Home Screen', 'إضافة يومي إلى الشاشة الرئيسية')}
      subtitle={t(
        'Open your personal planner in one tap, full-screen on iPhone, iPad, or Android.',
        'افتحي مخططكِ الشخصي بلمسة واحدة وبملء الشاشة على آيفون وآيباد وأندرويد.',
      )}
      maxWidthClass="max-w-lg"
    >
      <div className={`space-y-4 ${mode === 'ar' ? 'font-arabic tracking-normal' : ''}`}>
        {/* Platform Tabs */}
        <div
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-1"
          role="tablist"
          aria-label={t('Select mobile platform', 'اختيار نوع الهاتف')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={platform === 'ios'}
            onClick={() => setPlatform('ios')}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
              platform === 'ios'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {t('iOS (Safari)', 'آيفون (Safari)')}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={platform === 'android'}
            onClick={() => setPlatform('android')}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
              platform === 'android'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {t('Android (Chrome)', 'أندرويد (Chrome)')}
            </span>
          </button>
        </div>

        {/* One-tap prompt banner when browser supports native install on Android */}
        {platform === 'android' && isInstallable && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[var(--accent-lavender)]/35 bg-[var(--bg-tint-lavender)]/55 p-3.5 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                {t('Quick install is ready', 'التثبيت السريع جاهز')}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {t('Skip the menu and install with one tap.', 'تخطّي القائمة وثبّتي يومي بلمسة واحدة.')}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await install();
                if (ok) onClose();
              }}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-92"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('Install now', 'تثبيت الآن')}</span>
            </button>
          </div>
        )}

        {/* Step-by-step Cards */}
        <ol className="space-y-2.5">
          {activeSteps.map((step, idx) => (
            <li
              key={`${platform}-${idx}`}
              className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/70 p-3.5"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${step.tintClass}`}
                aria-hidden="true"
              >
                {step.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--bg-surface)] px-1.5 text-[11px] font-bold text-[var(--accent-lavender)] tabular-nums">
                    {formatNumber(idx + 1)}
                  </span>
                  <h4 className="text-sm font-semibold leading-snug text-[var(--text-primary)]">
                    {step.title}
                  </h4>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {/* Helpful Tip */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-dashed border-[var(--accent-lavender)]/35 bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-lavender)]" />
          <p>
            {platform === 'ios'
              ? t(
                  'Tip: On iPhone and iPad, Home Screen installation works through Safari. Your planner updates automatically with zero app-store downloads.',
                  'نصيحة: على آيفون وآيباد يتم التثبيت من خلال متصفح Safari فقط، ويُحدَّث التطبيق تلقائيًا دون الحاجة لمتجر التطبيقات.',
                )
              : t(
                  'Tip: Once added, YOUMI opens in its own full-screen window with no browser bar and updates automatically whenever new features arrive.',
                  'نصيحة: بعد التثبيت سيفتح يومي في نافذة مستقلة بملء الشاشة بدون شريط المتصفح ويُحدَّث تلقائيًا.',
                )}
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-lavender)] sm:text-sm"
          >
            {copied ? <Check className="h-4 w-4 text-[#5C7D55]" /> : <Copy className="h-4 w-4" />}
            <span>
              {copied
                ? t('Link copied', 'تم نسخ الرابط')
                : t('Copy app link', 'نسخ رابط التطبيق')}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-2xl bg-[var(--accent-lavender)] px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92"
          >
            {t('Got it', 'حسناً')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
