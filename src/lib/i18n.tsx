import React, {createContext, useContext, useLayoutEffect, useMemo} from 'react';
import type {LanguageMode} from '../types/planner';
import {
  normalizeLanguageMode,
  WEEKDAY_SHORT_AR,
  WEEKDAY_SHORT_EN,
  type BiLabel,
} from './translations.ts';

export {normalizeLanguageMode};

export const LANG_STORAGE_KEY = 'youmi_lang_mode';

export function readSavedLanguageMode(): LanguageMode {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return normalizeLanguageMode(saved);
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return 'en';
}

export function applyDocumentDirection(mode: LanguageMode): void {
  if (typeof document === 'undefined') return;
  const safeMode = normalizeLanguageMode(mode);
  const isRtl = safeMode === 'ar';
  const dir = isRtl ? 'rtl' : 'ltr';
  const lang = isRtl ? 'ar' : 'en';
  document.documentElement.dir = dir;
  document.documentElement.lang = lang;
  document.documentElement.dataset.lang = safeMode;
  document.title = isRtl ? 'يومي — يومك، بطريقتك.' : 'YOUMI — Your day, your way.';
  if (document.body) {
    document.body.dir = dir;
  }
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, safeMode);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}

interface LanguageContextValue {
  mode: LanguageMode;
  isRtl: boolean;
  isArabic: boolean;
  isEnglish: boolean;
  locale: string;
  setMode: (mode: LanguageMode) => void;
  t: (en: string, ar: string) => string;
  bi: (pair: BiLabel) => string;
  labelPair: (en: string, ar: string) => {primary: string; secondary?: string};
  formatDate: (dateStr: string, options?: Intl.DateTimeFormatOptions) => string;
  formatLongDate: (dateStr: string) => string;
  formatShortDate: (dateStr: string) => string;
  formatNumber: (num: number, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (cents: number) => string;
  formatTime: (hhmm: string) => string;
  weekdaysMonFirst: string[];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{
  mode: LanguageMode;
  onChangeMode: (mode: LanguageMode) => void;
  children: React.ReactNode;
}> = ({mode, onChangeMode, children}) => {
  const safeMode = normalizeLanguageMode(mode);
  const isRtl = safeMode === 'ar';
  const locale = safeMode === 'ar' ? 'ar-EG' : 'en-US';

  useLayoutEffect(() => {
    applyDocumentDirection(safeMode);
  }, [safeMode]);

  const value = useMemo<LanguageContextValue>(() => {
    const t = (en: string, ar: string) => (safeMode === 'ar' ? ar : en);

    const bi = (pair: BiLabel) => (safeMode === 'ar' ? pair.ar : pair.en);

    const labelPair = (en: string, ar: string) => ({
      primary: safeMode === 'ar' ? ar : en,
    });

    const formatDate = (dateStr: string, options?: Intl.DateTimeFormatOptions) => {
      if (!dateStr) return '';
      const safe = dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`;
      const d = new Date(safe);
      if (Number.isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString(
        locale,
        options ?? {weekday: 'short', month: 'short', day: 'numeric'},
      );
    };

    const formatLongDate = (dateStr: string) =>
      formatDate(dateStr, {weekday: 'long', month: 'long', day: 'numeric'});

    const formatShortDate = (dateStr: string) =>
      formatDate(dateStr, {month: 'short', day: 'numeric'});

    const formatNumber = (num: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(locale, options).format(num);

    const formatCurrency = (cents: number) => {
      const valueNum = cents / 100;
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: valueNum % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(valueNum);
    };

    const formatTime = (hhmm: string) => {
      if (!hhmm || !hhmm.includes(':')) return '';
      const [hStr, mStr] = hhmm.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
      if (safeMode === 'ar') {
        const d = new Date(2025, 0, 1, h, m, 0);
        return d.toLocaleTimeString('ar-EG', {hour: 'numeric', minute: '2-digit', hour12: true});
      }
      const suffix = h >= 12 ? 'PM' : 'AM';
      const hr = h % 12 === 0 ? 12 : h % 12;
      return `${hr}:${String(m).padStart(2, '0')} ${suffix}`;
    };

    return {
      mode: safeMode,
      isRtl,
      isArabic: safeMode === 'ar',
      isEnglish: safeMode === 'en',
      locale,
      setMode: (next) => onChangeMode(normalizeLanguageMode(next)),
      t,
      bi,
      labelPair,
      formatDate,
      formatLongDate,
      formatShortDate,
      formatNumber,
      formatCurrency,
      formatTime,
      weekdaysMonFirst: safeMode === 'ar' ? WEEKDAY_SHORT_AR : WEEKDAY_SHORT_EN,
    };
  }, [safeMode, isRtl, locale, onChangeMode]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      mode: 'en',
      isRtl: false,
      isArabic: false,
      isEnglish: true,
      locale: 'en-US',
      setMode: () => {},
      t: (en: string) => en,
      bi: (pair: BiLabel) => pair.en,
      labelPair: (en: string) => ({primary: en}),
      formatDate: (dateStr: string) => dateStr,
      formatLongDate: (dateStr: string) => dateStr,
      formatShortDate: (dateStr: string) => dateStr,
      formatNumber: (num: number) => String(num),
      formatCurrency: (cents: number) => `$${(cents / 100).toFixed(2)}`,
      formatTime: (hhmm: string) => hhmm,
      weekdaysMonFirst: WEEKDAY_SHORT_EN,
    };
  }
  return ctx;
}

export const LanguageSwitcher: React.FC<{
  mode: LanguageMode;
  onChange: (mode: LanguageMode) => void;
  compact?: boolean;
  dark?: boolean;
}> = ({mode, onChange, compact = false, dark = false}) => {
  const safeMode = normalizeLanguageMode(mode);
  const options: Array<{key: LanguageMode; label: string; title: string}> = [
    {
      key: 'en',
      label: compact ? 'EN' : 'English',
      title: safeMode === 'ar' ? 'الإنجليزية' : 'English',
    },
    {
      key: 'ar',
      label: compact ? 'عربي' : 'العربية',
      title: 'العربية',
    },
  ];

  return (
    <div
      className={`inline-flex items-center rounded-xl p-0.5 ${
        dark ? 'border border-white/10 bg-white/10' : 'border border-[#51445F]/10 bg-[#F2ECF8]/90'
      }`}
      role="group"
      aria-label={safeMode === 'ar' ? 'لغة التطبيق' : 'Language'}
    >
      {options.map((opt) => {
        const active = safeMode === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            title={opt.title}
            dir={opt.key === 'ar' ? 'rtl' : 'ltr'}
            onClick={() => {
              applyDocumentDirection(opt.key);
              onChange(opt.key);
            }}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs leading-relaxed font-semibold whitespace-nowrap transition-all ${
              opt.key === 'ar' ? 'font-arabic tracking-normal' : ''
            } ${
              active
                ? dark
                  ? 'bg-[#A995D1]/35 text-white shadow-xs'
                  : 'bg-white text-[#51445F] shadow-xs'
                : dark
                  ? 'text-[#C8BED6]/80 hover:text-white'
                  : 'text-[#85818D] hover:text-[#51445F]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
