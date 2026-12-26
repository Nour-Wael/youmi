import type {
  CoverBorderStyle,
  CoverDesign,
  CoverPattern,
  JournalNotebook,
  LanguageMode,
} from '../../types/planner.ts';
import {NOTEBOOK_COVERS} from './GouacheStickers.tsx';

export interface CoverTemplateDef {
  id: string;
  nameEn: string;
  nameAr: string;
  swatch: string;
  ribbon: string;
  build: (title: string, mode: LanguageMode, side: 'front' | 'back') => CoverDesign;
}

export const PASTEL_COVER_PALETTES: Array<{id: string; labelEn: string; labelAr: string; hex: string}> = [
  {id: 'cream', labelEn: 'Warm Cream', labelAr: 'كريمي دافئ', hex: '#FFF8F0'},
  {id: 'blush', labelEn: 'Soft Pink', labelAr: 'وردي ناعم', hex: '#FADCE5'},
  {id: 'rose', labelEn: 'Petal Rose', labelAr: 'وردي هادئ', hex: '#F1C5D0'},
  {id: 'lavender', labelEn: 'Lavender', labelAr: 'لافندر', hex: '#E6DDF7'},
  {id: 'lilac', labelEn: 'Lilac Mist', labelAr: 'أرجواني لطيف', hex: '#D8CCF0'},
  {id: 'blue', labelEn: 'Baby Blue', labelAr: 'أزرق سماوي', hex: '#DCEBF8'},
  {id: 'butter', labelEn: 'Butter Yellow', labelAr: 'أصفر زبدي', hex: '#FCF0C8'},
  {id: 'peach', labelEn: 'Soft Peach', labelAr: 'خوخي ناعم', hex: '#FDE4D3'},
  {id: 'sage', labelEn: 'Sage Green', labelAr: 'أخضر مريمي', hex: '#DCEAD8'},
  {id: 'mint', labelEn: 'Pastel Mint', labelAr: 'نعناعي فاتح', hex: '#D9EFE9'},
  {id: 'linen', labelEn: 'Oat Linen', labelAr: 'كتان دافئ', hex: '#EFE5D6'},
  {id: 'plum', labelEn: 'Twilight Plum', labelAr: 'برقوقي مسائي', hex: '#5B4D6C'},
];

export const COVER_GRADIENTS: Array<{id: string; labelEn: string; labelAr: string; css: string}> = [
  {id: 'none', labelEn: 'Solid', labelAr: 'لون موحّد', css: ''},
  {
    id: 'sunset_blush',
    labelEn: 'Rose Dawn',
    labelAr: 'فجر وردي',
    css: 'linear-gradient(145deg, #FBE2EA 0%, #FFF6EB 52%, #EAE2F8 100%)',
  },
  {
    id: 'lavender_sky',
    labelEn: 'Lavender Sky',
    labelAr: 'سماء اللافندر',
    css: 'linear-gradient(160deg, #E3D8F7 0%, #F4EEFB 50%, #DCEAF8 100%)',
  },
  {
    id: 'butter_glow',
    labelEn: 'Butter Glow',
    labelAr: 'إشراقة زبدية',
    css: 'linear-gradient(155deg, #FEF4CF 0%, #FFF9EF 55%, #FADFE4 100%)',
  },
  {
    id: 'baby_breeze',
    labelEn: 'Baby Breeze',
    labelAr: 'نسيم سماوي',
    css: 'linear-gradient(165deg, #D5E8FA 0%, #EEF6FC 55%, #E7E1F6 100%)',
  },
  {
    id: 'meadow_mist',
    labelEn: 'Meadow Mist',
    labelAr: 'ضباب المرج',
    css: 'linear-gradient(155deg, #DCECD9 0%, #F6FAF3 55%, #FBF0D9 100%)',
  },
  {
    id: 'twilight',
    labelEn: 'Twilight',
    labelAr: 'غسق هادئ',
    css: 'linear-gradient(165deg, #6E5D85 0%, #4E4062 55%, #3D324E 100%)',
  },
];

export const COVER_PATTERNS: Array<{id: CoverPattern; labelEn: string; labelAr: string}> = [
  {id: 'none', labelEn: 'Clean', labelAr: 'بسيط'},
  {id: 'paper', labelEn: 'Paper Grain', labelAr: 'ملمس ورق'},
  {id: 'dots', labelEn: 'Polka Dots', labelAr: 'نقاط لطيفة'},
  {id: 'grid', labelEn: 'Soft Grid', labelAr: 'شبكة ناعمة'},
  {id: 'stripes', labelEn: 'Stripes', labelAr: 'خطوط'},
  {id: 'gingham', labelEn: 'Gingham', labelAr: 'مربعات'},
  {id: 'linen', labelEn: 'Linen', labelAr: 'كتان'},
  {id: 'floral', labelEn: 'Tiny Blooms', labelAr: 'زهور صغيرة'},
  {id: 'stars', labelEn: 'Twinkle Stars', labelAr: 'نجوم'},
  {id: 'hearts', labelEn: 'Mini Hearts', labelAr: 'قلوب'},
];

export const COVER_BORDERS: Array<{id: CoverBorderStyle; labelEn: string; labelAr: string}> = [
  {id: 'none', labelEn: 'None', labelAr: 'بدون'},
  {id: 'thin', labelEn: 'Fine Frame', labelAr: 'إطار رفيع'},
  {id: 'double', labelEn: 'Double Line', labelAr: 'إطار مزدوج'},
  {id: 'stitch', labelEn: 'Stitched', labelAr: 'غرزة يدوية'},
  {id: 'botanical', labelEn: 'Botanical', labelAr: 'زخرفة نباتية'},
  {id: 'scallop', labelEn: 'Dashed Soft', labelAr: 'متقطع ناعم'},
];

export function getCoverPatternCss(pattern: CoverPattern | undefined, isDark = false): string {
  const tint = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(116,96,142,0.14)';
  const blush = isDark ? 'rgba(241,197,208,0.2)' : 'rgba(220,148,167,0.22)';
  switch (pattern) {
    case 'paper':
      return `radial-gradient(${tint} 0.7px, transparent 0.8px) 0 0 / 8px 8px`;
    case 'dots':
      return `radial-gradient(circle, ${tint} 1.8px, transparent 2px) 0 0 / 18px 18px`;
    case 'grid':
      return `linear-gradient(${tint} 1px, transparent 1px) 0 0 / 20px 20px, linear-gradient(90deg, ${tint} 1px, transparent 1px) 0 0 / 20px 20px`;
    case 'stripes':
      return `repeating-linear-gradient(90deg, ${tint} 0 1px, transparent 1px 16px)`;
    case 'gingham':
      return `repeating-linear-gradient(0deg, ${blush} 0 12px, transparent 12px 24px), repeating-linear-gradient(90deg, ${blush} 0 12px, transparent 12px 24px)`;
    case 'linen':
      return `repeating-linear-gradient(0deg, ${tint} 0 1px, transparent 1px 5px), repeating-linear-gradient(90deg, ${tint} 0 1px, transparent 1px 5px)`;
    case 'floral':
      return `radial-gradient(circle at 20% 25%, ${blush} 0 3px, transparent 3.4px) 0 0 / 34px 34px, radial-gradient(circle at 75% 70%, ${tint} 0 2.5px, transparent 3px) 0 0 / 34px 34px`;
    case 'stars':
      return `radial-gradient(circle, rgba(233,196,106,0.48) 1.5px, transparent 2px) 6px 6px / 28px 28px, radial-gradient(circle, ${tint} 1px, transparent 1.6px) 18px 20px / 28px 28px`;
    case 'hearts':
      return `radial-gradient(circle at 30% 35%, ${blush} 0 2.6px, transparent 3px) 0 0 / 26px 26px, radial-gradient(circle at 46% 35%, ${blush} 0 2.6px, transparent 3px) 0 0 / 26px 26px`;
    default:
      return '';
  }
}

function makeUid(prefix: string): string {
  return `cov-${prefix}-${Math.random().toString(36).slice(2, 7)}`;
}

export const COVER_TEMPLATES: CoverTemplateDef[] = [
  {
    id: 'soft-pink',
    nameEn: 'Soft Pink',
    nameAr: 'وردي ناعم',
    swatch: '#FADCE5',
    ribbon: '#D999AE',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#FADCE5',
            gradient: 'linear-gradient(155deg, #FCE7EE 0%, #FFF6F9 100%)',
            pattern: 'dots',
            borderStyle: 'stitch',
            borderColor: '#DCA9B8',
            spineColor: '#DCA9B8',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'heart',
                x: 42,
                y: 42,
                width: 16,
                rotation: 0,
                zIndex: 2,
              },
              {
                id: makeUid('txt'),
                type: 'text',
                x: 16,
                y: 62,
                width: 68,
                rotation: 0,
                zIndex: 3,
                content: mode === 'ar' ? 'صُنع بكل حب وهدوء' : 'Made with calm & love',
                fontFamily: mode === 'ar' ? 'marhey' : 'caveat',
                fontSize: 16,
                color: '#7A4F5F',
                align: 'center',
              },
            ],
          }
        : {
            backgroundColor: '#FADCE5',
            gradient: 'linear-gradient(150deg, #FBD9E5 0%, #FFF4F7 55%, #F2E2F0 100%)',
            pattern: 'hearts',
            borderStyle: 'stitch',
            borderColor: '#DCA9B8',
            spineColor: '#DCA9B8',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'bow',
                x: 38,
                y: 12,
                width: 24,
                rotation: -4,
                zIndex: 3,
              },
              {
                id: makeUid('hd'),
                type: 'heading',
                x: 10,
                y: 36,
                width: 80,
                rotation: 0,
                zIndex: 4,
                content: title || (mode === 'ar' ? 'مذكراتي الوردية' : 'My Soft Journal'),
                fontFamily: mode === 'ar' ? 'marhey' : 'playfair',
                fontSize: 22,
                fontWeight: 700,
                color: '#633F4D',
                align: 'center',
                bgColor: 'rgba(255,253,249,0.9)',
              },
              {
                id: makeUid('txt'),
                type: 'text',
                x: 18,
                y: 64,
                width: 64,
                rotation: 0,
                zIndex: 5,
                content: mode === 'ar' ? 'أيام لطيفة وذكريات جميلة' : 'Sweet days & quiet notes',
                fontFamily: mode === 'ar' ? 'tajawal' : 'caveat',
                fontSize: 15,
                color: '#885B6B',
                align: 'center',
              },
              {
                id: makeUid('stk2'),
                type: 'sticker',
                stickerId: 'sparkles',
                x: 72,
                y: 74,
                width: 16,
                rotation: 10,
                zIndex: 6,
              },
            ],
          },
  },
  {
    id: 'baby-blue',
    nameEn: 'Baby Blue',
    nameAr: 'أزرق سماوي',
    swatch: '#DCEBF8',
    ribbon: '#9BBCE0',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#DCEBF8',
            gradient: 'linear-gradient(160deg, #D5E8FA 0%, #F2F8FD 100%)',
            pattern: 'stars',
            borderStyle: 'double',
            borderColor: '#9DB8D8',
            spineColor: '#9EB8D6',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'cloud',
                x: 34,
                y: 42,
                width: 32,
                rotation: 0,
                zIndex: 2,
              },
            ],
          }
        : {
            backgroundColor: '#DCEBF8',
            gradient: 'linear-gradient(160deg, #D3E6F9 0%, #EFF6FC 55%, #E4E0F5 100%)',
            pattern: 'stars',
            borderStyle: 'double',
            borderColor: '#9DB8D8',
            spineColor: '#9EB8D6',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'cloud',
                x: 10,
                y: 12,
                width: 26,
                rotation: -6,
                zIndex: 2,
              },
              {
                id: makeUid('stk2'),
                type: 'sticker',
                stickerId: 'moon',
                x: 70,
                y: 14,
                width: 16,
                rotation: 8,
                zIndex: 2,
              },
              {
                id: makeUid('hd'),
                type: 'heading',
                x: 12,
                y: 38,
                width: 76,
                rotation: 0,
                zIndex: 4,
                content: title || (mode === 'ar' ? 'سماء أفكاري' : 'Sky Thoughts'),
                fontFamily: mode === 'ar' ? 'marhey' : 'quicksand',
                fontSize: 22,
                fontWeight: 700,
                color: '#3A4D66',
                align: 'center',
                bgColor: 'rgba(255,255,255,0.88)',
              },
              {
                id: makeUid('txt'),
                type: 'text',
                x: 20,
                y: 66,
                width: 60,
                rotation: 0,
                zIndex: 5,
                content: mode === 'ar' ? 'هدوء وسلام داخلي' : 'Calm skies & soft dreams',
                fontFamily: mode === 'ar' ? 'cairo' : 'caveat',
                fontSize: 15,
                color: '#5A7190',
                align: 'center',
              },
            ],
          },
  },
  {
    id: 'lavender-dreams',
    nameEn: 'Lavender Dreams',
    nameAr: 'أحلام اللافندر',
    swatch: '#E6DDF7',
    ribbon: '#A995D1',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#E6DDF7',
            gradient: 'linear-gradient(155deg, #E4DAF7 0%, #F7F2FC 100%)',
            pattern: 'paper',
            borderStyle: 'botanical',
            borderColor: '#A995D1',
            spineColor: '#B8A6DC',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'butterfly',
                x: 39,
                y: 41,
                width: 22,
                rotation: -8,
                zIndex: 2,
              },
            ],
          }
        : {
            backgroundColor: '#E6DDF7',
            gradient: 'linear-gradient(155deg, #E1D5F6 0%, #F7F1FC 55%, #FCE6EE 100%)',
            pattern: 'dots',
            borderStyle: 'botanical',
            borderColor: '#A995D1',
            spineColor: '#B8A6DC',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'butterfly',
                x: 68,
                y: 14,
                width: 19,
                rotation: 12,
                zIndex: 3,
              },
              {
                id: makeUid('hd'),
                type: 'heading',
                x: 10,
                y: 37,
                width: 80,
                rotation: 0,
                zIndex: 4,
                content: title || (mode === 'ar' ? 'أحلام اللافندر' : 'Lavender Dreams'),
                fontFamily: mode === 'ar' ? 'marhey' : 'playfair',
                fontSize: 22,
                fontWeight: 700,
                color: '#4F3F6B',
                align: 'center',
                bgColor: 'rgba(255,253,255,0.9)',
              },
              {
                id: makeUid('stk2'),
                type: 'sticker',
                stickerId: 'bouquet',
                x: 37,
                y: 66,
                width: 26,
                rotation: 0,
                zIndex: 5,
              },
            ],
          },
  },
  {
    id: 'butter-yellow',
    nameEn: 'Butter Yellow',
    nameAr: 'أصفر زبدي',
    swatch: '#FCF0C8',
    ribbon: '#E9C46A',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#FCF0C8',
            gradient: 'linear-gradient(155deg, #FEF4CF 0%, #FFF9EC 100%)',
            pattern: 'linen',
            borderStyle: 'thin',
            borderColor: '#D9BD75',
            spineColor: '#DFC580',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'daisy',
                x: 41,
                y: 41,
                width: 18,
                rotation: 5,
                zIndex: 2,
              },
            ],
          }
        : {
            backgroundColor: '#FCF0C8',
            gradient: 'linear-gradient(155deg, #FDF2CB 0%, #FFF9EC 58%, #FCE9DD 100%)',
            pattern: 'gingham',
            borderStyle: 'thin',
            borderColor: '#D8BC73',
            spineColor: '#DFC580',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'sun',
                x: 40,
                y: 12,
                width: 20,
                rotation: 0,
                zIndex: 3,
              },
              {
                id: makeUid('hd'),
                type: 'heading',
                x: 12,
                y: 38,
                width: 76,
                rotation: 0,
                zIndex: 4,
                content: title || (mode === 'ar' ? 'صباحات مشرقة' : 'Golden Mornings'),
                fontFamily: mode === 'ar' ? 'marhey' : 'nunito',
                fontSize: 22,
                fontWeight: 700,
                color: '#5C4A2B',
                align: 'center',
                bgColor: 'rgba(255,253,245,0.92)',
              },
              {
                id: makeUid('stk2'),
                type: 'sticker',
                stickerId: 'daisy',
                x: 14,
                y: 72,
                width: 18,
                rotation: -10,
                zIndex: 5,
              },
              {
                id: makeUid('stk3'),
                type: 'sticker',
                stickerId: 'coffee',
                x: 68,
                y: 72,
                width: 18,
                rotation: 8,
                zIndex: 5,
              },
            ],
          },
  },
  {
    id: 'floral-garden',
    nameEn: 'Floral Garden',
    nameAr: 'حديقة الزهور',
    swatch: '#E3ECE0',
    ribbon: '#B8CEB2',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#E8F0E5',
            pattern: 'floral',
            borderStyle: 'botanical',
            borderColor: '#9BB596',
            spineColor: '#9FB899',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'leaves',
                x: 38,
                y: 42,
                width: 24,
                rotation: 0,
                zIndex: 2,
              },
            ],
          }
        : {
            backgroundColor: '#E8F0E5',
            textureImage: '/src/assets/images/journal_cover_study_1798052011099.jpg',
            photoFit: 'cover',
            photoOpacity: 0.92,
            borderStyle: 'thin',
            borderColor: 'rgba(255,253,248,0.8)',
            spineColor: '#9FB899',
            elements: [
              {
                id: makeUid('hd'),
                type: 'heading',
                x: 10,
                y: 36,
                width: 80,
                rotation: 0,
                zIndex: 4,
                content: title || (mode === 'ar' ? 'حديقة يومي' : 'Floral Garden'),
                fontFamily: mode === 'ar' ? 'amiri' : 'playfair',
                fontSize: 22,
                fontWeight: 700,
                color: '#3F4E3C',
                align: 'center',
                bgColor: 'rgba(255,253,248,0.92)',
              },
            ],
          },
  },
  {
    id: 'minimalist-cream',
    nameEn: 'Minimalist Cream',
    nameAr: 'كريمي بسيط',
    swatch: '#FFF8F0',
    ribbon: '#C8927B',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#FAF2E6',
            pattern: 'paper',
            borderStyle: 'thin',
            borderColor: '#DECDB7',
            spineColor: '#D6C2AA',
            elements: [
              {
                id: makeUid('txt'),
                type: 'text',
                x: 20,
                y: 80,
                width: 60,
                rotation: 0,
                zIndex: 2,
                content: mode === 'ar' ? 'يومي' : 'YOUMI',
                fontFamily: mode === 'ar' ? 'marhey' : 'quicksand',
                fontSize: 13,
                color: '#A18E77',
                align: 'center',
              },
            ],
          }
        : {
            backgroundColor: '#FAF2E6',
            pattern: 'paper',
            borderStyle: 'thin',
            borderColor: '#DCCAB3',
            spineColor: '#D6C2AA',
            elements: [
              {
                id: makeUid('hd'),
                type: 'heading',
                x: 12,
                y: 38,
                width: 76,
                rotation: 0,
                zIndex: 3,
                content: title || (mode === 'ar' ? 'مذكراتي' : 'My Journal'),
                fontFamily: mode === 'ar' ? 'amiri' : 'lora',
                fontSize: 23,
                fontWeight: 600,
                color: '#51445F',
                align: 'center',
              },
              {
                id: makeUid('txt'),
                type: 'text',
                x: 22,
                y: 53,
                width: 56,
                rotation: 0,
                zIndex: 4,
                content: new Date().getFullYear().toString(),
                fontFamily: 'quicksand',
                fontSize: 13,
                color: '#95826D',
                align: 'center',
              },
            ],
          },
  },
  {
    id: 'cute-scrapbook',
    nameEn: 'Cute Scrapbook',
    nameAr: 'سكراب بوك لطيف',
    swatch: '#F7E7DA',
    ribbon: '#F1C5D0',
    build: (title, mode, side) =>
      side === 'back'
        ? {
            backgroundColor: '#F8EFE3',
            pattern: 'grid',
            borderStyle: 'scallop',
            borderColor: '#D3B8C6',
            spineColor: '#D7BDC8',
            elements: [
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'post_stamp',
                x: 36,
                y: 38,
                width: 26,
                rotation: -6,
                zIndex: 3,
              },
            ],
          }
        : {
            backgroundColor: '#F8EFE3',
            pattern: 'grid',
            borderStyle: 'stitch',
            borderColor: '#CDAFC0',
            spineColor: '#D7BDC8',
            elements: [
              {
                id: makeUid('wsh'),
                type: 'washi',
                patternId: 'gingham_blush',
                x: 8,
                y: 10,
                width: 44,
                height: 6,
                rotation: -12,
                zIndex: 2,
              },
              {
                id: makeUid('wsh2'),
                type: 'washi',
                patternId: 'lavender_dots',
                x: 52,
                y: 80,
                width: 40,
                height: 6,
                rotation: 8,
                zIndex: 2,
              },
              {
                id: makeUid('sticky'),
                type: 'sticky',
                bgColor: '#FFF7DF',
                x: 12,
                y: 32,
                width: 76,
                rotation: -2,
                zIndex: 3,
                content: title || (mode === 'ar' ? 'ذكرياتي الجميلة' : 'Little Memories'),
                fontFamily: mode === 'ar' ? 'marhey' : 'caveat',
                fontSize: 23,
                fontWeight: 700,
                color: '#51445F',
                align: 'center',
              },
              {
                id: makeUid('stk'),
                type: 'sticker',
                stickerId: 'camera',
                x: 16,
                y: 68,
                width: 22,
                rotation: -8,
                zIndex: 5,
              },
              {
                id: makeUid('stk2'),
                type: 'sticker',
                stickerId: 'paperclip',
                x: 72,
                y: 22,
                width: 14,
                rotation: 12,
                zIndex: 6,
              },
              {
                id: makeUid('stk3'),
                type: 'sticker',
                stickerId: 'tulip',
                x: 68,
                y: 60,
                width: 18,
                rotation: 10,
                zIndex: 5,
              },
            ],
          },
  },
  {
    id: 'blank-canvas',
    nameEn: 'Blank Canvas',
    nameAr: 'لوحة فارغة',
    swatch: '#FFFFFF',
    ribbon: '#A995D1',
    build: (_title, _mode, _side) => ({
      backgroundColor: '#FFFDF9',
      pattern: 'none',
      borderStyle: 'none',
      borderColor: '#E5DCD2',
      spineColor: '#D6CCE0',
      elements: [],
    }),
  },
];

export function resolveCoverDesign(
  notebook: JournalNotebook,
  side: 'front' | 'back',
  mode: LanguageMode,
): CoverDesign {
  if (side === 'front' && notebook.frontCover) {
    return notebook.frontCover;
  }
  if (side === 'back' && notebook.backCover) {
    return notebook.backCover;
  }
  const base = NOTEBOOK_COVERS[notebook.coverStyle] ?? NOTEBOOK_COVERS.daily;
  const isDark = notebook.coverStyle === 'ideas';
  if (side === 'back') {
    return {
      backgroundColor: notebook.coverColor || base.bg,
      pattern: 'paper',
      borderStyle: 'thin',
      borderColor: isDark ? 'rgba(255,255,255,0.28)' : 'rgba(130,115,150,0.24)',
      spineColor: base.spine,
      elements: [
        {
          id: `default-back-${notebook.id}`,
          type: 'text',
          x: 20,
          y: 78,
          width: 60,
          rotation: 0,
          zIndex: 2,
          content: mode === 'ar' ? 'يومي' : 'YOUMI',
          fontFamily: mode === 'ar' ? 'marhey' : 'quicksand',
          fontSize: 13,
          color: isDark ? 'rgba(255,248,240,0.75)' : 'rgba(81,68,95,0.58)',
          align: 'center',
        },
      ],
    };
  }
  return {
    backgroundColor: notebook.coverColor || base.bg,
    textureImage: base.image,
    photoFit: 'cover',
    photoOpacity: 0.96,
    borderStyle: 'thin',
    borderColor: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.62)',
    spineColor: base.spine,
    elements: [
      {
        id: `default-title-${notebook.id}`,
        type: 'heading',
        x: 11,
        y: 35,
        width: 78,
        rotation: 0,
        zIndex: 4,
        content: notebook.title,
        fontFamily: mode === 'ar' ? 'marhey' : 'quicksand',
        fontSize: 22,
        fontWeight: 700,
        color: '#51445F',
        align: 'center',
        bgColor: 'rgba(255,253,248,0.92)',
      },
      ...(notebook.description
        ? [
            {
              id: `default-desc-${notebook.id}`,
              type: 'text' as const,
              x: 16,
              y: 59,
              width: 68,
              rotation: 0,
              zIndex: 5,
              content: notebook.description,
              fontFamily: mode === 'ar' ? 'cairo' : 'quicksand',
              fontSize: 12,
              color: '#6F647A',
              align: 'center' as const,
              bgColor: 'rgba(255,253,248,0.84)',
            },
          ]
        : []),
    ],
  };
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export async function compressCoverImageFile(file: File, maxDim = 1100): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error('Please upload a JPEG, PNG, WebP, or GIF image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large. Please choose a file under 10 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        let {width, height} = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
