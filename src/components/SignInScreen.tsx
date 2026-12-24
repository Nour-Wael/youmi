import {Moon, Sun} from 'lucide-react';
import {useState} from 'react';
import {HERO_SCENES, detectTimeOfDay} from '../lib/dateUtils.ts';
import {useLanguage} from '../lib/i18n.tsx';
import {SCENE_LABELS} from '../lib/translations.ts';
import {YoumiLogo} from './BotanicalSVGs.tsx';
import {PWAInstallButton} from './PWAWidgets.tsx';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function SignInScreen({onSignIn, error, isDark, onToggleTheme}: SignInScreenProps) {
  const {t, bi} = useLanguage();
  const [signingIn, setSigningIn] = useState(false);
  const sceneKey = detectTimeOfDay();
  const scene = HERO_SCENES[sceneKey];

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="pt-safe pb-safe px-safe relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-4 py-10">
      {/* Ambient background nature photo */}
      <div className={`absolute inset-0 bg-gradient-to-br ${scene.fallbackGradient}`}>
        <img
          src={scene.image}
          alt={bi(SCENE_LABELS[sceneKey].label)}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-opacity duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#2F253A]/22 via-[#2F253A]/30 to-[#2F253A]/56" />
      </div>

      {/* Subtle theme switch */}
      <button
        type="button"
        onClick={onToggleTheme}
        className="absolute top-5 end-5 z-20 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
        aria-label={isDark ? t('Switch to Morning Mode', 'التبديل إلى الوضع الصباحي') : t('Switch to Night Mode', 'التبديل إلى الوضع الليلي')}
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {/* Main welcome card */}
      <div className="animate-fade-rise relative z-10 w-full max-w-md rounded-3xl border border-white/20 bg-[var(--bg-surface)]/92 p-8 text-center shadow-2xl backdrop-blur-xl sm:p-10">
        <div className="mx-auto mb-5 flex justify-center">
          <YoumiLogo size={54} />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {t('YOUMI', 'يومي')}
        </h1>
        <p className="font-hand mt-1 text-2xl text-[var(--accent-lavender)]">
          {t('Your day, your way.', 'يومك، بطريقتك.')}
        </p>

        <p className="mx-auto mt-5 max-w-xs text-sm leading-relaxed text-[var(--text-secondary)]">
          {t(
            'A calm personal planner for schedules, blooming habits, hydration, journaling, and every corner of your everyday life.',
            'مخطط شخصي هادئ لتنظيم مواعيدك وعاداتك وشرب الميه ومذكراتك وكل تفاصيل يومك.',
          )}
        </p>

        <div className="mt-7">
          <button
            type="button"
            onClick={() => void handleClick()}
            disabled={signingIn}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-2xl bg-[var(--accent-lavender)] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-92 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.94 2.29-2 2.99v2.48h3.24c1.9-1.75 2.99-4.33 2.99-7.4 0-.69-.06-1.36-.32-1.05z"
              />
              <path
                fill="currentColor"
                d="M12.17 22c2.7 0 4.96-.9 6.62-2.44l-3.24-2.48c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.75-5.59-4.11H3.24v2.58C4.89 19.79 8.27 22 12.17 22z"
              />
              <path
                fill="currentColor"
                d="M6.58 13.93A6.01 6.01 0 0 1 6.26 12c0-.67.12-1.32.32-1.93V7.49H3.24A9.97 9.97 0 0 0 2.17 12c0 1.61.39 3.13 1.07 4.51l3.34-2.58z"
              />
              <path
                fill="currentColor"
                d="M12.17 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C17.13 2.96 14.87 2 12.17 2 8.27 2 4.89 4.21 3.24 7.49l3.34 2.58c.79-2.36 2.99-4.11 5.59-4.11z"
              />
            </svg>
            <span className="whitespace-nowrap">
              {signingIn
                ? t('Opening Google Sign-In...', 'جارٍ فتح تسجيل الدخول بحساب جوجل...')
                : t('Sign in with Google', 'تسجيل الدخول بحساب جوجل')}
            </span>
          </button>

          {error && (
            <p className="mt-3 rounded-xl bg-[#FAE7EC] px-3 py-2 text-xs font-medium text-[#8E3C54] dark:bg-[#4B2D39] dark:text-[#F5C5D2]">
              {error}
            </p>
          )}
        </div>

        <div className="mt-4 flex justify-center">
          <PWAInstallButton compact />
        </div>

        <p className="mt-5 text-xs text-[var(--text-muted)]">
          {t(
            'Private personal workspace · Synced to your own account',
            'مساحتك الشخصية الخاصة · متزامنة مع حسابك',
          )}
        </p>
      </div>
    </div>
  );
}
