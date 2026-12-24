import type {LanguageMode, TimeOfDay} from '../types/planner.ts';

export type BiLabel = {en: string; ar: string};

export const SCENE_LABELS: Record<TimeOfDay, {label: BiLabel; greeting: BiLabel; message: BiLabel}> = {
  dawn: {
    label: {en: 'Dawn', ar: 'الفجر'},
    greeting: {en: 'Early light', ar: 'إشراقة الفجر'},
    message: {
      en: 'Begin gently — the whole day is still unfolding.',
      ar: 'ابدئي بلطف… فاليوم كله ما زال أمامك.',
    },
  },
  morning: {
    label: {en: 'Morning', ar: 'الصباح'},
    greeting: {en: 'Good morning', ar: 'صباح الخير'},
    message: {
      en: 'One quiet step at a time makes room for joy.',
      ar: 'خطوة هادئة واحدة في كل مرة تصنع مساحة للفرح.',
    },
  },
  afternoon: {
    label: {en: 'Afternoon', ar: 'الظهيرة'},
    greeting: {en: 'Good afternoon', ar: 'مساء النور'},
    message: {
      en: 'Pause for a slow breath and honor what you already did.',
      ar: 'خذي نفسًا عميقًا واعتزّي بما أنجزتِه حتى الآن.',
    },
  },
  sunset: {
    label: {en: 'Sunset', ar: 'الغروب'},
    greeting: {en: 'Good evening', ar: 'مساء الخير'},
    message: {
      en: 'Let the day soften into warmth and quiet pride.',
      ar: 'دعي اليوم يهدأ بدفء وفخر لطيف بما مرّ.',
    },
  },
  night: {
    label: {en: 'Night', ar: 'الليل'},
    greeting: {en: 'Rest well', ar: 'ليلة هادئة'},
    message: {
      en: 'Tomorrow can wait — tonight belongs to calm and rest.',
      ar: 'الغد ينتظرك بلطف… أما الليلة فهي للسكينة والراحة.',
    },
  },
};

export const SCENE_MODE_LABELS: Record<'auto' | TimeOfDay, BiLabel> = {
  auto: {en: 'Auto', ar: 'تلقائي'},
  dawn: {en: 'Dawn', ar: 'الفجر'},
  morning: {en: 'Morning', ar: 'الصباح'},
  afternoon: {en: 'Afternoon', ar: 'الظهيرة'},
  sunset: {en: 'Sunset', ar: 'الغروب'},
  night: {en: 'Night', ar: 'الليل'},
};

export const CATEGORY_LABELS: Record<string, BiLabel> = {
  Work: {en: 'Work', ar: 'العمل'},
  Personal: {en: 'Personal', ar: 'شخصي'},
  Wellness: {en: 'Wellness', ar: 'العافية'},
  Social: {en: 'Social', ar: 'اجتماعي'},
  Finance: {en: 'Finance', ar: 'المالية'},
  Growth: {en: 'Growth', ar: 'التطور'},
  general: {en: 'General', ar: 'عام'},
  ibadah: {en: 'Ibadah', ar: 'العبادة'},
};

export const PRIORITY_LABELS: Record<'low' | 'medium' | 'high', BiLabel> = {
  low: {en: 'Gentle (Low)', ar: 'لطيفة (منخفضة)'},
  medium: {en: 'Steady (Medium)', ar: 'متزنة (متوسطة)'},
  high: {en: 'Focus (High)', ar: 'أولوية (عالية)'},
};

export const FOLDER_LABELS: Record<string, BiLabel> = {
  All: {en: 'All', ar: 'الكل'},
  Personal: {en: 'Personal', ar: 'شخصي'},
  Reading: {en: 'Reading', ar: 'قراءة'},
  Ideas: {en: 'Ideas', ar: 'أفكار'},
  Travel: {en: 'Travel', ar: 'سفر'},
  Home: {en: 'Home', ar: 'المنزل'},
};

export const FREQUENCY_LABELS: Record<'daily' | 'weekdays' | 'weekends' | 'weekly', BiLabel> = {
  daily: {en: 'Daily', ar: 'يوميًا'},
  weekdays: {en: 'Weekdays', ar: 'أيام الأسبوع'},
  weekends: {en: 'Weekends', ar: 'عطلة نهاية الأسبوع'},
  weekly: {en: 'Weekly', ar: 'أسبوعيًا'},
};

export const FLOWER_LABELS: Record<string, {label: BiLabel; treeName: BiLabel}> = {
  cherry: {label: {en: 'Cherry Blossom', ar: 'زهر الكرز'}, treeName: {en: 'Blossom Tree', ar: 'شجرة الزهر'}},
  lavender: {label: {en: 'Lavender', ar: 'الخزامى'}, treeName: {en: 'Lavender Bush', ar: 'شجيرة الخزامى'}},
  chamomile: {label: {en: 'Chamomile', ar: 'البابونج'}, treeName: {en: 'Meadow Tree', ar: 'شجرة المرج'}},
  lotus: {label: {en: 'Lotus', ar: 'اللوتس'}, treeName: {en: 'Lotus Pond', ar: 'بركة اللوتس'}},
  sunflower: {label: {en: 'Sunflower', ar: 'دوار الشمس'}, treeName: {en: 'Golden Oak', ar: 'البلوط الذهبي'}},
  rose: {label: {en: 'Rose', ar: 'الورد'}, treeName: {en: 'Rose Arbor', ar: 'عريشة الورد'}},
  tulip: {label: {en: 'Tulip', ar: 'التوليب'}, treeName: {en: 'Spring Maple', ar: 'قيقب الربيع'}},
  daisy: {label: {en: 'Daisy', ar: 'الأقحوان'}, treeName: {en: 'Olive Tree', ar: 'شجرة الزيتون'}},
};

export const ORCHARD_STAGE_LABELS: Record<1 | 2 | 3 | 4 | 5, BiLabel> = {
  1: {en: 'Seedling', ar: 'بذرة'},
  2: {en: 'Sprout', ar: 'برعم'},
  3: {en: 'Sapling', ar: 'شتلة'},
  4: {en: 'Flowering', ar: 'مزهرة'},
  5: {en: 'Full Canopy', ar: 'مورقة بالكامل'},
};

export const GOAL_CATEGORIES: Record<string, BiLabel> = {
  Personal: {en: 'Personal', ar: 'شخصي'},
  Career: {en: 'Career', ar: 'المسار المهني'},
  Wellness: {en: 'Wellness', ar: 'العافية'},
  Learning: {en: 'Learning', ar: 'التعلم'},
  Finance: {en: 'Finance', ar: 'المالية'},
  Creative: {en: 'Creative', ar: 'الإبداع'},
  Growth: {en: 'Growth', ar: 'التطور'},
  Relationships: {en: 'Relationships', ar: 'العلاقات'},
  Lifestyle: {en: 'Lifestyle', ar: 'أسلوب الحياة'},
  Home: {en: 'Home', ar: 'المنزل'},
  Adventure: {en: 'Adventure', ar: 'المغامرة'},
};

export const VISION_TONE_LABELS: Record<string, BiLabel> = {
  lavender: {en: 'Soft Lavender', ar: 'لافندر ناعم'},
  blush: {en: 'Blush Pink', ar: 'وردي لطيف'},
  sage: {en: 'Soft Sage', ar: 'أخضر مريمي'},
  cream: {en: 'Warm Cream', ar: 'كريمي دافئ'},
};

export const GROCERY_CATEGORIES: Record<string, BiLabel> = {
  Produce: {en: 'Produce', ar: 'خضار وفواكه'},
  Pantry: {en: 'Pantry', ar: 'مؤونة'},
  Bakery: {en: 'Bakery', ar: 'مخبوزات'},
  Dairy: {en: 'Dairy', ar: 'ألبان'},
  Frozen: {en: 'Frozen', ar: 'مجمدات'},
};

export const SELF_CARE_LABELS: Record<string, BiLabel> = {
  'Morning sunlight': {en: 'Morning sunlight', ar: 'شمس الصباح'},
  'Herbal tea': {en: 'Herbal tea', ar: 'شاي أعشاب'},
  'Stretching': {en: 'Stretching', ar: 'تمارين إطالة'},
  'No screens 30m before bed': {en: 'No screens 30m before bed', ar: 'بدون شاشات قبل النوم'},
  'Fresh air walk': {en: 'Fresh air walk', ar: 'مشي في الهواء الطلق'},
  'Warm shower or bath': {en: 'Warm shower or bath', ar: 'حمام دافئ'},
  'Deep breaths': {en: 'Deep breaths', ar: 'أنفاس عميقة'},
  'Kind self-talk': {en: 'Kind self-talk', ar: 'حديث لطيف مع النفس'},
};

export const MEAL_TYPE_LABELS: Record<string, BiLabel> = {
  Breakfast: {en: 'Breakfast', ar: 'الفطور'},
  Lunch: {en: 'Lunch', ar: 'الغداء'},
  Dinner: {en: 'Dinner', ar: 'العشاء'},
  Snack: {en: 'Snack', ar: 'وجبة خفيفة'},
};

export const WORKOUT_TYPE_LABELS: Record<string, BiLabel> = {
  Walk: {en: 'Walk', ar: 'مشي'},
  Walking: {en: 'Walking', ar: 'مشي'},
  Yoga: {en: 'Yoga', ar: 'يوغا'},
  Strength: {en: 'Strength', ar: 'قوة'},
  Run: {en: 'Run', ar: 'جري'},
  Running: {en: 'Running', ar: 'جري'},
  Pilates: {en: 'Pilates', ar: 'بيلاتس'},
  Cycle: {en: 'Cycle', ar: 'دراجة'},
  Cycling: {en: 'Cycling', ar: 'دراجة'},
  Dance: {en: 'Dance', ar: 'رقص'},
  Stretch: {en: 'Stretch', ar: 'إطالة'},
};

export const INTENSITY_LABELS: Record<'gentle' | 'moderate' | 'strong' | 'vigorous', BiLabel> = {
  gentle: {en: 'Gentle', ar: 'لطيفة'},
  moderate: {en: 'Moderate', ar: 'متوسطة'},
  strong: {en: 'Strong', ar: 'قوية'},
  vigorous: {en: 'Vigorous', ar: 'عالية'},
};

export const MOOD_LABELS: Record<string, BiLabel> = {
  peaceful: {en: 'Peaceful', ar: 'هادئ'},
  calm: {en: 'Calm', ar: 'ساكن'},
  happy: {en: 'Happy', ar: 'سعيد'},
  grateful: {en: 'Grateful', ar: 'ممتن'},
  hopeful: {en: 'Hopeful', ar: 'متفائل'},
  tired: {en: 'Tired', ar: 'متعب'},
  reflective: {en: 'Reflective', ar: 'متأمل'},
  anxious: {en: 'Anxious', ar: 'قلق'},
  stressed: {en: 'Stressed', ar: 'مضغوط'},
  sad: {en: 'Sad', ar: 'حزين'},
  inspired: {en: 'Inspired', ar: 'ملهم'},
  dreamy: {en: 'Dreamy', ar: 'حالم'},
};

export const FINANCE_CATEGORIES: Record<string, BiLabel> = {
  Groceries: {en: 'Groceries', ar: 'المشتريات'},
  Dining: {en: 'Dining', ar: 'الطعام والمقاهي'},
  Home: {en: 'Home', ar: 'المنزل'},
  Wellness: {en: 'Wellness', ar: 'العافية'},
  Living: {en: 'Living', ar: 'المعيشة'},
  Travel: {en: 'Travel', ar: 'السفر'},
  Personal: {en: 'Personal', ar: 'شخصي'},
  Transport: {en: 'Transport', ar: 'المواصلات'},
  Shopping: {en: 'Shopping', ar: 'التسوق'},
  Income: {en: 'Income', ar: 'دخل'},
  Salary: {en: 'Salary', ar: 'الراتب'},
  Freelance: {en: 'Freelance', ar: 'عمل حر'},
  Gift: {en: 'Gift', ar: 'هدية'},
  Savings: {en: 'Savings', ar: 'ادخار'},
  Other: {en: 'Other', ar: 'أخرى'},
};

export const COVER_STYLE_LABELS: Record<string, BiLabel> = {
  all: {en: 'All', ar: 'الكل'},
  daily: {en: 'Daily', ar: 'يومي'},
  memories: {en: 'Memories', ar: 'ذكريات'},
  study: {en: 'Study', ar: 'دراسة'},
  travel: {en: 'Travel', ar: 'سفر'},
  ideas: {en: 'Ideas', ar: 'أفكار'},
  gratitude: {en: 'Gratitude', ar: 'امتنان'},
};

export const PAPER_THEME_LABELS: Record<string, BiLabel> = {
  cream: {en: 'Cream', ar: 'كريمي'},
  blush: {en: 'Blush', ar: 'وردي'},
  lavender: {en: 'Lavender', ar: 'لافندر'},
  sage: {en: 'Sage', ar: 'مريمي'},
  night: {en: 'Night', ar: 'ليلي'},
  parchment: {en: 'Parchment', ar: 'رق عتيق'},
};

export const PAPER_STYLE_LABELS: Record<string, BiLabel> = {
  blank: {en: 'Blank', ar: 'فارغ'},
  lined: {en: 'Lined', ar: 'مسطّر'},
  dotted: {en: 'Dotted', ar: 'منقّط'},
  grid: {en: 'Grid', ar: 'شبكي'},
};

export const BORDER_STYLE_LABELS: Record<string, BiLabel> = {
  none: {en: 'None', ar: 'بدون'},
  botanical: {en: 'Botanical', ar: 'نباتي'},
  dashed: {en: 'Dashed', ar: 'متقطع'},
  stitch: {en: 'Stitched', ar: 'غرزة'},
  double: {en: 'Double', ar: 'مزدوج'},
};

export const STICKER_CATEGORY_LABELS: Record<string, BiLabel> = {
  all: {en: 'All', ar: 'الكل'},
  flowers: {en: 'Flowers', ar: 'الزهور'},
  botanicals: {en: 'Leaves', ar: 'أوراق'},
  cute: {en: 'Cozy', ar: 'لطيفة'},
  celestial: {en: 'Sky', ar: 'السماء'},
  hearts: {en: 'Hearts', ar: 'قلوب'},
  labels: {en: 'Labels', ar: 'ملصقات'},
  frames: {en: 'Corners', ar: 'زوايا'},
};

export const PHOTO_FRAME_LABELS: Record<string, BiLabel> = {
  none: {en: 'Clean', ar: 'بسيط'},
  polaroid: {en: 'Polaroid', ar: 'بولارويد'},
  white: {en: 'White', ar: 'أبيض'},
  classic: {en: 'Classic', ar: 'كلاسيكي'},
  tape: {en: 'Taped', ar: 'مثبّت بشريط'},
  rounded: {en: 'Rounded', ar: 'دائري'},
  scallop: {en: 'Stitched', ar: 'بغرزة'},
  stamp: {en: 'Stamp', ar: 'طابع'},
};

export const JOURNAL_PAPER_TINTS: Record<string, BiLabel> = {
  cream: {en: 'Warm Cream', ar: 'كريمي دافئ'},
  ivory: {en: 'Soft Ivory', ar: 'عاجي ناعم'},
  lavender: {en: 'Mist Lavender', ar: 'لافندر هادئ'},
  blush: {en: 'Petal Blush', ar: 'وردي رقيق'},
  sage: {en: 'Quiet Sage', ar: 'مريمي ساكن'},
  peach: {en: 'Honey Peach', ar: 'خوخي عسلي'},
  night: {en: 'Twilight', ar: 'مسائي داكن'},
};

export const JOURNAL_TEMPLATE_LABELS: Record<string, {name: BiLabel; description: BiLabel}> = {
  daily: {name: {en: 'Daily Journal', ar: 'مذكرات اليوم'}, description: {en: 'Date, mood, memories & notes', ar: 'التاريخ والمزاج والذكريات والملاحظات'}},
  gratitude: {name: {en: 'Gratitude Journal', ar: 'صفحة الامتنان'}, description: {en: 'Three things I’m grateful for', ar: 'ثلاث نعم أمتنّ لها اليوم'}},
  mood: {name: {en: 'Mood Journal', ar: 'مذكرات المزاج'}, description: {en: 'Mood tracker & soft reflection', ar: 'تتبع الشعور وتأمل لطيف'}},
  memory: {name: {en: 'Memory Page', ar: 'صفحة الذكريات'}, description: {en: 'Photo-focused scrapbook layout', ar: 'تخطيط للصور والذكريات'}},
  study: {name: {en: 'Study Journal', ar: 'مذكرات الدراسة'}, description: {en: 'Sessions, notes & priorities', ar: 'جلسات وملاحظات وأولويات'}},
  dream: {name: {en: 'Dream Journal', ar: 'مذكرات الأحلام'}, description: {en: 'Dreams & quiet reflections', ar: 'الأحلام والتأملات الهادئة'}},
  travel: {name: {en: 'Travel Memories', ar: 'ذكريات السفر'}, description: {en: 'Photos, places & moments', ar: 'صور وأماكن ولحظات'}},
  monthly: {name: {en: 'Monthly Reflection', ar: 'حصاد الشهر'}, description: {en: 'Highlights, lessons & wins', ar: 'أبرز اللحظات والدروس والإنجازات'}},
  brain_dump: {name: {en: 'Brain Dump', ar: 'تفريغ الأفكار'}, description: {en: 'Free, unstructured writing page', ar: 'مساحة حرة للكتابة دون قيود'}},
  self_care: {name: {en: 'Self-Care Journal', ar: 'العناية بالنفس'}, description: {en: 'Wellness & gentle reflection', ar: 'العافية والتأمل اللطيف'}},
  reading: {name: {en: 'Reading Journal', ar: 'مذكرات القراءة'}, description: {en: 'Books, ratings & favorite quotes', ar: 'الكتب والتقييمات والاقتباسات'}},
  blank: {name: {en: 'Blank Notebook', ar: 'صفحة فارغة'}, description: {en: 'A completely empty page', ar: 'صفحة فارغة تمامًا'}},
};

export const JOURNAL_STICKER_CATS: Record<string, BiLabel> = {
  'Flowers & Nature': {en: 'Flowers', ar: 'الزهور والطبيعة'},
  'Everyday Objects': {en: 'Objects', ar: 'أشياء لطيفة'},
  'Weather & Sky': {en: 'Sky', ar: 'السماء والطقس'},
  'Decorative': {en: 'Decor', ar: 'تزيين'},
  'Journal Labels': {en: 'Labels', ar: 'ملصقات'},
};

export const JOURNAL_MOODS: Record<string, BiLabel> = {
  calm: {en: 'Calm', ar: 'هادئ'},
  joyful: {en: 'Joyful', ar: 'مبتهج'},
  radiant: {en: 'Radiant', ar: 'مشرق'},
  reflective: {en: 'Reflective', ar: 'متأمل'},
  tender: {en: 'Tender', ar: 'رقيق'},
  tired: {en: 'Tired', ar: 'متعب'},
};

export const JOURNAL_ELEMENT_TYPES: Record<string, BiLabel> = {
  text: {en: 'Text', ar: 'نص'},
  heading: {en: 'Heading', ar: 'عنوان'},
  sticky: {en: 'Sticky note', ar: 'ملاحظة لاصقة'},
  scrap: {en: 'Paper scrap', ar: 'قصاصة ورق'},
  washi: {en: 'Washi tape', ar: 'شريط زخرفي'},
  sticker: {en: 'Sticker', ar: 'ملصق'},
  label: {en: 'Label', ar: 'بطاقة'},
  photo: {en: 'Photo', ar: 'صورة'},
};

export const FONT_STYLE_TAGS: Record<string, BiLabel> = {
  Default: {en: 'Default', ar: 'الأساسي'},
  Clean: {en: 'Clean', ar: 'واضح'},
  Soft: {en: 'Soft', ar: 'ناعم'},
  Modern: {en: 'Modern', ar: 'عصري'},
  Classic: {en: 'Classic', ar: 'كلاسيكي'},
  Script: {en: 'Script', ar: 'مخطوط'},
  Local: {en: 'Local', ar: 'محلي'},
  Rounded: {en: 'Rounded', ar: 'مستدير'},
  Editorial: {en: 'Editorial', ar: 'تحريري'},
  Book: {en: 'Book', ar: 'كتابي'},
  Cozy: {en: 'Cozy', ar: 'دافئ'},
  Hand: {en: 'Hand', ar: 'يدوي'},
};

export const WASHI_LABELS: Record<string, BiLabel> = {
  gingham_blush: {en: 'Blush Gingham', ar: 'مربعات وردية'},
  lavender_dots: {en: 'Lavender Dots', ar: 'نقاط لافندر'},
  sage_stripes: {en: 'Sage Stripes', ar: 'خطوط مريمية'},
  butter_plaid: {en: 'Warm Butter', ar: 'كاروهات دافئة'},
  sky_stars: {en: 'Starry Dusk', ar: 'نجوم المساء'},
  peach_diagonal: {en: 'Peach Ribbon', ar: 'شريط خوخي'},
};

export const STICKY_COLOR_LABELS: Record<string, BiLabel> = {
  Cream: {en: 'Cream', ar: 'كريمي'},
  Blush: {en: 'Blush', ar: 'وردي'},
  Lavender: {en: 'Lavender', ar: 'لافندر'},
  Sage: {en: 'Sage', ar: 'مريمي'},
  Sky: {en: 'Sky', ar: 'سماوي'},
};

export const WEEKDAY_SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_SHORT_AR = ['إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت', 'أحد'];

export function pickBi(mode: LanguageMode, pair: BiLabel): string {
  if (mode === 'ar') return pair.ar;
  if (mode === 'en') return pair.en;
  return `${pair.en} | ${pair.ar}`;
}

export function translateLookup(
  dict: Record<string, BiLabel>,
  key: string,
  mode: LanguageMode,
  fallback?: string,
): string {
  const entry = dict[key];
  if (!entry) return fallback ?? key;
  if (mode === 'ar') return entry.ar;
  if (mode === 'en') return entry.en;
  return `${entry.en} | ${entry.ar}`;
}
