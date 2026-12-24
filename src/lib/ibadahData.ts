import type {AdhkarCategory, PrayerKey} from '../types/planner';

export interface SurahInfo {
  number: number;
  nameEn: string;
  nameAr: string;
  ayahCount: number;
}

export interface CalculationMethodOption {
  id: number;
  name: string;
  nameAr: string;
}

export interface VerifiedDhikrItem {
  id: string;
  category: AdhkarCategory;
  arabic: string;
  translation: string;
  reference: string;
  targetCount: number;
}

export const PRAYER_META: Array<{
  key: PrayerKey;
  en: string;
  ar: string;
  accent: string;
}> = [
  {key: 'fajr', en: 'Fajr', ar: 'الفجر', accent: '#B4CAE8'},
  {key: 'dhuhr', en: 'Dhuhr', ar: 'الظهر', accent: '#F2DE9B'},
  {key: 'asr', en: 'Asr', ar: 'العصر', accent: '#F3CFAF'},
  {key: 'maghrib', en: 'Maghrib', ar: 'المغرب', accent: '#EFC0CC'},
  {key: 'isha', en: 'Isha', ar: 'العشاء', accent: '#C8B8E5'},
];

export const CALCULATION_METHODS: CalculationMethodOption[] = [
  {id: 5, name: 'Egyptian General Authority of Survey', nameAr: 'الهيئة المصرية العامة للمساحة'},
  {id: 4, name: 'Umm Al-Qura University, Makkah', nameAr: 'أم القرى، مكة المكرمة'},
  {id: 3, name: 'Muslim World League (MWL)', nameAr: 'رابطة العالم الإسلامي'},
  {id: 2, name: 'Islamic Society of North America (ISNA)', nameAr: 'الجمعية الإسلامية لأمريكا الشمالية'},
  {id: 1, name: 'University of Islamic Sciences, Karachi', nameAr: 'جامعة العلوم الإسلامية، كراتشي'},
  {id: 8, name: 'Gulf Region', nameAr: 'منطقة الخليج'},
  {id: 13, name: 'Diyanet İşleri Başkanlığı, Turkey', nameAr: 'رئاسة الشؤون الدينية، تركيا'},
];

export const ADHKAR_CATEGORIES: Array<{
  key: AdhkarCategory;
  en: string;
  ar: string;
}> = [
  {key: 'morning', en: 'Morning', ar: 'الصباح'},
  {key: 'evening', en: 'Evening', ar: 'المساء'},
  {key: 'after_prayer', en: 'After Prayer', ar: 'بعد الصلاة'},
  {key: 'sleep', en: 'Before Sleep', ar: 'قبل النوم'},
  {key: 'daily_dua', en: 'Daily Duas', ar: 'أدعية يومية'},
];

// Complete 114 Surahs of the Noble Quran
export const SURAHS: SurahInfo[] = [
  {number: 1, nameEn: 'Al-Fatihah', nameAr: 'الفاتحة', ayahCount: 7},
  {number: 2, nameEn: 'Al-Baqarah', nameAr: 'البقرة', ayahCount: 286},
  {number: 3, nameEn: 'Aal-Imran', nameAr: 'آل عمران', ayahCount: 200},
  {number: 4, nameEn: 'An-Nisa', nameAr: 'النساء', ayahCount: 176},
  {number: 5, nameEn: 'Al-Maidah', nameAr: 'المائدة', ayahCount: 120},
  {number: 6, nameEn: 'Al-Anam', nameAr: 'الأنعام', ayahCount: 165},
  {number: 7, nameEn: 'Al-Araf', nameAr: 'الأعراف', ayahCount: 206},
  {number: 8, nameEn: 'Al-Anfal', nameAr: 'الأنفال', ayahCount: 75},
  {number: 9, nameEn: 'At-Tawbah', nameAr: 'التوبة', ayahCount: 129},
  {number: 10, nameEn: 'Yunus', nameAr: 'يونس', ayahCount: 109},
  {number: 11, nameEn: 'Hud', nameAr: 'هود', ayahCount: 123},
  {number: 12, nameEn: 'Yusuf', nameAr: 'يوسف', ayahCount: 111},
  {number: 13, nameEn: 'Ar-Rad', nameAr: 'الرعد', ayahCount: 43},
  {number: 14, nameEn: 'Ibrahim', nameAr: 'إبراهيم', ayahCount: 52},
  {number: 15, nameEn: 'Al-Hijr', nameAr: 'الحجر', ayahCount: 99},
  {number: 16, nameEn: 'An-Nahl', nameAr: 'النحل', ayahCount: 128},
  {number: 17, nameEn: 'Al-Isra', nameAr: 'الإسراء', ayahCount: 111},
  {number: 18, nameEn: 'Al-Kahf', nameAr: 'الكهف', ayahCount: 110},
  {number: 19, nameEn: 'Maryam', nameAr: 'مريم', ayahCount: 98},
  {number: 20, nameEn: 'Ta-Ha', nameAr: 'طه', ayahCount: 135},
  {number: 21, nameEn: 'Al-Anbiya', nameAr: 'الأنبياء', ayahCount: 112},
  {number: 22, nameEn: 'Al-Hajj', nameAr: 'الحج', ayahCount: 78},
  {number: 23, nameEn: 'Al-Muminun', nameAr: 'المؤمنون', ayahCount: 118},
  {number: 24, nameEn: 'An-Nur', nameAr: 'النور', ayahCount: 64},
  {number: 25, nameEn: 'Al-Furqan', nameAr: 'الفرقان', ayahCount: 77},
  {number: 26, nameEn: 'Ash-Shuara', nameAr: 'الشعراء', ayahCount: 227},
  {number: 27, nameEn: 'An-Naml', nameAr: 'النمل', ayahCount: 93},
  {number: 28, nameEn: 'Al-Qasas', nameAr: 'القصص', ayahCount: 88},
  {number: 29, nameEn: 'Al-Ankabut', nameAr: 'العنكبوت', ayahCount: 69},
  {number: 30, nameEn: 'Ar-Rum', nameAr: 'الروم', ayahCount: 60},
  {number: 31, nameEn: 'Luqman', nameAr: 'لقمان', ayahCount: 34},
  {number: 32, nameEn: 'As-Sajdah', nameAr: 'السجدة', ayahCount: 30},
  {number: 33, nameEn: 'Al-Ahzab', nameAr: 'الأحزاب', ayahCount: 73},
  {number: 34, nameEn: 'Saba', nameAr: 'سبأ', ayahCount: 54},
  {number: 35, nameEn: 'Fatir', nameAr: 'فاطر', ayahCount: 45},
  {number: 36, nameEn: 'Ya-Sin', nameAr: 'يس', ayahCount: 83},
  {number: 37, nameEn: 'As-Saffat', nameAr: 'الصافات', ayahCount: 182},
  {number: 38, nameEn: 'Sad', nameAr: 'ص', ayahCount: 88},
  {number: 39, nameEn: 'Az-Zumar', nameAr: 'الزمر', ayahCount: 75},
  {number: 40, nameEn: 'Ghafir', nameAr: 'غافر', ayahCount: 85},
  {number: 41, nameEn: 'Fussilat', nameAr: 'فصلت', ayahCount: 54},
  {number: 42, nameEn: 'Ash-Shura', nameAr: 'الشورى', ayahCount: 53},
  {number: 43, nameEn: 'Az-Zukhruf', nameAr: 'الزخرف', ayahCount: 89},
  {number: 44, nameEn: 'Ad-Dukhan', nameAr: 'الدخان', ayahCount: 59},
  {number: 45, nameEn: 'Al-Jathiyah', nameAr: 'الجاثية', ayahCount: 37},
  {number: 46, nameEn: 'Al-Ahqaf', nameAr: 'الأحقاف', ayahCount: 35},
  {number: 47, nameEn: 'Muhammad', nameAr: 'محمد', ayahCount: 38},
  {number: 48, nameEn: 'Al-Fath', nameAr: 'الفتح', ayahCount: 29},
  {number: 49, nameEn: 'Al-Hujurat', nameAr: 'الحجرات', ayahCount: 18},
  {number: 50, nameEn: 'Qaf', nameAr: 'ق', ayahCount: 45},
  {number: 51, nameEn: 'Adh-Dhariyat', nameAr: 'الذاريات', ayahCount: 60},
  {number: 52, nameEn: 'At-Tur', nameAr: 'الطور', ayahCount: 49},
  {number: 53, nameEn: 'An-Najm', nameAr: 'النجم', ayahCount: 62},
  {number: 54, nameEn: 'Al-Qamar', nameAr: 'القمر', ayahCount: 55},
  {number: 55, nameEn: 'Ar-Rahman', nameAr: 'الرحمن', ayahCount: 78},
  {number: 56, nameEn: 'Al-Waqiah', nameAr: 'الواقعة', ayahCount: 96},
  {number: 57, nameEn: 'Al-Hadid', nameAr: 'الحديد', ayahCount: 29},
  {number: 58, nameEn: 'Al-Mujadila', nameAr: 'المجادلة', ayahCount: 22},
  {number: 59, nameEn: 'Al-Hashr', nameAr: 'الحشر', ayahCount: 24},
  {number: 60, nameEn: 'Al-Mumtahanah', nameAr: 'الممتحنة', ayahCount: 13},
  {number: 61, nameEn: 'As-Saff', nameAr: 'الصف', ayahCount: 14},
  {number: 62, nameEn: 'Al-Jumuah', nameAr: 'الجمعة', ayahCount: 11},
  {number: 63, nameEn: 'Al-Munafiqun', nameAr: 'المنافقون', ayahCount: 11},
  {number: 64, nameEn: 'At-Taghabun', nameAr: 'التغابن', ayahCount: 18},
  {number: 65, nameEn: 'At-Talaq', nameAr: 'الطلاق', ayahCount: 12},
  {number: 66, nameEn: 'At-Tahrim', nameAr: 'التحريم', ayahCount: 12},
  {number: 67, nameEn: 'Al-Mulk', nameAr: 'الملك', ayahCount: 30},
  {number: 68, nameEn: 'Al-Qalam', nameAr: 'القلم', ayahCount: 52},
  {number: 69, nameEn: 'Al-Haqqah', nameAr: 'الحاقة', ayahCount: 52},
  {number: 70, nameEn: 'Al-Maarij', nameAr: 'المعارج', ayahCount: 44},
  {number: 71, nameEn: 'Nuh', nameAr: 'نوح', ayahCount: 28},
  {number: 72, nameEn: 'Al-Jinn', nameAr: 'الجن', ayahCount: 28},
  {number: 73, nameEn: 'Al-Muzzammil', nameAr: 'المزمل', ayahCount: 20},
  {number: 74, nameEn: 'Al-Muddaththir', nameAr: 'المدثر', ayahCount: 56},
  {number: 75, nameEn: 'Al-Qiyamah', nameAr: 'القيامة', ayahCount: 40},
  {number: 76, nameEn: 'Al-Insan', nameAr: 'الإنسان', ayahCount: 31},
  {number: 77, nameEn: 'Al-Mursalat', nameAr: 'المرسلات', ayahCount: 50},
  {number: 78, nameEn: 'An-Naba', nameAr: 'النبأ', ayahCount: 40},
  {number: 79, nameEn: 'An-Naziat', nameAr: 'النازعات', ayahCount: 46},
  {number: 80, nameEn: 'Abasa', nameAr: 'عبس', ayahCount: 42},
  {number: 81, nameEn: 'At-Takwir', nameAr: 'التكوير', ayahCount: 29},
  {number: 82, nameEn: 'Al-Infitar', nameAr: 'الانفطار', ayahCount: 19},
  {number: 83, nameEn: 'Al-Mutaffifin', nameAr: 'المطففين', ayahCount: 36},
  {number: 84, nameEn: 'Al-Inshiqaq', nameAr: 'الانشقاق', ayahCount: 25},
  {number: 85, nameEn: 'Al-Buruj', nameAr: 'البروج', ayahCount: 22},
  {number: 86, nameEn: 'At-Tariq', nameAr: 'الطارق', ayahCount: 17},
  {number: 87, nameEn: 'Al-Ala', nameAr: 'الأعلى', ayahCount: 19},
  {number: 88, nameEn: 'Al-Ghashiyah', nameAr: 'الغاشية', ayahCount: 26},
  {number: 89, nameEn: 'Al-Fajr', nameAr: 'الفجر', ayahCount: 30},
  {number: 90, nameEn: 'Al-Balad', nameAr: 'البلد', ayahCount: 20},
  {number: 91, nameEn: 'Ash-Shams', nameAr: 'الشمس', ayahCount: 15},
  {number: 92, nameEn: 'Al-Layl', nameAr: 'الليل', ayahCount: 21},
  {number: 93, nameEn: 'Ad-Duha', nameAr: 'الضحى', ayahCount: 11},
  {number: 94, nameEn: 'Ash-Sharh', nameAr: 'الشرح', ayahCount: 8},
  {number: 95, nameEn: 'At-Tin', nameAr: 'التين', ayahCount: 8},
  {number: 96, nameEn: 'Al-Alaq', nameAr: 'العلق', ayahCount: 19},
  {number: 97, nameEn: 'Al-Qadr', nameAr: 'القدر', ayahCount: 5},
  {number: 98, nameEn: 'Al-Bayyinah', nameAr: 'البينة', ayahCount: 8},
  {number: 99, nameEn: 'Az-Zalzalah', nameAr: 'الزلزلة', ayahCount: 8},
  {number: 100, nameEn: 'Al-Adiyat', nameAr: 'العاديات', ayahCount: 11},
  {number: 101, nameEn: 'Al-Qariah', nameAr: 'القارعة', ayahCount: 11},
  {number: 102, nameEn: 'At-Takathur', nameAr: 'التكاثر', ayahCount: 8},
  {number: 103, nameEn: 'Al-Asr', nameAr: 'العصر', ayahCount: 3},
  {number: 104, nameEn: 'Al-Humazah', nameAr: 'الهمزة', ayahCount: 9},
  {number: 105, nameEn: 'Al-Fil', nameAr: 'الفيل', ayahCount: 5},
  {number: 106, nameEn: 'Quraysh', nameAr: 'قريش', ayahCount: 4},
  {number: 107, nameEn: 'Al-Maun', nameAr: 'الماعون', ayahCount: 7},
  {number: 108, nameEn: 'Al-Kawthar', nameAr: 'الكوثر', ayahCount: 3},
  {number: 109, nameEn: 'Al-Kafirun', nameAr: 'الكافرون', ayahCount: 6},
  {number: 110, nameEn: 'An-Nasr', nameAr: 'النصر', ayahCount: 3},
  {number: 111, nameEn: 'Al-Masad', nameAr: 'المسد', ayahCount: 5},
  {number: 112, nameEn: 'Al-Ikhlas', nameAr: 'الإخلاص', ayahCount: 4},
  {number: 113, nameEn: 'Al-Falaq', nameAr: 'الفلق', ayahCount: 5},
  {number: 114, nameEn: 'An-Nas', nameAr: 'الناس', ayahCount: 6},
];

// Verified authentic Adhkar & Duas from the Quran and Sahih Sunnah ONLY
export const VERIFIED_ADHKAR: VerifiedDhikrItem[] = [
  // Morning
  {
    id: 'm_subhanallah',
    category: 'morning',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    translation: 'Glory is to Allah and praise is to Him.',
    reference: 'Sahih Muslim 2692',
    targetCount: 100,
  },
  {
    id: 'm_asbahna',
    category: 'morning',
    arabic: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ',
    translation: 'O Allah, by Your leave we have reached the morning and by Your leave we have reached the evening, by Your leave we live and die and unto You is our resurrection.',
    reference: 'Sunan Abi Dawud 5068',
    targetCount: 1,
  },
  {
    id: 'm_raditu',
    category: 'morning',
    arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    translation: 'I am pleased with Allah as a Lord, and Islam as a religion, and Muhammad (peace and blessings of Allah be upon him) as a Prophet.',
    reference: 'Sunan Abi Dawud 5072',
    targetCount: 3,
  },
  {
    id: 'm_ikhlas',
    category: 'morning',
    arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
    translation: 'Say, He is Allah, the One. Allah, the Eternal Refuge. He neither begets nor is born, nor is there to Him any equivalent.',
    reference: 'Surah Al-Ikhlas (112:1–4) · Sunan Abi Dawud 5082',
    targetCount: 3,
  },
  // Evening
  {
    id: 'e_amsayna',
    category: 'evening',
    arabic: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ',
    translation: 'O Allah, by Your leave we have reached the evening and by Your leave we have reached the morning, by Your leave we live and die and unto You is our return.',
    reference: 'Sunan Abi Dawud 5068',
    targetCount: 1,
  },
  {
    id: 'e_bismillah',
    category: 'evening',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    translation: 'In the name of Allah, with whose name nothing is harmed on earth nor in the heavens, and He is the All-Hearing, the All-Knowing.',
    reference: 'Sunan Abi Dawud 5088',
    targetCount: 3,
  },
  {
    id: 'e_subhanallah',
    category: 'evening',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    translation: 'Glory is to Allah and praise is to Him.',
    reference: 'Sahih Muslim 2692',
    targetCount: 100,
  },
  // After Prayer
  {
    id: 'ap_istighfar',
    category: 'after_prayer',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    translation: 'I seek the forgiveness of Allah.',
    reference: 'Sahih Muslim 591',
    targetCount: 3,
  },
  {
    id: 'ap_salam',
    category: 'after_prayer',
    arabic: 'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    translation: 'O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of majesty and honor.',
    reference: 'Sahih Muslim 591',
    targetCount: 1,
  },
  {
    id: 'ap_tasbih',
    category: 'after_prayer',
    arabic: 'سُبْحَانَ اللَّهِ',
    translation: 'Glory be to Allah.',
    reference: 'Sahih Muslim 597',
    targetCount: 33,
  },
  {
    id: 'ap_tahmid',
    category: 'after_prayer',
    arabic: 'الْحَمْدُ لِلَّهِ',
    translation: 'All praise is due to Allah.',
    reference: 'Sahih Muslim 597',
    targetCount: 33,
  },
  {
    id: 'ap_takbir',
    category: 'after_prayer',
    arabic: 'اللَّهُ أَكْبَرُ',
    translation: 'Allah is the Greatest.',
    reference: 'Sahih Muslim 597',
    targetCount: 33,
  },
  // Before Sleep
  {
    id: 's_bismika',
    category: 'sleep',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    translation: 'In Your name, O Allah, I die and I live.',
    reference: 'Sahih al-Bukhari 6324',
    targetCount: 1,
  },
  {
    id: 's_tasbih_fatimah',
    category: 'sleep',
    arabic: 'سُبْحَانَ اللَّهِ (٣٣) · الْحَمْدُ لِلَّهِ (٣٣) · اللَّهُ أَكْبَرُ (٣٤)',
    translation: 'Glory be to Allah (33), all praise is due to Allah (33), Allah is the Greatest (34).',
    reference: 'Sahih al-Bukhari 6318',
    targetCount: 1,
  },
  {
    id: 's_falaq',
    category: 'sleep',
    arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
    translation: 'Say, I seek refuge in the Lord of daybreak, from the evil of that which He created, and from the evil of darkness when it settles, and from the evil of the blowers in knots, and from the evil of an envier when he envies.',
    reference: 'Surah Al-Falaq (113:1–5) · Sahih al-Bukhari 5017',
    targetCount: 3,
  },
  // Daily Duas
  {
    id: 'dd_rabbana_atina',
    category: 'daily_dua',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    translation: 'Our Lord, give us in this world that which is good and in the Hereafter that which is good and protect us from the punishment of the Fire.',
    reference: 'Surah Al-Baqarah (2:201)',
    targetCount: 1,
  },
  {
    id: 'dd_ilm',
    category: 'daily_dua',
    arabic: 'رَّبِّ زِدْنِي عِلْمًا',
    translation: 'My Lord, increase me in knowledge.',
    reference: 'Surah Ta-Ha (20:114)',
    targetCount: 1,
  },
  {
    id: 'dd_guidance',
    category: 'daily_dua',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى',
    translation: 'O Allah, indeed I ask You for guidance, piety, chastity, and self-sufficiency.',
    reference: 'Sahih Muslim 2721',
    targetCount: 1,
  },
  {
    id: 'dd_nafi',
    category: 'daily_dua',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    translation: 'O Allah, I ask You for beneficial knowledge, wholesome provision, and deeds that will be accepted.',
    reference: 'Sunan Ibn Majah 925',
    targetCount: 1,
  },
  {
    id: 'dd_la_tuzigh',
    category: 'daily_dua',
    arabic: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ',
    translation: 'Our Lord, let not our hearts deviate after You have guided us and grant us from Yourself mercy. Indeed, You are the Bestower.',
    reference: 'Surah Aal-Imran (3:8)',
    targetCount: 1,
  },
];
