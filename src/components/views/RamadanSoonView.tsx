import {MoonStar} from 'lucide-react';
import {useLanguage} from '../../lib/i18n.tsx';

const RAMADAN_ART = '/src/assets/images/storybook_ramadan_soon_1798052952696.jpg';

export function RamadanSoonView() {
  const {mode} = useLanguage();

  return (
    <section className="animate-fade-rise mx-auto flex min-h-[72vh] max-w-4xl flex-col items-center justify-center px-2 py-6">
      <div className="youmi-surface relative w-full overflow-hidden rounded-[32px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_24px_60px_-28px_rgba(81,68,95,0.28)]">
        {/* Pastel Gouache Storybook Ramadan Illustration */}
        <div className="relative h-72 w-full overflow-hidden sm:h-96">
          <img
            src={RAMADAN_ART}
            alt={mode === 'ar' ? 'رسم هادئ لمسجد تحت هلال مضيء وفوانيس' : 'Soft pastel gouache illustration of a peaceful mosque under a crescent moon and glowing lanterns'}
            className="h-full w-full object-cover object-center"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(35,28,48,0.08) 0%, rgba(35,28,48,0.12) 45%, var(--bg-surface) 100%)',
            }}
          />
          {/* Subtle floating SOON badge */}
          <div
            className={`absolute top-5 end-5 flex items-center gap-1.5 rounded-full border border-white/60 bg-white/85 px-4 py-1.5 text-xs font-bold text-[#6B548B] shadow-sm backdrop-blur-md ${
              mode === 'ar' ? 'tracking-normal leading-snug' : 'tracking-[0.14em]'
            }`}
          >
            <MoonStar className="h-3.5 w-3.5 text-[#A995D1]" />
            <span>{mode === 'ar' ? 'قريبًا' : 'SOON'}</span>
          </div>
        </div>

        {/* Serene Bilingual Coming Soon Copy */}
        <div className="relative -mt-6 flex flex-col items-center px-6 pb-12 text-center sm:px-12 sm:pb-14">
          <span
            className={`mb-3 inline-flex items-center rounded-full bg-[var(--bg-tint-lavender)] px-3.5 py-1 text-xs font-bold text-[var(--accent-lavender)] ${
              mode === 'ar' ? 'tracking-normal leading-snug' : 'tracking-[0.16em] uppercase'
            }`}
          >
            {mode === 'ar' ? 'رمضان · قريبًا' : 'Ramadan · SOON'}
          </span>

          {(mode === 'en' || mode === 'mixed') && (
            <h1 className="text-[32px] leading-[1.28] font-bold tracking-tight text-[var(--text-primary)] sm:text-[38px]">
              Ramadan is coming soon 🌙
            </h1>
          )}

          {(mode === 'ar' || mode === 'mixed') && (
            <h2
              dir="rtl"
              className={`font-arabic font-bold text-[var(--text-primary)] ${
                mode === 'ar'
                  ? 'text-[32px] leading-[1.5] sm:text-[40px]'
                  : 'mt-2 text-[22px] leading-[1.55] text-[var(--accent-lavender)] sm:text-[28px]'
              }`}
            >
              رمضان قريبًا
            </h2>
          )}

          <div className="mt-5 max-w-md space-y-2.5">
            {(mode === 'en' || mode === 'mixed') && (
              <p className="text-[15px] leading-relaxed text-[var(--text-secondary)] sm:text-[17px]">
                A little space for your Ramadan journey is being prepared.
              </p>
            )}
            {(mode === 'ar' || mode === 'mixed') && (
              <p dir="rtl" className="font-arabic text-[15px] leading-[1.85] text-[var(--text-muted)] sm:text-[17px]">
                مساحة جميلة لرحلتك في رمضان، قريبًا.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
