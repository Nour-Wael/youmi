import {Eye, EyeOff, Moon, Sun} from 'lucide-react';
import {type FormEvent, useEffect, useState} from 'react';
import {type AuthConfig} from '../lib/auth-client.ts';
import {HERO_SCENES, detectTimeOfDay} from '../lib/dateUtils.ts';
import {useLanguage} from '../lib/i18n.tsx';
import {SCENE_LABELS} from '../lib/translations.ts';
import {YoumiLogo} from './BotanicalSVGs.tsx';
import {PWAInstallButton} from './PWAWidgets.tsx';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface SignInScreenProps {
  authConfig: AuthConfig;
  initialResetToken?: string | null;
  onGoogleSignIn: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailRegister: (displayName: string, email: string, password: string) => Promise<void>;
  onForgotPassword: (email: string) => Promise<string>;
  onResetPassword: (token: string, password: string) => Promise<string>;
  onClearResetToken?: () => void;
  error: string | null;
  onClearError: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onClose?: () => void;
}

export function SignInScreen({
  authConfig,
  initialResetToken,
  onGoogleSignIn,
  onEmailLogin,
  onEmailRegister,
  onForgotPassword,
  onResetPassword,
  onClearResetToken,
  error,
  onClearError,
  isDark,
  onToggleTheme,
  onClose,
}: SignInScreenProps) {
  const {t, bi} = useLanguage();
  const [mode, setMode] = useState<AuthMode>(initialResetToken ? 'reset' : 'login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const sceneKey = detectTimeOfDay();
  const scene = HERO_SCENES[sceneKey];

  useEffect(() => {
    if (initialResetToken) {
      setMode('reset');
    }
  }, [initialResetToken]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    setInfoMessage(null);
    onClearError();
  };

  const activeError = localError || error;

  const handleGoogleClick = async () => {
    setLocalError(null);
    setInfoMessage(null);
    onClearError();
    setGoogleLoading(true);
    try {
      await onGoogleSignIn();
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    onClearError();

    if (mode === 'register') {
      if (!displayName.trim()) {
        setLocalError(t('Please enter your name.', 'يرجى كتابة اسمك.'));
        return;
      }
      if (password.length < 10) {
        setLocalError(t('Password must be at least 10 characters.', 'يجب أن تتكون كلمة المرور من 10 أحرف على الأقل.'));
        return;
      }
      if (password !== confirmPassword) {
        setLocalError(t('Passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
        return;
      }
    }

    if (mode === 'reset') {
      if (password.length < 10) {
        setLocalError(t('Password must be at least 10 characters.', 'يجب أن تتكون كلمة المرور من 10 أحرف على الأقل.'));
        return;
      }
      if (password !== confirmPassword) {
        setLocalError(t('Passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onEmailLogin(email.trim(), password);
      } else if (mode === 'register') {
        await onEmailRegister(displayName.trim(), email.trim(), password);
      } else if (mode === 'forgot') {
        const msg = await onForgotPassword(email.trim());
        setInfoMessage(msg);
      } else if (mode === 'reset' && initialResetToken) {
        const msg = await onResetPassword(initialResetToken, password);
        onClearResetToken?.();
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setInfoMessage(msg);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t('Something went wrong. Please try again.', 'حدث خطأ ما. حاول مرة أخرى.'));
    } finally {
      setSubmitting(false);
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

      {/* Optional back/close button when opened from Settings */}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 start-5 z-20 inline-flex h-11 items-center gap-2 rounded-2xl border border-white/25 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25"
        >
          {t('Back to YOUMI', 'العودة إلى يومي')}
        </button>
      )}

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
      <div className="animate-fade-rise relative z-10 w-full max-w-md rounded-3xl border border-white/20 bg-[var(--bg-surface)]/92 p-7 text-center shadow-2xl backdrop-blur-xl sm:p-9">
        <div className="mx-auto mb-4 flex justify-center">
          <YoumiLogo size={50} />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {t('YOUMI', 'يومي')}
        </h1>
        <p className="font-hand mt-1 text-xl text-[var(--accent-lavender)]">
          {t('Your day, your way.', 'يومك، بطريقتك.')}
        </p>

        {/* Mode toggle tabs for Login / Create Account */}
        {(mode === 'login' || mode === 'register') && (
          <div className="mt-5 grid grid-cols-2 rounded-2xl bg-[var(--bg-subtle)] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`h-9 rounded-xl transition-all ${
                mode === 'login'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('Sign In', 'تسجيل الدخول')}
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`h-9 rounded-xl transition-all ${
                mode === 'register'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('Create Account', 'حساب جديد')}
            </button>
          </div>
        )}

        {/* Auth form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3 text-start">
          {mode === 'forgot' && (
            <div className="space-y-2 text-center">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t('Reset your password', 'استعادة كلمة المرور')}
              </h2>
              {!authConfig.emailRecoveryEnabled ? (
                <p className="rounded-xl bg-[#FDF3D7] px-3 py-2.5 text-xs leading-relaxed text-[#6A5226] dark:bg-[#3F3523] dark:text-[#F4DEAA]">
                  {t(
                    'Password recovery email is not active yet. Please sign in with your password or Google, or check back after email delivery is configured.',
                    'خدمة استعادة كلمة المرور عبر البريد الإلكتروني غير مفعّلة حاليًا. يمكنك تسجيل الدخول بكلمة المرور أو حساب جوجل.',
                  )}
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    'Enter your email address and we will send a link to choose a new password.',
                    'أدخل بريدك الإلكتروني وسنرسل لك رابطًا لتعيين كلمة مرور جديدة.',
                  )}
                </p>
              )}
            </div>
          )}

          {mode === 'reset' && (
            <div className="text-center">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t('Choose a new password', 'اختر كلمة مرور جديدة')}
              </h2>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                {t('Name', 'الاسم')}
              </label>
              <input
                type="text"
                autoComplete="name"
                required
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('Your name', 'اسمك')}
                className="h-11 w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                {t('Email', 'البريد الإلكتروني')}
              </label>
              <input
                type="email"
                dir="ltr"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3.5 text-start text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'reset') && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {mode === 'reset' ? t('New password', 'كلمة المرور الجديدة') : t('Password', 'كلمة المرور')}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-[var(--accent-lavender)] hover:underline"
                  >
                    {t('Forgot password?', 'نسيت كلمة المرور؟')}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'login' ? 1 : 10}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? '••••••••' : t('At least 10 characters', '10 أحرف على الأقل')}
                  className="h-11 w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] ps-3.5 pe-11 text-start text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={showPassword ? t('Hide password', 'إخفاء كلمة المرور') : t('Show password', 'إظهار كلمة المرور')}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                {t('Confirm password', 'تأكيد كلمة المرور')}
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={10}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('Repeat password', 'أعد كتابة كلمة المرور')}
                className="h-11 w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-3.5 text-start text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-lavender)] focus:outline-none"
              />
            </div>
          )}

          {activeError && (
            <p className="rounded-xl bg-[#FAE7EC] px-3 py-2 text-center text-xs font-medium text-[#8E3C54] dark:bg-[#4B2D39] dark:text-[#F5C5D2]">
              {activeError}
            </p>
          )}

          {infoMessage && (
            <p className="rounded-xl bg-[#E7F2E4] px-3 py-2 text-center text-xs font-medium text-[#3F5B3A] dark:bg-[#2E3F2C] dark:text-[#C6DEC1]">
              {infoMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || (mode === 'forgot' && !authConfig.emailRecoveryEnabled)}
            className="mt-1 flex h-11 w-full items-center justify-center rounded-2xl bg-[var(--accent-lavender)] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-92 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? t('Please wait...', 'جارٍ المعالجة...')
              : mode === 'login'
                ? t('Sign In', 'تسجيل الدخول')
                : mode === 'register'
                  ? t('Create Account', 'إنشاء الحساب')
                  : mode === 'forgot'
                    ? t('Send Reset Link', 'إرسال رابط الاستعادة')
                    : t('Update Password', 'تحديث كلمة المرور')}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                if (mode === 'reset') onClearResetToken?.();
                switchMode('login');
              }}
              className="block w-full pt-1 text-center text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {t('Back to sign in', 'العودة لتسجيل الدخول')}
            </button>
          )}
        </form>

        {/* Google Sign-In button */}
        {(mode === 'login' || mode === 'register') && (
          <div className="mt-4">
            <div className="my-3 flex items-center gap-3">
              <div className="h-px flex-1 bg-[var(--border-soft)]" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                {t('or', 'أو')}
              </span>
              <div className="h-px flex-1 bg-[var(--border-soft)]" />
            </div>

            <button
              type="button"
              onClick={() => void handleGoogleClick()}
              disabled={googleLoading || !authConfig.googleEnabled}
              title={
                authConfig.googleEnabled
                  ? undefined
                  : t('Google Sign-In is not configured on this server yet.', 'تسجيل الدخول بحساب جوجل غير مهيأ على الخادم بعد.')
              }
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--text-primary)] shadow-sm transition-all hover:bg-[var(--bg-subtle)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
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
                {googleLoading
                  ? t('Opening Google Sign-In...', 'جارٍ فتح تسجيل الدخول بحساب جوجل...')
                  : t('Continue with Google', 'المتابعة بحساب جوجل')}
              </span>
            </button>

            {!authConfig.googleEnabled && (
              <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                {t(
                  'Google Sign-In will activate once OAuth credentials are configured.',
                  'سيتم تفعيل تسجيل الدخول بجوجل بعد إضافة بيانات الربط.',
                )}
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex justify-center">
          <PWAInstallButton compact />
        </div>

        <p className="mt-4 text-xs text-[var(--text-muted)]">
          {t(
            'Private personal workspace · Synced to your own account',
            'مساحتك الشخصية الخاصة · متزامنة مع حسابك',
          )}
        </p>
      </div>
    </div>
  );
}
