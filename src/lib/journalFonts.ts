export type JournalFontGroup = 'arabic' | 'english';

export interface JournalFontOption {
  key: string;
  label: string;
  labelAr?: string;
  group: JournalFontGroup;
  cssFamily: string;
  styleTag: string;
  optionalLocal?: boolean;
}

export const ARABIC_PREVIEW_SAMPLE = 'صباح جميل وبداية جديدة';
export const ENGLISH_PREVIEW_SAMPLE = 'A little moment worth remembering.';

export const JOURNAL_FONTS: JournalFontOption[] = [
  // Arabic fonts
  {
    key: 'marhey',
    label: 'Marhey',
    labelAr: 'مرحي',
    group: 'arabic',
    cssFamily: '"Marhey", "Quicksand", sans-serif',
    styleTag: 'Default',
  },
  {
    key: 'noto_arabic',
    label: 'Noto Sans Arabic',
    labelAr: 'نوتو سانس عربي',
    group: 'arabic',
    cssFamily: '"Noto Sans Arabic", "Quicksand", sans-serif',
    styleTag: 'Clean',
  },
  {
    key: 'tajawal',
    label: 'Tajawal',
    labelAr: 'تجوّل',
    group: 'arabic',
    cssFamily: '"Tajawal", "Quicksand", sans-serif',
    styleTag: 'Soft',
  },
  {
    key: 'cairo',
    label: 'Cairo',
    labelAr: 'كايرو',
    group: 'arabic',
    cssFamily: '"Cairo", "Quicksand", sans-serif',
    styleTag: 'Modern',
  },
  {
    key: 'amiri',
    label: 'Amiri',
    labelAr: 'أميري',
    group: 'arabic',
    cssFamily: '"Amiri", Georgia, serif',
    styleTag: 'Classic',
  },
  {
    key: 'aref_ruqaa',
    label: 'Aref Ruqaa',
    labelAr: 'عارف رقعة',
    group: 'arabic',
    cssFamily: '"Aref Ruqaa", "Amiri", serif',
    styleTag: 'Script',
  },
  {
    key: 'thmanyah',
    label: 'Thmanyah',
    labelAr: 'ثمانية',
    group: 'arabic',
    cssFamily: '"Thmanyah", "Tajawal", "Noto Sans Arabic", sans-serif',
    styleTag: 'Local',
    optionalLocal: true,
  },
  // English fonts
  {
    key: 'quicksand',
    label: 'Quicksand',
    group: 'english',
    cssFamily: '"Quicksand", "Marhey", sans-serif',
    styleTag: 'Rounded',
  },
  {
    key: 'caveat',
    label: 'Caveat',
    group: 'english',
    cssFamily: '"Caveat", "Aref Ruqaa", cursive',
    styleTag: 'Script',
  },
  {
    key: 'playfair',
    label: 'Playfair Display',
    group: 'english',
    cssFamily: '"Playfair Display", "Amiri", Georgia, serif',
    styleTag: 'Editorial',
  },
  {
    key: 'lora',
    label: 'Lora',
    group: 'english',
    cssFamily: '"Lora", "Amiri", Georgia, serif',
    styleTag: 'Book',
  },
  {
    key: 'nunito',
    label: 'Nunito',
    group: 'english',
    cssFamily: '"Nunito", "Marhey", sans-serif',
    styleTag: 'Cozy',
  },
  {
    key: 'kalam',
    label: 'Kalam',
    group: 'english',
    cssFamily: '"Kalam", "Aref Ruqaa", cursive',
    styleTag: 'Hand',
  },
];

const LEGACY_FONT_MAP: Record<string, string> = {
  sans: 'quicksand',
  hand: 'caveat',
  serif: 'lora',
};

export function normalizeFontKey(raw?: string): string {
  if (!raw) return 'quicksand';
  return LEGACY_FONT_MAP[raw] ?? raw;
}

export function resolveFontFamilyCss(raw?: string): string {
  const key = normalizeFontKey(raw);
  const found = JOURNAL_FONTS.find((f) => f.key === key);
  return found ? found.cssFamily : '"Quicksand", "Marhey", sans-serif';
}

export function getFontOption(raw?: string): JournalFontOption {
  const key = normalizeFontKey(raw);
  return JOURNAL_FONTS.find((f) => f.key === key) ?? JOURNAL_FONTS.find((f) => f.key === 'quicksand')!;
}

export function isArabicText(text?: string): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

/** Checks dynamically via document.fonts whether optional local Thmanyah files are loaded. */
export function isThmanyahLoaded(): boolean {
  if (typeof document === 'undefined' || !('fonts' in document)) return false;
  for (const face of document.fonts) {
    const family = face.family.replace(/['"]/g, '').trim().toLowerCase();
    if (family === 'thmanyah' && face.status === 'loaded') {
      return true;
    }
  }
  return false;
}

export interface TypographyPreset {
  id: string;
  label: string;
  labelAr: string;
  description: string;
  headingFont: string;
  bodyFont: string;
  headingSize: number;
  bodySize: number;
  lineHeight: number;
  letterSpacing: number;
  color: string;
  textDir?: 'auto' | 'rtl' | 'ltr';
}

export const TYPOGRAPHY_PRESETS: TypographyPreset[] = [
  {
    id: 'soft_minimal',
    label: 'Soft & Minimal',
    labelAr: 'ناعم وبسيط',
    description: 'Rounded calm sans for effortless daily pages',
    headingFont: 'quicksand',
    bodyFont: 'noto_arabic',
    headingSize: 24,
    bodySize: 13.5,
    lineHeight: 1.65,
    letterSpacing: 0,
    color: '#51445F',
    textDir: 'auto',
  },
  {
    id: 'cute_handwritten',
    label: 'Cute Handwritten',
    labelAr: 'خط يدوي لطيف',
    description: 'Playful diary script with airy spacing',
    headingFont: 'caveat',
    bodyFont: 'kalam',
    headingSize: 31,
    bodySize: 15,
    lineHeight: 1.55,
    letterSpacing: 0.2,
    color: '#5B4558',
    textDir: 'auto',
  },
  {
    id: 'elegant_diary',
    label: 'Elegant Diary',
    labelAr: 'مذكرات أنيقة',
    description: 'Refined editorial serif pairing',
    headingFont: 'playfair',
    bodyFont: 'lora',
    headingSize: 26,
    bodySize: 13.5,
    lineHeight: 1.75,
    letterSpacing: 0.1,
    color: '#463A53',
    textDir: 'auto',
  },
  {
    id: 'classic_book',
    label: 'Classic Book',
    labelAr: 'كتاب كلاسيكي',
    description: 'Timeless book typography for reflections',
    headingFont: 'lora',
    bodyFont: 'amiri',
    headingSize: 24,
    bodySize: 15,
    lineHeight: 1.85,
    letterSpacing: 0,
    color: '#443832',
    textDir: 'auto',
  },
  {
    id: 'cozy_notes',
    label: 'Cozy Notes',
    labelAr: 'ملاحظات دافئة',
    description: 'Warm rounded pairing for lists & quick notes',
    headingFont: 'nunito',
    bodyFont: 'tajawal',
    headingSize: 23,
    bodySize: 14,
    lineHeight: 1.6,
    letterSpacing: 0,
    color: '#4E4456',
    textDir: 'auto',
  },
  {
    id: 'arabic_editorial',
    label: 'Arabic Editorial',
    labelAr: 'تحرير عربي',
    description: 'Calligraphic Arabic heading with Cairo body',
    headingFont: 'aref_ruqaa',
    bodyFont: 'cairo',
    headingSize: 30,
    bodySize: 14,
    lineHeight: 1.85,
    letterSpacing: 0,
    color: '#4B3E5E',
    textDir: 'rtl',
  },
];
