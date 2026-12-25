import {Check, Plus, Trash2} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {addDays} from '../../lib/dateUtils.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {INTENSITY_LABELS, WORKOUT_TYPE_LABELS, translateLookup} from '../../lib/translations.ts';
import type {Workout} from '../../types/planner.ts';

interface FitnessViewProps {
  todayIso: string;
  workouts: Workout[];
  onAddWorkout: (data: Omit<Workout, 'id'>) => Promise<void>;
  onToggleWorkout: (id: number, completed: boolean) => Promise<void>;
  onDeleteWorkout: (id: number) => Promise<void>;
}

const TYPES = ['Walking', 'Pilates', 'Yoga', 'Strength', 'Running', 'Stretch', 'Cycling'];

export function FitnessView({
  todayIso,
  workouts,
  onAddWorkout,
  onToggleWorkout,
  onDeleteWorkout,
}: FitnessViewProps) {
  const {mode, t, bi, formatShortDate, formatNumber} = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso);
  const [type, setType] = useState('Walking');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [intensity, setIntensity] = useState<Workout['intensity']>('moderate');
  const [notes, setNotes] = useState('');

  const weekStart = addDays(todayIso, -6);
  const weeklyMinutes = useMemo(
    () =>
      workouts
        .filter((w) => w.date >= weekStart && w.completed)
        .reduce((acc, w) => acc + w.durationMinutes, 0),
    [workouts, weekStart],
  );
  const weeklySessions = workouts.filter((w) => w.date >= weekStart && w.completed).length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddWorkout({
      title: title.trim(),
      date,
      type,
      durationMinutes: Number(durationMinutes) || 30,
      intensity,
      notes: notes.trim(),
      completed: true,
    });
    setTitle('');
    setNotes('');
  };

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-normal text-[var(--text-primary)] sm:text-3xl">
          {t('Fitness & Movement', 'اللياقة والحركة')}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t('Celebrate every walk, stretch, and strength session that moves your body kindly.', 'احتفي بكل نزهة مشي وتمرين إطالة وقوة يمنح جسدكِ النشاط بلطف.')}
        </p>
      </div>

      <div className="youmi-surface grid grid-cols-3 gap-2.5 rounded-3xl p-4 sm:gap-4 sm:p-5">
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Last 7 days', 'آخر ٧ أيام')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
            {formatNumber(weeklyMinutes)} <span className="text-sm font-medium text-[var(--text-muted)]">{t('min', 'دقيقة')}</span>
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Sessions completed', 'الجلسات المكتملة')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(weeklySessions)}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Total logged', 'إجمالي المسجل')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(workouts.length)}</p>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="youmi-surface grid grid-cols-1 gap-3 rounded-3xl p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-6 lg:items-end">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{t('Workout or movement', 'التمرين أو النشاط')}</label>
          <input
            type="text"
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('e.g., Sunset park walk', 'مثال: مشي لطيف وقت الغروب')}
            required
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{t('Type', 'النوع')}</label>
          <select value={type} onChange={(e) => setType(e.target.value)} className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm">
            {TYPES.map((tp) => <option key={tp} value={tp}>{translateLookup(WORKOUT_TYPE_LABELS, tp, mode)}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{t('Minutes', 'الدقائق')}</label>
          <input type="number" min={5} max={360} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm tabular-nums" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">{t('Intensity', 'الشدة')}</label>
          <select value={intensity} onChange={(e) => setIntensity(e.target.value as Workout['intensity'])} className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm">
            <option value="gentle">{translateLookup(INTENSITY_LABELS, 'gentle', mode)}</option>
            <option value="moderate">{translateLookup(INTENSITY_LABELS, 'moderate', mode)}</option>
            <option value="vigorous">{translateLookup(INTENSITY_LABELS, 'vigorous', mode)}</option>
          </select>
        </div>
        <button type="submit" className="flex h-[38px] items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent-lavender)] px-4 text-sm font-semibold text-white">
          <Plus className="h-4 w-4" /> {t('Log', 'تسجيل')}
        </button>
        <div className="sm:col-span-2 lg:col-span-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs tabular-nums" />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <input type="text" dir="auto" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('Notes (how you felt, route, or focus)...', 'ملاحظات (شعوركِ، المسار، أو تركيزكِ)...')} className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-xs" />
        </div>
      </form>

      <div className="youmi-surface rounded-3xl p-5 sm:p-6">
        <h2 className="mb-3 text-base font-semibold text-[var(--text-primary)]">{t('Movement history', 'سجل الحركة والتمارين')}</h2>
        {workouts.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--text-muted)]">{t('No workouts logged yet.', 'لم تسجّلي أي تمرين بعد.')}</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {workouts.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => void onToggleWorkout(w.id, !w.completed)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      w.completed
                        ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                    }`}
                    aria-label={w.title}
                  >
                    {w.completed && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </button>
                  <div className="min-w-0">
                    <p dir="auto" className="truncate py-0.5 text-sm font-semibold text-[var(--text-primary)]">{w.title}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {formatShortDate(w.date)} · {translateLookup(WORKOUT_TYPE_LABELS, w.type, mode)} · {formatNumber(w.durationMinutes)} {t('min', 'د')} · {translateLookup(INTENSITY_LABELS, w.intensity, mode)}
                      {w.notes ? ` · ${w.notes}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteWorkout(w.id)}
                  className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[#B35D72]"
                  aria-label={t('Delete workout', 'حذف التمرين')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
