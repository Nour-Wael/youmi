import {Check, Moon, Trash2} from 'lucide-react';
import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {computeDurationMinutes} from '../../lib/dateUtils.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {SELF_CARE_LABELS, translateLookup} from '../../lib/translations.ts';
import type {SleepLog, WellnessLog} from '../../types/planner.ts';

interface WellnessSleepViewProps {
  todayIso: string;
  wellnessLogs: WellnessLog[];
  sleepLogs: SleepLog[];
  onSaveWellness: (date: string, payload: Omit<WellnessLog, 'id' | 'date'>) => Promise<void>;
  onAddSleep: (payload: Omit<SleepLog, 'id'>) => Promise<void>;
  onDeleteSleep: (id: number) => Promise<void>;
}

const SELF_CARE_IDEAS = [
  'Morning sunlight',
  'Herbal tea',
  'Stretching',
  'No screens 30m before bed',
  'Fresh air walk',
  'Warm shower or bath',
  'Deep breaths',
  'Kind self-talk',
];

export function WellnessSleepView({
  todayIso,
  wellnessLogs,
  sleepLogs,
  onSaveWellness,
  onAddSleep,
  onDeleteSleep,
}: WellnessSleepViewProps) {
  const {mode, t, bi, formatShortDate, formatNumber, formatTime} = useLanguage();
  const existing = wellnessLogs.find((w) => w.date === todayIso);
  const [energy, setEnergy] = useState(existing?.energy ?? 4);
  const [stress, setStress] = useState(existing?.stress ?? 2);
  const [calm, setCalm] = useState(existing?.calm ?? 4);
  const [selfCare, setSelfCare] = useState<string[]>(existing?.selfCare ?? []);
  const [reflection, setReflection] = useState(existing?.reflection ?? '');
  const [savedMsg, setSavedMsg] = useState('');

  // Breathing timer state
  const [breathing, setBreathing] = useState(false);
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');

  // Sleep log form
  const [sleepDate, setSleepDate] = useState(todayIso);
  const [bedtime, setBedtime] = useState('22:45');
  const [wakeTime, setWakeTime] = useState('07:00');
  const [quality, setQuality] = useState(4);
  const [sleepNotes, setSleepNotes] = useState('');

  useEffect(() => {
    if (!breathing) return;
    let tick = 0;
    setPhase('Inhale');
    const id = window.setInterval(() => {
      tick = (tick + 1) % 3;
      setPhase(tick === 0 ? 'Inhale' : tick === 1 ? 'Hold' : 'Exhale');
    }, 4000);
    return () => window.clearInterval(id);
  }, [breathing]);

  const toggleSelfCare = (item: string) => {
    setSelfCare((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const handleSaveCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    await onSaveWellness(todayIso, {energy, stress, calm, selfCare, reflection});
    setSavedMsg(t('Check-in saved.', 'تم حفظ التقييم اليومي.'));
    window.setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleAddSleep = async (e: FormEvent) => {
    e.preventDefault();
    const durationMinutes = computeDurationMinutes(bedtime, wakeTime);
    await onAddSleep({
      date: sleepDate,
      bedtime,
      wakeTime,
      durationMinutes,
      quality,
      notes: sleepNotes.trim(),
    });
    setSleepNotes('');
  };

  const avgSleepHours = useMemo(() => {
    if (sleepLogs.length === 0) return '0.0';
    const avgMin = sleepLogs.slice(0, 7).reduce((a, b) => a + b.durationMinutes, 0) / Math.min(7, sleepLogs.length);
    return (avgMin / 60).toFixed(1);
  }, [sleepLogs]);

  const phaseLabel =
    phase === 'Inhale'
      ? t('Inhale', 'شهيق')
      : phase === 'Hold'
        ? t('Hold', 'حبس')
        : t('Exhale', 'زفير');

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-normal text-[var(--text-primary)] sm:text-3xl">
          {t('Wellness & Sleep', 'العافية والنوم')}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t('Notice your energy, pause to breathe, and care for restful nights.', 'انتبهي لطاقتكِ، وخذي لحظة للتنفس، واهتمي بليالٍ هادئة ومريحة.')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Check-in */}
        <form onSubmit={(e) => void handleSaveCheckIn(e)} className="youmi-surface space-y-5 rounded-3xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('Daily wellness check-in', 'تقييم العافية اليومي')}</h2>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">{formatShortDate(todayIso)}</span>
          </div>

          <div className="space-y-4">
            {[
              {label: t('Energy level', 'مستوى الطاقة'), value: energy, set: setEnergy},
              {label: t('Calm & ease', 'الهدوء والسكينة'), value: calm, set: setCalm},
              {label: t('Stress load', 'مستوى التوتر'), value: stress, set: setStress},
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-[var(--text-primary)]">{item.label}</span>
                  <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                    {formatNumber(item.value)} / {formatNumber(5)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={item.value}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--accent-lavender)]"
                  aria-label={item.label}
                />
              </div>
            ))}
          </div>

          <div>
            <p className="mb-2.5 text-xs font-medium text-[var(--text-secondary)]">{t("Today's self-care", 'عنايتكِ بنفسكِ اليوم')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SELF_CARE_IDEAS.map((item) => {
                const active = selfCare.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleSelfCare(item)}
                    className={`flex min-w-0 items-center gap-2 rounded-2xl border px-3 py-2.5 text-start text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--accent-sage)] bg-[var(--bg-tint-sage)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/50 text-[var(--text-secondary)]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        active ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white' : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span className="truncate py-0.5">{translateLookup(SELF_CARE_LABELS, item, mode)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            dir="auto"
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            rows={2}
            placeholder={t('How is your body and mind asking to be cared for today?', 'بماذا يحتاج جسدكِ وروحكِ أن تعتني به اليوم؟')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />

          <div className="flex items-center justify-end gap-3">
            {savedMsg && <span className="text-xs font-medium text-[var(--accent-sage)]">{savedMsg}</span>}
            <button
              type="submit"
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {t('Save check-in', 'حفظ التقييم')}
            </button>
          </div>
        </form>

        {/* Guided Breathing Companion */}
        <section className="youmi-surface flex flex-col items-center justify-center rounded-3xl p-6 text-center lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('Quiet breathing pause', 'وقفة تنفس هادئة')}</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {mode === 'ar'
              ? `${formatNumber(4)} ثوانٍ شهيق · ${formatNumber(4)} ثوانٍ حبس · ${formatNumber(4)} ثوانٍ زفير`
              : '4-second inhale · 4-second hold · 4-second exhale'}
          </p>

          <div className="relative my-8 flex h-44 w-44 items-center justify-center">
            <div
              className={`h-32 w-32 rounded-full bg-gradient-to-br from-[#EAE3F6] via-[#F1C5D0] to-[#B8CEB2] opacity-80 ${
                breathing ? 'animate-breathe' : ''
              }`}
            />
            <span className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} absolute font-semibold text-[#51445F]`}>
              {breathing ? phaseLabel : t('Ready', 'مستعدة')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setBreathing((b) => !b)}
            className="rounded-2xl bg-[var(--accent-lavender)] px-6 py-2.5 text-sm font-semibold text-white"
          >
            {breathing ? t('Finish pause', 'إنهاء الوقفة') : t('Begin breathing', 'ابدئي التنفس')}
          </button>
        </section>
      </div>

      {/* Sleep Tracking */}
      <section className="youmi-surface rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]">
              <Moon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('Sleep tracker', 'متتبع النوم')}</h2>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {mode === 'ar'
                  ? `المتوسط الأخير: ${formatNumber(Number(avgSleepHours))} ساعة / ليلة`
                  : `Recent average: ${avgSleepHours} hrs / night`}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleAddSleep(e)} className="grid grid-cols-1 gap-3 rounded-2xl bg-[var(--bg-surface-soft)] p-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 sm:items-end">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">{t('Date', 'التاريخ')}</label>
            <input type="date" value={sleepDate} onChange={(e) => setSleepDate(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs tabular-nums" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">{t('Bedtime', 'وقت النوم')}</label>
            <input type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs tabular-nums" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">{t('Wake up', 'الاستيقاظ')}</label>
            <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs tabular-nums" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">{t('Restfulness (1–5)', 'جودة النوم (١–٥)')}</label>
            <select value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs">
              {[5, 4, 3, 2, 1].map((q) => (
                <option key={q} value={q}>{formatNumber(q)} / {formatNumber(5)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">{t('Note', 'ملاحظة')}</label>
            <input type="text" dir="auto" value={sleepNotes} onChange={(e) => setSleepNotes(e.target.value)} placeholder={t('Optional...', 'اختياري...')} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs" />
          </div>
          <button type="submit" className="h-[34px] rounded-xl bg-[var(--accent-lavender)] px-4 text-xs font-semibold text-white">
            {t('Log night', 'تسجيل النوم')}
          </button>
        </form>

        <div className="mt-5 divide-y divide-[var(--border-subtle)]">
          {sleepLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--text-muted)]">{t('No sleep entries yet.', 'لا توجد سجلات نوم بعد.')}</p>
          ) : (
            sleepLogs.slice(0, 10).map((s) => {
              const hrs = Number((s.durationMinutes / 60).toFixed(1));
              return (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatShortDate(s.date)} · {formatNumber(hrs)} {t('hrs', 'ساعة')}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {formatTime(s.bedtime)} – {formatTime(s.wakeTime)} · {t('Quality', 'الجودة')} {formatNumber(s.quality)}/{formatNumber(5)}
                      {s.notes ? ` · ${s.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-[var(--bg-surface-soft)] sm:block">
                      <div
                        className="h-full rounded-full bg-[var(--accent-lavender)]"
                        style={{width: `${Math.min(100, Math.round((s.durationMinutes / 540) * 100))}%`}}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteSleep(s.id)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[#B35D72]"
                      aria-label={t('Delete sleep log', 'حذف سجل النوم')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
