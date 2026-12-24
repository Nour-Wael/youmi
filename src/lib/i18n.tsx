import React, {createContext, useContext, useEffect, useMemo} from 'react';
import type {LanguageMode} from '../types/planner';
import {WEEKDAY_SHORT_AR, WEEKDAY_SHORT_EN, type BiLabel} from './translations.ts';

interface LanguageContextValue {
  mode: LanguageMode;
  isRtl: boolean;
  isArabic: boolean;
  isEnglish: boolean;
  isMixed: boolean;
  locale: string;
  setMode: (mode: LanguageMode) => void;
  t: (en: string, ar: string, customMixed?: string) => string;
  bi: (pair: BiLabel, customMixed?: string) => string;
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
  const isRtl = mode === 'ar';
  const locale = mode === 'ar' ? 'ar-EG' : 'en-US';

  useEffect(() => {
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = mode === 'ar' ? 'ar' : 'en';
  }, [isRtl, mode]);

  const value = useMemo<LanguageContextValue>(() => {
    const t = (en: string, ar: string, customMixed?: string) => {
      if (mode === 'ar') return ar;
      if (mode === 'en') return en;
      if (customMixed) return customMixed;
      return `${en} | ${ar}`;
    };

    const bi = (pair: BiLabel, customMixed?: string) => t(pair.en, pair.ar, customMixed);

    const labelPair = (en: string, ar: string) => {
      if (mode === 'ar') return {primary: ar};
      if (mode === 'en') return {primary: en};
      return {primary: en, secondary: ar};
    };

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
      if (mode === 'ar') {
        const d = new Date(2025, 0, 1, h, m, 0);
        return d.toLocaleTimeString('ar-EG', {hour: 'numeric', minute: '2-digit', hour12: true});
      }
      const suffix = h >= 12 ? 'PM' : 'AM';
      const hr = h % 12 === 0 ? 12 : h % 12;
      return `${hr}:${String(m).padStart(2, '0')} ${suffix}`;
    };

    return {
      mode,
      isRtl,
      isArabic: mode === 'ar',
      isEnglish: mode === 'en',
      isMixed: mode === 'mixed',
      locale,
      setMode: onChangeMode,
      t,
      bi,
      labelPair,
      formatDate,
      formatLongDate,
      formatShortDate,
      formatNumber,
      formatCurrency,
      formatTime,
      weekdaysMonFirst: mode === 'ar' ? WEEKDAY_SHORT_AR : WEEKDAY_SHORT_EN,
    };
  }, [mode, isRtl, locale, onChangeMode]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      mode: 'mixed',
      isRtl: false,
      isArabic: false,
      isEnglish: false,
      isMixed: true,
      locale: 'en-US',
      setMode: () => {},
      t: (en: string, ar: string, customMixed?: string) => customMixed ?? `${en} | ${ar}`,
      bi: (pair: BiLabel, customMixed?: string) => customMixed ?? `${pair.en} | ${pair.ar}`,
      labelPair: (en: string, ar: string) => ({primary: en, secondary: ar}),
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
  const options: Array<{key: LanguageMode; label: string; title: string}> = [
    {key: 'mixed', label: compact ? 'ثنائي' : mode === 'ar' ? 'ثنائي اللغة' : 'Bilingual', title: mode === 'ar' ? 'ثنائي اللغة (عربي - إنجليزي)' : 'Bilingual Arabic-English'},
    {key: 'en', label: compact ? 'EN' : 'English', title: mode === 'ar' ? 'الإنجليزية' : 'English'},
    {key: 'ar', label: compact ? 'عربي' : 'العربية', title: 'العربية'},
  ];

  return (
    <div
      className={`inline-flex items-center rounded-xl p-0.5 ${
        dark ? 'bg-white/10 border border-white/10' : 'bg-[#F2ECF8]/90 border border-[#51445F]/10'
      }`}
      role="group"
      aria-label={mode === 'ar' ? 'لغة التطبيق' : 'Language mode'}
    >
      {options.map((opt) => {
        const active = mode === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            title={opt.title}
            onClick={() => onChange(opt.key)}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs leading-relaxed font-semibold transition-all ${
              opt.key === 'ar' || (opt.key === 'mixed' && mode === 'ar') ? 'font-arabic tracking-normal' : ''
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
