import type {PageBorderStyle, PaperStyle, PaperTint, ScrapbookElement} from '../../types/planner.ts';

export interface JournalTemplate {
  id: string;
  name: string;
  description: string;
  paperStyle: PaperStyle;
  paperTint: PaperTint;
  borderStyle: PageBorderStyle;
  build: (dateStr: string) => ScrapbookElement[];
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export const JOURNAL_TEMPLATES: JournalTemplate[] = [
  {
    id: 'daily',
    name: 'Daily Journal',
    description: 'Date, mood, memories & notes',
    paperStyle: 'lined',
    paperTint: 'cream',
    borderStyle: 'botanical',
    build: (dateStr) => [
      {id: uid('w'), type: 'washi', x: 6, y: 2.5, width: 26, height: 4.8, rotation: -3, zIndex: 2, patternId: 'lavender_dots'},
      {id: uid('s'), type: 'sticker', x: 76, y: 3, width: 16, rotation: 8, zIndex: 4, stickerId: 'daisy'},
      {id: uid('l'), type: 'label', x: 8, y: 8.5, width: 24, height: 6, rotation: -1, zIndex: 3, stickerId: 'lbl_today'},
      {id: uid('h'), type: 'heading', x: 8, y: 15, width: 70, rotation: 0, zIndex: 3, content: 'A gentle page for today', fontFamily: 'hand', fontSize: 28, color: '#51445F', align: 'left'},
      {id: uid('t'), type: 'text', x: 8, y: 23, width: 52, rotation: 0, zIndex: 3, content: `${dateStr} · Mood: Calm & hopeful`, fontFamily: 'sans', fontSize: 12, color: '#85818D', align: 'left'},
      {id: uid('t'), type: 'text', x: 8, y: 30, width: 84, rotation: 0, zIndex: 3, content: 'Morning highlights & quiet moments...\nWrite how the day felt, what made you smile, and what you want to carry forward.', fontFamily: 'sans', fontSize: 14, color: '#51445F', align: 'left'},
      {id: uid('n'), type: 'sticky', x: 54, y: 63, width: 38, height: 22, rotation: 2.5, zIndex: 5, content: 'Little note to self:\nTake it slowly and celebrate the small wins.', fontFamily: 'hand', fontSize: 18, color: '#51445F', bgColor: '#FBE3E9'},
      {id: uid('s'), type: 'sticker', x: 10, y: 74, width: 16, rotation: -6, zIndex: 4, stickerId: 'coffee'},
    ],
  },
  {
    id: 'gratitude',
    name: 'Gratitude Journal',
    description: 'Three things I’m grateful for',
    paperStyle: 'dotted',
    paperTint: 'ivory',
    borderStyle: 'dashed',
    build: () => [
      {id: uid('w'), type: 'washi', x: 35, y: 2.5, width: 30, height: 5, rotation: 1, zIndex: 2, patternId: 'butter_plaid'},
      {id: uid('h'), type: 'heading', x: 10, y: 9, width: 80, rotation: 0, zIndex: 3, content: 'Three small gratitudes', fontFamily: 'hand', fontSize: 30, color: '#51445F', align: 'center'},
      {id: uid('s'), type: 'sticker', x: 74, y: 12, width: 15, rotation: 10, zIndex: 4, stickerId: 'sun'},
      {id: uid('n'), type: 'sticky', x: 10, y: 21, width: 80, height: 17, rotation: -1, zIndex: 3, content: '1. Something that brought warmth today...', fontFamily: 'sans', fontSize: 14, color: '#5A4A36', bgColor: '#FDF3D7'},
      {id: uid('n'), type: 'sticky', x: 10, y: 42, width: 80, height: 17, rotation: 1, zIndex: 3, content: '2. A person or tiny gesture I appreciated...', fontFamily: 'sans', fontSize: 14, color: '#60404B', bgColor: '#FBE3E9'},
      {id: uid('n'), type: 'sticky', x: 10, y: 63, width: 80, height: 17, rotation: -0.5, zIndex: 3, content: '3. An ordinary comfort worth remembering...', fontFamily: 'sans', fontSize: 14, color: '#3F523C', bgColor: '#E3EEE0'},
      {id: uid('s'), type: 'sticker', x: 42, y: 82, width: 16, rotation: -4, zIndex: 4, stickerId: 'bouquet'},
    ],
  },
  {
    id: 'mood',
    name: 'Mood Journal',
    description: 'Mood tracker & soft reflection',
    paperStyle: 'dotted',
    paperTint: 'lavender',
    borderStyle: 'stitch',
    build: () => [
      {id: uid('h'), type: 'heading', x: 8, y: 7, width: 72, rotation: 0, zIndex: 3, content: 'How my heart feels', fontFamily: 'hand', fontSize: 29, color: '#51445F', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 76, y: 5, width: 16, rotation: -8, zIndex: 4, stickerId: 'cloud'},
      {id: uid('l'), type: 'label', x: 8, y: 17, width: 26, height: 6, rotation: -2, zIndex: 3, stickerId: 'lbl_moments'},
      {id: uid('t'), type: 'text', x: 8, y: 27, width: 84, rotation: 0, zIndex: 3, content: 'Energy: ○ ○ ○ ○ ○    Calm: ○ ○ ○ ○ ○    Joy: ○ ○ ○ ○ ○', fontFamily: 'sans', fontSize: 13, color: '#51445F', align: 'left'},
      {id: uid('t'), type: 'text', x: 8, y: 36, width: 84, rotation: 0, zIndex: 3, content: 'What shaped my mood today?\nLet yourself write honestly without fixing or judging anything.', fontFamily: 'sans', fontSize: 14, color: '#51445F', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 12, y: 70, width: 18, rotation: 6, zIndex: 4, stickerId: 'rainbow'},
      {id: uid('s'), type: 'sticker', x: 74, y: 74, width: 14, rotation: -6, zIndex: 4, stickerId: 'stars'},
    ],
  },
  {
    id: 'memory',
    name: 'Memory Page',
    description: 'Photo-focused scrapbook layout',
    paperStyle: 'blank',
    paperTint: 'blush',
    borderStyle: 'dashed',
    build: () => [
      {id: uid('w'), type: 'washi', x: 30, y: 3, width: 40, height: 5, rotation: -2, zIndex: 5, patternId: 'gingham_blush'},
      {id: uid('l'), type: 'label', x: 8, y: 9, width: 27, height: 6, rotation: -3, zIndex: 4, stickerId: 'lbl_memories'},
      {id: uid('p'), type: 'photo', x: 16, y: 18, width: 68, height: 48, rotation: -2.2, zIndex: 3, src: '/src/assets/images/youmi_botanical_emblem_1798051053250.jpg', caption: 'Sweet little afternoon light', frameStyle: 'polaroid', cropX: 50, cropY: 50, cropZoom: 1},
      {id: uid('s'), type: 'sticker', x: 72, y: 12, width: 18, rotation: 14, zIndex: 6, stickerId: 'bow'},
      {id: uid('s'), type: 'sticker', x: 10, y: 60, width: 16, rotation: -12, zIndex: 6, stickerId: 'tulip'},
      {id: uid('t'), type: 'text', x: 12, y: 72, width: 76, rotation: 0, zIndex: 4, content: 'Write the story behind this photo so you never forget the laughter, scents, or tiny details.', fontFamily: 'hand', fontSize: 20, color: '#593F4A', align: 'center'},
    ],
  },
  {
    id: 'study',
    name: 'Study Journal',
    description: 'Sessions, notes & priorities',
    paperStyle: 'grid',
    paperTint: 'sage',
    borderStyle: 'double',
    build: () => [
      {id: uid('h'), type: 'heading', x: 8, y: 6, width: 72, rotation: 0, zIndex: 3, content: 'Study notes & focus', fontFamily: 'hand', fontSize: 28, color: '#3F4E3C', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 76, y: 5, width: 16, rotation: 5, zIndex: 4, stickerId: 'book'},
      {id: uid('l'), type: 'label', x: 8, y: 15, width: 26, height: 6, rotation: 0, zIndex: 3, stickerId: 'lbl_important'},
      {id: uid('t'), type: 'text', x: 8, y: 24, width: 84, rotation: 0, zIndex: 3, content: '• Top priority to understand today\n• Key terms & summary lines\n• One question to revisit next session', fontFamily: 'sans', fontSize: 14, color: '#3F4E3C', align: 'left', isBulletList: true},
      {id: uid('n'), type: 'sticky', x: 8, y: 62, width: 42, height: 22, rotation: -1.5, zIndex: 4, content: 'Pomodoro log:\n25 min · 25 min · rest', fontFamily: 'hand', fontSize: 18, color: '#3F4E3C', bgColor: '#FDF3D7'},
      {id: uid('s'), type: 'sticker', x: 70, y: 68, width: 18, rotation: -12, zIndex: 4, stickerId: 'pen'},
    ],
  },
  {
    id: 'dream',
    name: 'Dream Journal',
    description: 'Dreams & quiet reflections',
    paperStyle: 'dotted',
    paperTint: 'night',
    borderStyle: 'none',
    build: () => [
      {id: uid('w'), type: 'washi', x: 10, y: 4, width: 32, height: 5, rotation: -2, zIndex: 2, patternId: 'sky_stars'},
      {id: uid('s'), type: 'sticker', x: 74, y: 6, width: 16, rotation: 8, zIndex: 4, stickerId: 'moon'},
      {id: uid('h'), type: 'heading', x: 10, y: 12, width: 70, rotation: 0, zIndex: 3, content: 'Last night’s dream', fontFamily: 'hand', fontSize: 30, color: '#F5EFF8', align: 'left'},
      {id: uid('t'), type: 'text', x: 10, y: 23, width: 80, rotation: 0, zIndex: 3, content: 'Capture every drifting image, feeling, color, and symbol before morning sweeps it away...', fontFamily: 'sans', fontSize: 14, color: '#E8DFF2', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 14, y: 74, width: 16, rotation: -8, zIndex: 4, stickerId: 'stars'},
      {id: uid('s'), type: 'sticker', x: 70, y: 76, width: 16, rotation: 8, zIndex: 4, stickerId: 'sparkles'},
    ],
  },
  {
    id: 'travel',
    name: 'Travel Memories',
    description: 'Photos, places & moments',
    paperStyle: 'blank',
    paperTint: 'ivory',
    borderStyle: 'botanical',
    build: () => [
      {id: uid('w'), type: 'washi', x: 8, y: 3, width: 28, height: 4.8, rotation: -4, zIndex: 2, patternId: 'sage_stripes'},
      {id: uid('s'), type: 'sticker', x: 72, y: 4, width: 18, rotation: 8, zIndex: 4, stickerId: 'post_stamp'},
      {id: uid('h'), type: 'heading', x: 8, y: 10, width: 65, rotation: 0, zIndex: 3, content: 'Postcard from somewhere lovely', fontFamily: 'hand', fontSize: 27, color: '#3D485E', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 12, y: 25, width: 18, rotation: -10, zIndex: 4, stickerId: 'camera'},
      {id: uid('t'), type: 'text', x: 34, y: 24, width: 56, rotation: 0, zIndex: 3, content: 'Location:\nFavorite cafe or view:\nBest memory of the trip:', fontFamily: 'sans', fontSize: 13, color: '#51445F', align: 'left'},
      {id: uid('n'), type: 'sticky', x: 10, y: 58, width: 80, height: 24, rotation: 1, zIndex: 3, content: 'What I want to remember about this place...', fontFamily: 'hand', fontSize: 20, color: '#3C4D61', bgColor: '#E2EDF7'},
    ],
  },
  {
    id: 'monthly',
    name: 'Monthly Reflection',
    description: 'Highlights, lessons & wins',
    paperStyle: 'lined',
    paperTint: 'cream',
    borderStyle: 'double',
    build: () => [
      {id: uid('h'), type: 'heading', x: 10, y: 7, width: 80, rotation: 0, zIndex: 3, content: 'Monthly reflection', fontFamily: 'hand', fontSize: 30, color: '#51445F', align: 'center'},
      {id: uid('w'), type: 'washi', x: 34, y: 15, width: 32, height: 4.5, rotation: 0, zIndex: 2, patternId: 'lavender_dots'},
      {id: uid('t'), type: 'text', x: 10, y: 23, width: 80, rotation: 0, zIndex: 3, content: '• Moments that felt golden\n• What I learned about myself\n• Gentle intentions for next month', fontFamily: 'sans', fontSize: 14, color: '#51445F', align: 'left', isBulletList: true},
      {id: uid('s'), type: 'sticker', x: 74, y: 70, width: 16, rotation: 6, zIndex: 4, stickerId: 'sparkles'},
      {id: uid('s'), type: 'sticker', x: 10, y: 72, width: 18, rotation: -6, zIndex: 4, stickerId: 'leaves'},
    ],
  },
  {
    id: 'brain_dump',
    name: 'Brain Dump',
    description: 'Free, unstructured writing page',
    paperStyle: 'blank',
    paperTint: 'ivory',
    borderStyle: 'none',
    build: () => [
      {id: uid('h'), type: 'heading', x: 8, y: 7, width: 65, rotation: -1, zIndex: 3, content: 'Empty the mind onto paper', fontFamily: 'hand', fontSize: 26, color: '#51445F', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 78, y: 5, width: 14, rotation: 10, zIndex: 4, stickerId: 'paperclip'},
      {id: uid('t'), type: 'text', x: 8, y: 18, width: 84, rotation: 0, zIndex: 3, content: 'Tangle-free zone — jot down loose thoughts, ideas, errands, and feelings without any neat order.', fontFamily: 'sans', fontSize: 14, color: '#6F647A', align: 'left'},
    ],
  },
  {
    id: 'self_care',
    name: 'Self-Care Journal',
    description: 'Wellness & gentle reflection',
    paperStyle: 'dotted',
    paperTint: 'peach',
    borderStyle: 'stitch',
    build: () => [
      {id: uid('w'), type: 'washi', x: 8, y: 3, width: 32, height: 4.8, rotation: 2, zIndex: 2, patternId: 'peach_diagonal'},
      {id: uid('h'), type: 'heading', x: 8, y: 11, width: 72, rotation: 0, zIndex: 3, content: 'Tending to myself', fontFamily: 'hand', fontSize: 29, color: '#5D443A', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 76, y: 7, width: 15, rotation: -4, zIndex: 4, stickerId: 'candle'},
      {id: uid('n'), type: 'sticky', x: 8, y: 24, width: 84, height: 22, rotation: -0.8, zIndex: 3, content: 'What my mind & body loved today:\n(sleep, water, movement, stillness...)', fontFamily: 'sans', fontSize: 13.5, color: '#5D443A', bgColor: '#FDF3D7'},
      {id: uid('s'), type: 'sticker', x: 10, y: 66, width: 16, rotation: 8, zIndex: 4, stickerId: 'plant'},
      {id: uid('s'), type: 'sticker', x: 72, y: 68, width: 16, rotation: -8, zIndex: 4, stickerId: 'butterfly'},
    ],
  },
  {
    id: 'reading',
    name: 'Reading Journal',
    description: 'Books, ratings & favorite quotes',
    paperStyle: 'lined',
    paperTint: 'cream',
    borderStyle: 'dashed',
    build: () => [
      {id: uid('h'), type: 'heading', x: 8, y: 7, width: 68, rotation: 0, zIndex: 3, content: 'Book notes & quotes', fontFamily: 'hand', fontSize: 28, color: '#51445F', align: 'left'},
      {id: uid('s'), type: 'sticker', x: 76, y: 5, width: 16, rotation: -6, zIndex: 4, stickerId: 'headphones'},
      {id: uid('t'), type: 'text', x: 8, y: 18, width: 84, rotation: 0, zIndex: 3, content: 'Title & author:\nRating: ★ ★ ★ ★ ☆\nFavorite passage:', fontFamily: 'sans', fontSize: 14, color: '#51445F', align: 'left'},
      {id: uid('l'), type: 'label', x: 8, y: 52, width: 28, height: 6, rotation: -2, zIndex: 3, stickerId: 'lbl_favorite'},
      {id: uid('n'), type: 'sticky', x: 8, y: 62, width: 84, height: 22, rotation: 0.8, zIndex: 4, content: '“A quote I want to keep folded inside this notebook...”', fontFamily: 'hand', fontSize: 20, color: '#4C3F5E', bgColor: '#EAE3F6'},
    ],
  },
  {
    id: 'blank',
    name: 'Blank Notebook',
    description: 'A completely empty page',
    paperStyle: 'blank',
    paperTint: 'cream',
    borderStyle: 'none',
    build: () => [],
  },
];

export const PAPER_TINT_STYLES: Record<PaperTint, {label: string; bg: string; ink: string; lineColor: string}> = {
  cream: {label: 'Warm Cream', bg: '#FFF9F1', ink: '#51445F', lineColor: 'rgba(133, 129, 141, 0.22)'},
  ivory: {label: 'Soft Ivory', bg: '#FEFCF8', ink: '#4F4656', lineColor: 'rgba(133, 129, 141, 0.18)'},
  lavender: {label: 'Mist Lavender', bg: '#F4EFFA', ink: '#4B3E5E', lineColor: 'rgba(142, 118, 192, 0.2)'},
  blush: {label: 'Petal Blush', bg: '#FDF1F4', ink: '#5A3E48', lineColor: 'rgba(212, 146, 165, 0.22)'},
  sage: {label: 'Quiet Sage', bg: '#F1F6EF', ink: '#3F4F3C', lineColor: 'rgba(120, 155, 112, 0.22)'},
  peach: {label: 'Honey Peach', bg: '#FDF2EA', ink: '#5B4338', lineColor: 'rgba(204, 150, 122, 0.2)'},
  night: {label: 'Twilight', bg: '#30273D', ink: '#F4EEF9', lineColor: 'rgba(214, 200, 232, 0.16)'},
};
