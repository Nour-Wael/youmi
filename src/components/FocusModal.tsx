import {Pause, Play, RotateCcw} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useLanguage} from '../lib/i18n.tsx';
import {Modal} from './ui/Modal.tsx';

interface FocusModalProps {
  open: boolean;
  onClose: () => void;
  onCompleteSession: (minutes: number, label: string) => Promise<void>;
  totalTodayMinutes: number;
}

const PRESETS = [15, 25, 45];

export function FocusModal({open, onClose, onCompleteSession, totalTodayMinutes}: FocusModalProps) {
  const {t, formatNumber} = useLanguage();
  const [minutes, setMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const defaultLabel = t('Quiet deep work', 'جلسة تركيز هادئة');

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const handleSelectPreset = (m: number) => {
    setRunning(false);
    setMinutes(m);
    setSecondsLeft(m * 60);
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(minutes * 60);
  };

  const handleLogNow = async () => {
    const elapsed = Math.max(1, Math.round((minutes * 60 - secondsLeft) / 60) || minutes);
    setSaving(true);
    try {
      await onCompleteSession(elapsed, label.trim() || defaultLabel);
      setRunning(false);
      setSecondsLeft(minutes * 60);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const mm = formatNumber(Math.floor(secondsLeft / 60), {minimumIntegerDigits: 2});
  const ss = formatNumber(secondsLeft % 60, {minimumIntegerDigits: 2});
  const pct = minutes * 60 > 0 ? 1 - secondsLeft / (minutes * 60) : 0;
  const r = 82;
  const circ = 2 * Math.PI * r;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Focus session', 'جلسة تركيز')}
      subtitle={t(
        `Logged today: ${totalTodayMinutes} min`,
        `المسجل اليوم: ${formatNumber(totalTodayMinutes)} دقيقة`,
      )}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col items-center">
        <div className="mb-5 flex items-center gap-1 rounded-2xl bg-[var(--bg-surface-soft)] p-1">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handleSelectPreset(p)}
              className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                minutes === p
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(`${p} min`, `${formatNumber(p)} د`)}
            </button>
          ))}
        </div>

        <div className="relative flex h-52 w-52 items-center justify-center">
          <svg width="208" height="208" viewBox="0 0 208 208" className="-rotate-90" aria-hidden="true">
            <circle cx="104" cy="104" r={r} fill="none" stroke="var(--bg-tint-lavender)" strokeWidth="10" />
            <circle
              cx="104"
              cy="104"
              r={r}
              fill="none"
              stroke="var(--accent-lavender)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - pct)}
              style={{transition: 'stroke-dashoffset 450ms linear'}}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span dir="ltr" className="text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
              {mm}:{ss}
            </span>
            <span className="mt-1 text-base text-[var(--text-muted)]">
              {secondsLeft === 0
                ? t('Session complete', 'اكتملت الجلسة')
                : running
                  ? t('Stay gently present', 'ابقي حاضرة بهدوء')
                  : t('Ready when you are', 'جاهزة عندما تكونين')}
            </span>
          </div>
        </div>

        <div className="mt-5 w-full">
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            {t('What are you focusing on?', 'على ماذا تركزين الآن؟')}
          </label>
          <input
            type="text"
            dir="auto"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={120}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            placeholder={t('e.g., Reading, writing, morning planning', 'مثال: قراءة، كتابة، تخطيط الصباح')}
          />
        </div>

        <div className="mt-6 flex w-full flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <button
            type="button"
            onClick={handleReset}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
            aria-label={t('Reset timer', 'إعادة المؤقت')}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRunning((rState) => !rState)}
            className="flex h-11 min-w-[140px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-92"
          >
            {running ? <Pause className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0" />}
            <span className="truncate">{running ? t('Pause', 'إيقاف مؤقت') : t('Start timer', 'بدء المؤقت')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogNow()}
            disabled={saving}
            className="h-11 w-full shrink-0 whitespace-nowrap rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-sage)] disabled:opacity-50 sm:w-auto"
          >
            {saving ? t('Saving...', 'جارٍ الحفظ...') : t('Log session', 'حفظ الجلسة')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
