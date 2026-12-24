import {useLanguage} from '../../lib/i18n.tsx';
import type {NotebookCoverStyle} from '../../types/planner.ts';

export const NOTEBOOK_COVERS: Record<
  NotebookCoverStyle,
  {label: string; image?: string; bg: string; spine: string; text: string; defaultRibbon: string}
> = {
  daily: {
    label: 'Lavender Meadow',
    image: '/src/assets/images/journal_cover_daily_1798052011918.jpg',
    bg: '#F8F1E7',
    spine: '#C9B9DE',
    text: '#51445F',
    defaultRibbon: '#F1C5D0',
  },
  memories: {
    label: 'Blush Blossom',
    image: '/src/assets/images/journal_cover_memories_1798052012297.jpg',
    bg: '#F7E1E6',
    spine: '#DCA9B8',
    text: '#593F4A',
    defaultRibbon: '#A995D1',
  },
  study: {
    label: 'Sage Botanical',
    image: '/src/assets/images/journal_cover_study_1798052011099.jpg',
    bg: '#E3ECE0',
    spine: '#9FB899',
    text: '#3F4E3C',
    defaultRibbon: '#E9C46A',
  },
  travel: {
    label: 'Pastel Horizon',
    image: '/src/assets/images/journal_cover_travel_1798052014207.jpg',
    bg: '#DFE7F2',
    spine: '#A6B6D1',
    text: '#3D485E',
    defaultRibbon: '#F1C5D0',
  },
  ideas: {
    label: 'Twilight Plum',
    bg: '#5B4D6C',
    spine: '#3F344C',
    text: '#FFF8F0',
    defaultRibbon: '#E9C46A',
  },
  gratitude: {
    label: 'Buttercream Linen',
    bg: '#FAF0DA',
    spine: '#D9C398',
    text: '#5A4A33',
    defaultRibbon: '#B8CEB2',
  },
};

export type StickerCategory =
  | 'Flowers & Nature'
  | 'Everyday Objects'
  | 'Weather & Sky'
  | 'Decorative'
  | 'Journal Labels';

export interface StickerDef {
  id: string;
  label: string;
  category: StickerCategory;
  defaultWidth: number;
}

export const STICKER_CATEGORIES: StickerCategory[] = [
  'Flowers & Nature',
  'Everyday Objects',
  'Weather & Sky',
  'Decorative',
  'Journal Labels',
];

export const STICKER_LIBRARY: StickerDef[] = [
  // Flowers & Nature
  {id: 'daisy', label: 'Daisy', category: 'Flowers & Nature', defaultWidth: 16},
  {id: 'tulip', label: 'Tulip', category: 'Flowers & Nature', defaultWidth: 14},
  {id: 'bouquet', label: 'Bouquet', category: 'Flowers & Nature', defaultWidth: 22},
  {id: 'butterfly', label: 'Butterfly', category: 'Flowers & Nature', defaultWidth: 16},
  {id: 'mushroom', label: 'Mushroom', category: 'Flowers & Nature', defaultWidth: 15},
  {id: 'leaves', label: 'Leaves', category: 'Flowers & Nature', defaultWidth: 18},
  {id: 'plant', label: 'Tiny Plant', category: 'Flowers & Nature', defaultWidth: 16},

  // Cute Everyday Objects
  {id: 'coffee', label: 'Coffee Cup', category: 'Everyday Objects', defaultWidth: 16},
  {id: 'book', label: 'Book', category: 'Everyday Objects', defaultWidth: 18},
  {id: 'pen', label: 'Pen', category: 'Everyday Objects', defaultWidth: 18},
  {id: 'headphones', label: 'Headphones', category: 'Everyday Objects', defaultWidth: 17},
  {id: 'camera', label: 'Camera', category: 'Everyday Objects', defaultWidth: 18},
  {id: 'bag', label: 'Little Bag', category: 'Everyday Objects', defaultWidth: 16},
  {id: 'candle', label: 'Candle', category: 'Everyday Objects', defaultWidth: 14},

  // Weather & Sky
  {id: 'sun', label: 'Sun', category: 'Weather & Sky', defaultWidth: 17},
  {id: 'moon', label: 'Moon', category: 'Weather & Sky', defaultWidth: 15},
  {id: 'stars', label: 'Stars', category: 'Weather & Sky', defaultWidth: 16},
  {id: 'cloud', label: 'Cloud', category: 'Weather & Sky', defaultWidth: 20},
  {id: 'rainbow', label: 'Rainbow', category: 'Weather & Sky', defaultWidth: 22},
  {id: 'raindrops', label: 'Rain Drops', category: 'Weather & Sky', defaultWidth: 16},

  // Decorative Stickers
  {id: 'heart', label: 'Heart', category: 'Decorative', defaultWidth: 13},
  {id: 'bow', label: 'Ribbon Bow', category: 'Decorative', defaultWidth: 18},
  {id: 'sparkles', label: 'Sparkles', category: 'Decorative', defaultWidth: 15},
  {id: 'washi_stamp', label: 'Tape Heart', category: 'Decorative', defaultWidth: 20},
  {id: 'paperclip', label: 'Paper Clip', category: 'Decorative', defaultWidth: 12},
  {id: 'tag_label', label: 'Mini Tag', category: 'Decorative', defaultWidth: 18},
  {id: 'post_stamp', label: 'Cute Stamp', category: 'Decorative', defaultWidth: 17},

  // Journal Labels
  {id: 'lbl_today', label: 'Today', category: 'Journal Labels', defaultWidth: 22},
  {id: 'lbl_memories', label: 'Memories', category: 'Journal Labels', defaultWidth: 26},
  {id: 'lbl_important', label: 'Important', category: 'Journal Labels', defaultWidth: 26},
  {id: 'lbl_remember', label: 'To remember', category: 'Journal Labels', defaultWidth: 29},
  {id: 'lbl_favorite', label: 'My favorite', category: 'Journal Labels', defaultWidth: 28},
  {id: 'lbl_moments', label: 'Little moments', category: 'Journal Labels', defaultWidth: 32},
];

export const WASHI_PATTERNS: Array<{id: string; label: string; cssBackground: string; borderColor: string}> = [
  {
    id: 'gingham_blush',
    label: 'Blush Gingham',
    cssBackground:
      'repeating-linear-gradient(45deg, rgba(241,197,208,0.72) 0 6px, rgba(255,248,240,0.62) 6px 12px), repeating-linear-gradient(-45deg, rgba(241,197,208,0.5) 0 6px, transparent 6px 12px)',
    borderColor: 'rgba(219,165,179,0.5)',
  },
  {
    id: 'lavender_dots',
    label: 'Lavender Dots',
    cssBackground:
      'radial-gradient(circle, rgba(142,118,192,0.55) 2.2px, transparent 2.4px) 0 0 / 12px 12px, rgba(234,227,246,0.88)',
    borderColor: 'rgba(169,149,209,0.5)',
  },
  {
    id: 'sage_stripes',
    label: 'Sage Stripes',
    cssBackground:
      'repeating-linear-gradient(90deg, rgba(184,206,178,0.86) 0 7px, rgba(244,249,242,0.84) 7px 14px)',
    borderColor: 'rgba(136,169,129,0.45)',
  },
  {
    id: 'butter_plaid',
    label: 'Warm Butter',
    cssBackground:
      'repeating-linear-gradient(0deg, rgba(233,196,106,0.45) 0 2px, transparent 2px 10px), repeating-linear-gradient(90deg, rgba(233,196,106,0.35) 0 2px, rgba(255,244,218,0.86) 2px 10px)',
    borderColor: 'rgba(212,175,92,0.4)',
  },
  {
    id: 'sky_stars',
    label: 'Starry Dusk',
    cssBackground:
      'radial-gradient(circle, rgba(255,245,214,0.95) 1.5px, transparent 2px) 4px 5px / 16px 16px, rgba(169,164,209,0.78)',
    borderColor: 'rgba(130,124,173,0.4)',
  },
  {
    id: 'peach_diagonal',
    label: 'Peach Ribbon',
    cssBackground:
      'repeating-linear-gradient(-45deg, rgba(244,203,182,0.82) 0 5px, rgba(255,244,237,0.82) 5px 10px)',
    borderColor: 'rgba(222,168,144,0.45)',
  },
];

export const STICKY_COLORS = [
  {name: 'Cream', bg: '#FDF3D7', ink: '#5A4A36'},
  {name: 'Blush', bg: '#FBE3E9', ink: '#60404B'},
  {name: 'Lavender', bg: '#EAE3F6', ink: '#4C3F5E'},
  {name: 'Sage', bg: '#E3EEE0', ink: '#3F523C'},
  {name: 'Sky', bg: '#E2EDF7', ink: '#3C4D61'},
];

const LABEL_MAP: Record<string, {text: string; textAr: string; bg: string; border: string; ink: string}> = {
  lbl_today: {text: 'Today', textAr: 'اليوم', bg: '#EAE3F6', border: '#B9A6D9', ink: '#51445F'},
  lbl_memories: {text: 'Memories', textAr: 'ذكريات', bg: '#FAE4EA', border: '#E4AEC0', ink: '#6B4251'},
  lbl_important: {text: 'Important', textAr: 'مهم', bg: '#FCEAD2', border: '#E5BF8D', ink: '#6B4E2D'},
  lbl_remember: {text: 'To remember', textAr: 'للذكرى', bg: '#E4EFE1', border: '#A9C4A1', ink: '#3F563B'},
  lbl_favorite: {text: 'My favorite', textAr: 'المفضلة', bg: '#FDE6EE', border: '#E6B2C6', ink: '#6E3F52'},
  lbl_moments: {text: 'Little moments', textAr: 'لحظات جميلة', bg: '#E8ECF7', border: '#B3C0DE', ink: '#404D69'},
};

export function GouacheSticker({id, className = 'w-full h-full'}: {id: string; className?: string}) {
  const {mode} = useLanguage();
  const lbl = LABEL_MAP[id];
  if (lbl) {
    return (
      <div
        className="flex h-full w-full items-center justify-center rounded-xl border px-3 py-1.5 shadow-[0_3px_10px_-4px_rgba(81,68,95,0.22)]"
        style={{
          backgroundColor: lbl.bg,
          borderColor: lbl.border,
          color: lbl.ink,
          borderStyle: 'dashed',
        }}
      >
        <span className={`${mode === 'ar' ? 'font-arabic text-xs' : 'font-hand text-[1.15rem]'} whitespace-nowrap font-semibold leading-none`}>
          {mode === 'ar' ? lbl.textAr : lbl.text}
        </span>
      </div>
    );
  }

  return (
    <svg viewBox="0 0 100 100" fill="none" className={`${className} drop-shadow-[0_3px_5px_rgba(81,68,95,0.14)]`} aria-hidden="true">
      {/* White die-cut sticker halo stroke applied gently inside individual art */}
      {id === 'daisy' && (
        <g>
          <path d="M50 56 Q49 78 52 91" stroke="#8EB185" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="42" cy="76" rx="10" ry="4.5" transform="rotate(-26 42 76)" fill="#A9C8A1" />
          <g transform="translate(50 42)">
            {Array.from({length: 9}).map((_, i) => (
              <ellipse key={i} cx="0" cy="-19" rx="7.5" ry="15" fill="#FFFDF8" stroke="#E8DFD3" strokeWidth="1.5" transform={`rotate(${i * 40})`} />
            ))}
            <circle cx="0" cy="0" r="10.5" fill="#F0C975" />
            <circle cx="-3" cy="-3" r="2.2" fill="#FFF4D2" opacity="0.8" />
          </g>
        </g>
      )}

      {id === 'tulip' && (
        <g>
          <path d="M50 56 Q50 76 50 92" stroke="#8EB185" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M50 86 Q32 76 28 58 Q42 66 50 79" fill="#A9C8A1" />
          <path d="M50 84 Q66 74 70 60 Q58 67 50 78" fill="#8FB187" />
          <path d="M30 28 C27 52 38 60 50 60 C62 60 73 52 70 28 C62 36 57 22 50 14 C43 22 38 36 30 28 Z" fill="#F1C5D0" stroke="#DFABB9" strokeWidth="1.5" />
          <path d="M50 14 C57 28 59 46 50 60 C41 46 43 28 50 14 Z" fill="#F9DDE4" opacity="0.6" />
        </g>
      )}

      {id === 'bouquet' && (
        <g>
          <path d="M34 52 L50 86 L66 52 Z" fill="#F5E6D3" stroke="#DAC3A7" strokeWidth="2" strokeLinejoin="round" />
          <path d="M38 66 Q50 72 62 66" stroke="#A995D1" strokeWidth="5" strokeLinecap="round" />
          <circle cx="50" cy="70" r="4" fill="#A995D1" />
          {/* Stems + blooms */}
          <circle cx="38" cy="39" r="10" fill="#A995D1" opacity="0.88" />
          <circle cx="62" cy="38" r="10" fill="#F1C5D0" />
          <circle cx="50" cy="28" r="11" fill="#FFFDF8" stroke="#E8DFD3" strokeWidth="1.5" />
          <circle cx="50" cy="28" r="4.5" fill="#F0C975" />
          <circle cx="44" cy="48" r="7" fill="#B8CEB2" />
          <circle cx="57" cy="47" r="6.5" fill="#E9C46A" opacity="0.85" />
          <ellipse cx="29" cy="47" rx="8" ry="4" transform="rotate(-35 29 47)" fill="#9BBF94" />
          <ellipse cx="71" cy="46" rx="8" ry="4" transform="rotate(35 71 46)" fill="#9BBF94" />
        </g>
      )}

      {id === 'butterfly' && (
        <g transform="translate(50 52) rotate(-10)">
          <path d="M-2 -4 C-18 -28 -44 -20 -36 -2 C-32 10 -12 8 -2 2 Z" fill="#F1C5D0" />
          <path d="M2 -4 C18 -28 44 -20 36 -2 C32 10 12 8 2 2 Z" fill="#F1C5D0" />
          <path d="M-2 2 C-24 6 -30 28 -14 30 C-4 30 0 14 -2 2 Z" fill="#EAE3F6" />
          <path d="M2 2 C24 6 30 28 14 30 C4 30 0 14 2 2 Z" fill="#EAE3F6" />
          <circle cx="-22" cy="-7" r="4" fill="#FFF8F0" opacity="0.7" />
          <circle cx="22" cy="-7" r="4" fill="#FFF8F0" opacity="0.7" />
          <ellipse cx="0" cy="4" rx="3.4" ry="18" fill="#6F5C7E" />
          <path d="M-1 -12 Q-8 -22 -12 -24" stroke="#6F5C7E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M1 -12 Q8 -22 12 -24" stroke="#6F5C7E" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {id === 'mushroom' && (
        <g>
          <path d="M40 54 C38 72 34 80 38 86 L62 86 C66 80 62 72 60 54 Z" fill="#FBF2E6" stroke="#DFD0BE" strokeWidth="1.5" />
          <path d="M18 54 C18 26 82 26 82 54 C82 58 18 58 18 54 Z" fill="#E6A6B5" />
          <ellipse cx="36" cy="40" rx="6" ry="4.5" fill="#FFF8F0" opacity="0.9" />
          <ellipse cx="58" cy="36" rx="5" ry="4" fill="#FFF8F0" opacity="0.9" />
          <ellipse cx="66" cy="47" rx="3.5" ry="2.8" fill="#FFF8F0" opacity="0.85" />
          <ellipse cx="46" cy="49" rx="3" ry="2.4" fill="#FFF8F0" opacity="0.85" />
          <path d="M28 86 Q50 82 72 86" stroke="#B8CEB2" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}

      {id === 'leaves' && (
        <g>
          <path d="M20 82 Q52 54 78 20" stroke="#7E9E77" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="37" cy="56" rx="14" ry="8" transform="rotate(-55 37 56)" fill="#B8CEB2" />
          <ellipse cx="56" cy="63" rx="14" ry="7.5" transform="rotate(14 56 63)" fill="#9EC197" />
          <ellipse cx="52" cy="38" rx="13" ry="7" transform="rotate(-65 52 38)" fill="#A9C8A2" />
          <ellipse cx="69" cy="43" rx="12" ry="6.5" transform="rotate(8 69 43)" fill="#B8CEB2" />
          <ellipse cx="76" cy="24" rx="11" ry="6" transform="rotate(-40 76 24)" fill="#C6DCBE" />
        </g>
      )}

      {id === 'plant' && (
        <g>
          <path d="M32 62 L68 62 L62 88 Q61 91 57 91 L43 91 Q39 91 38 88 Z" fill="#E3B398" />
          <rect x="29" y="56" width="42" height="9" rx="4" fill="#D59E80" />
          <path d="M50 56 Q50 38 34 28" stroke="#7E9E77" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 56 Q50 36 66 26" stroke="#7E9E77" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 56 Q50 32 50 18" stroke="#7E9E77" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="31" cy="30" rx="11" ry="6.5" transform="rotate(-24 31 30)" fill="#B8CEB2" />
          <ellipse cx="69" cy="28" rx="11" ry="6.5" transform="rotate(24 69 28)" fill="#9DC095" />
          <ellipse cx="50" cy="20" rx="7" ry="12" fill="#B8CEB2" />
        </g>
      )}

      {id === 'coffee' && (
        <g>
          <ellipse cx="50" cy="83" rx="34" ry="7" fill="#EAE3F6" opacity="0.9" />
          <path d="M68 48 C82 48 82 68 66 68" stroke="#F1C5D0" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M26 42 L70 42 L66 76 Q65 82 58 82 L38 82 Q31 82 30 76 Z" fill="#FFFDF8" stroke="#E5D7C8" strokeWidth="2" />
          <ellipse cx="48" cy="42" rx="22" ry="6" fill="#C9A286" />
          <circle cx="48" cy="61" r="4.5" fill="#F1C5D0" />
          <path d="M40 30 Q36 22 41 14" stroke="#C6BACD" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
          <path d="M53 28 Q49 20 54 12" stroke="#C6BACD" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
        </g>
      )}

      {id === 'book' && (
        <g transform="rotate(-6 50 50)">
          <rect x="18" y="28" width="64" height="46" rx="6" fill="#EAE3F6" stroke="#BAA7D8" strokeWidth="2" />
          <path d="M50 28 L50 74" stroke="#BAA7D8" strokeWidth="2" />
          <path d="M23 33 Q36 29 48 34 L48 69 Q36 65 23 69 Z" fill="#FFFDF8" />
          <path d="M77 33 Q64 29 52 34 L52 69 Q64 65 77 69 Z" fill="#FFFDF8" />
          <path d="M29 43 H42 M29 50 H41 M29 57 H38 M58 43 H71 M58 50 H70" stroke="#C7BED0" strokeWidth="2" strokeLinecap="round" />
          <path d="M62 28 V42 L66 38 L70 42 V28 Z" fill="#F1C5D0" />
        </g>
      )}

      {id === 'pen' && (
        <g transform="rotate(-38 50 50)">
          <rect x="16" y="42" width="58" height="16" rx="4" fill="#A995D1" />
          <rect x="64" y="42" width="12" height="16" fill="#F1C5D0" />
          <path d="M76 42 L91 50 L76 58 Z" fill="#F5E6D3" />
          <path d="M86 47.4 L91 50 L86 52.6 Z" fill="#51445F" />
          <rect x="28" y="42" width="6" height="16" fill="#FFF8F0" opacity="0.55" />
        </g>
      )}

      {id === 'headphones' && (
        <g>
          <path d="M24 58 C24 22 76 22 76 58" stroke="#A995D1" strokeWidth="8" strokeLinecap="round" fill="none" />
          <rect x="16" y="50" width="18" height="30" rx="9" fill="#F1C5D0" stroke="#D9A0B0" strokeWidth="2" />
          <rect x="66" y="50" width="18" height="30" rx="9" fill="#F1C5D0" stroke="#D9A0B0" strokeWidth="2" />
          <rect x="29" y="54" width="6" height="22" rx="3" fill="#FFF8F0" opacity="0.7" />
          <rect x="65" y="54" width="6" height="22" rx="3" fill="#FFF8F0" opacity="0.7" />
        </g>
      )}

      {id === 'camera' && (
        <g>
          <rect x="36" y="24" width="24" height="12" rx="4" fill="#D5C8E6" />
          <rect x="16" y="32" width="68" height="48" rx="12" fill="#EAE3F6" stroke="#BAA7D8" strokeWidth="2" />
          <circle cx="50" cy="56" r="18" fill="#FFFDF8" stroke="#BAA7D8" strokeWidth="2" />
          <circle cx="50" cy="56" r="12" fill="#8C7DA4" />
          <circle cx="46" cy="52" r="3.5" fill="#FFFDF8" opacity="0.75" />
          <circle cx="72" cy="42" r="4.5" fill="#F1C5D0" />
        </g>
      )}

      {id === 'bag' && (
        <g>
          <path d="M36 42 C36 22 64 22 64 42" stroke="#D69FAD" strokeWidth="5" fill="none" strokeLinecap="round" />
          <rect x="22" y="40" width="56" height="42" rx="10" fill="#F1C5D0" stroke="#DCA4B4" strokeWidth="2" />
          <rect x="22" y="40" width="56" height="16" rx="8" fill="#F7D7DF" />
          <circle cx="50" cy="56" r="5" fill="#E9C46A" />
        </g>
      )}

      {id === 'candle' && (
        <g>
          <ellipse cx="50" cy="24" rx="7" ry="12" fill="#F6D58D" />
          <ellipse cx="50" cy="27" rx="3.5" ry="6" fill="#FFF8E2" />
          <path d="M50 36 V42" stroke="#6E5649" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="30" y="42" width="40" height="44" rx="8" fill="#FDF2E6" stroke="#E2D0BF" strokeWidth="2" />
          <path d="M30 48 Q40 58 46 49 T62 52 T70 46" fill="#F7E4CF" />
          <rect x="38" y="64" width="24" height="12" rx="4" fill="#EAE3F6" />
        </g>
      )}

      {id === 'sun' && (
        <g transform="translate(50 50)">
          {Array.from({length: 10}).map((_, i) => (
            <line key={i} x1="0" y1="-31" x2="0" y2="-40" stroke="#EFC674" strokeWidth="4.5" strokeLinecap="round" transform={`rotate(${i * 36})`} />
          ))}
          <circle cx="0" cy="0" r="24" fill="#F6D992" />
          <circle cx="-7" cy="4" r="3.5" fill="#F1B8B8" opacity="0.55" />
          <circle cx="7" cy="4" r="3.5" fill="#F1B8B8" opacity="0.55" />
          <path d="M-5 5 Q0 10 5 5" stroke="#7A5F49" strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="-7" cy="-2" r="2" fill="#7A5F49" />
          <circle cx="7" cy="-2" r="2" fill="#7A5F49" />
        </g>
      )}

      {id === 'moon' && (
        <g>
          <path d="M62 18 C36 22 24 54 44 74 C56 86 74 82 82 72 C62 76 46 60 48 40 C50 28 56 22 62 18 Z" fill="#F3DA99" stroke="#DFC076" strokeWidth="1.5" />
          <circle cx="68" cy="30" r="3" fill="#EAE3F6" />
          <circle cx="78" cy="46" r="2.2" fill="#F1C5D0" />
          <circle cx="24" cy="30" r="2.5" fill="#E9C46A" />
        </g>
      )}

      {id === 'stars' && (
        <g>
          <path d="M36 18 L40 34 L56 38 L40 42 L36 58 L32 42 L16 38 L32 34 Z" fill="#F2D07D" />
          <path d="M68 46 L71 57 L82 60 L71 63 L68 74 L65 63 L54 60 L65 57 Z" fill="#A995D1" opacity="0.85" />
          <circle cx="68" cy="24" r="5" fill="#F1C5D0" />
          <circle cx="30" cy="72" r="4" fill="#B8CEB2" />
        </g>
      )}

      {id === 'cloud' && (
        <g>
          <path d="M24 68 H76 C88 68 88 50 75 49 C74 34 54 28 44 39 C34 36 24 44 24 53 C14 55 15 68 24 68 Z" fill="#FFFFFF" stroke="#DFD7E6" strokeWidth="2.5" />
          <circle cx="40" cy="56" r="3" fill="#F1C5D0" opacity="0.55" />
          <circle cx="60" cy="56" r="3" fill="#F1C5D0" opacity="0.55" />
        </g>
      )}

      {id === 'rainbow' && (
        <g>
          <path d="M16 74 A34 34 0 0 1 84 74" stroke="#F1C5D0" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M24 74 A26 26 0 0 1 76 74" stroke="#F3DC9B" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M32 74 A18 18 0 0 1 68 74" stroke="#B8CEB2" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M40 74 A10 10 0 0 1 60 74" stroke="#B9A6DC" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="18" cy="74" r="8" fill="#FFFDF8" />
          <circle cx="82" cy="74" r="8" fill="#FFFDF8" />
        </g>
      )}

      {id === 'raindrops' && (
        <g>
          <path d="M32 22 C32 22 20 40 20 49 A12 12 0 0 0 44 49 C44 40 32 22 32 22 Z" fill="#AFCBE6" />
          <path d="M64 34 C64 34 54 48 54 55 A10 10 0 0 0 74 55 C74 48 64 34 64 34 Z" fill="#C4D8EE" />
          <path d="M46 60 C46 60 39 70 39 76 A7 7 0 0 0 53 76 C53 70 46 60 46 60 Z" fill="#9BBCE0" />
        </g>
      )}

      {id === 'heart' && (
        <path d="M50 82 C50 82 16 60 16 36 C16 22 28 16 38 22 C44 26 48 31 50 35 C52 31 56 26 62 22 C72 16 84 22 84 36 C84 60 50 82 50 82 Z" fill="#F1C5D0" stroke="#DFABB9" strokeWidth="2" />
      )}

      {id === 'bow' && (
        <g>
          <path d="M46 48 C30 22 10 26 14 48 C18 66 36 58 46 50 Z" fill="#F1C5D0" stroke="#D9A1B0" strokeWidth="1.5" />
          <path d="M54 48 C70 22 90 26 86 48 C82 66 64 58 54 50 Z" fill="#F1C5D0" stroke="#D9A1B0" strokeWidth="1.5" />
          <path d="M46 52 L28 84 L39 78 L46 86 L49 54 Z" fill="#EAC0CC" />
          <path d="M54 52 L72 84 L61 78 L54 86 L51 54 Z" fill="#EAC0CC" />
          <circle cx="50" cy="49" r="9" fill="#E3AAB9" />
        </g>
      )}

      {id === 'sparkles' && (
        <g>
          <path d="M50 14 L56 42 L84 48 L56 54 L50 82 L44 54 L16 48 L44 42 Z" fill="#F3D68A" />
          <path d="M26 22 L28 30 L36 32 L28 34 L26 42 L24 34 L16 32 L24 30 Z" fill="#F1C5D0" />
          <path d="M76 62 L78 70 L86 72 L78 74 L76 82 L74 74 L66 72 L74 70 Z" fill="#A995D1" />
        </g>
      )}

      {id === 'washi_stamp' && (
        <g transform="rotate(-8 50 50)">
          <rect x="12" y="34" width="76" height="32" fill="#EAE3F6" opacity="0.92" />
          <circle cx="30" cy="50" r="6" fill="#F1C5D0" />
          <circle cx="50" cy="50" r="6" fill="#B8CEB2" />
          <circle cx="70" cy="50" r="6" fill="#F3D68A" />
        </g>
      )}

      {id === 'paperclip' && (
        <path
          d="M64 30 V66 A14 14 0 0 1 36 66 V28 A10 10 0 0 1 56 28 V62 A6 6 0 0 1 44 62 V34"
          stroke="#9E94AA"
          strokeWidth="5.5"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {id === 'tag_label' && (
        <g transform="rotate(-8 50 50)">
          <path d="M18 32 H68 L84 50 L68 68 H18 Z" fill="#FAF0DA" stroke="#DAC59A" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="70" cy="50" r="4" fill="#FFF8F0" stroke="#DAC59A" strokeWidth="2" />
          <path d="M28 45 H56 M28 55 H48" stroke="#9C8767" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {id === 'post_stamp' && (
        <g transform="rotate(6 50 50)">
          <rect x="20" y="16" width="60" height="68" rx="4" fill="#FFFDF8" stroke="#D5C8DC" strokeWidth="4" strokeDasharray="6 5" />
          <rect x="27" y="23" width="46" height="54" fill="#FAE7EC" />
          <path d="M50 62 C50 62 34 51 34 40 C34 34 40 31 45 34 C47.5 35.5 49 38 50 40 C51 38 52.5 35.5 55 34 C60 31 66 34 66 40 C66 51 50 62 50 62 Z" fill="#DC94A7" />
        </g>
      )}
    </svg>
  );
}
