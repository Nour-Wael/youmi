import {Minus, Plus, SlidersHorizontal} from 'lucide-react';
import {useId, useState} from 'react';
import {useLanguage} from '../lib/i18n.tsx';

interface WaterGlassProps {
  amountMl: number;
  glasses: number;
  goalMl: number;
  glassSizeMl: number;
  onAddGlass: () => void;
  onRemoveGlass: () => void;
  onUpdateGoal: (newGoalMl: number) => void;
}

export function WaterGlass({
  amountMl,
  glasses,
  goalMl,
  glassSizeMl,
  onAddGlass,
  onRemoveGlass,
  onUpdateGoal,
}: WaterGlassProps) {
  const {t, formatNumber} = useLanguage();
  const clipId = useId();
  const [rippleKey, setRippleKey] = useState(0);
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftGoal, setDraftGoal] = useState(String(goalMl));

  const pct = Math.max(0, Math.min(1, goalMl > 0 ? amountMl / goalMl : 0));
  const remainingMl = Math.max(0, goalMl - amountMl);
  const goalGlasses = Math.max(1, Math.round(goalMl / glassSizeMl));

  // Glass interior spans y = 34 (top) to y = 178 (bottom)
  const topY = 36;
  const bottomY = 178;
  const liquidTopY = bottomY - (bottomY - topY) * pct;

  const handleAdd = () => {
    setRippleKey((k) => k + 1);
    onAddGlass();
  };

  const handleSaveGoal = () => {
    const parsed = Number(draftGoal);
    if (!Number.isNaN(parsed) && parsed >= 500 && parsed <= 6000) {
      onUpdateGoal(Math.round(parsed / 50) * 50);
    }
    setEditingGoal(false);
  };

  return (
    <div className="youmi-surface paper-grain flex h-full flex-col rounded-3xl p-4 sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-[var(--text-primary)] sm:text-[18px]">
            {t('Water Tracker', 'شرب الميه')}
          </h2>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-muted)] tabular-nums sm:text-[13px]">
            {t(
              `Goal ${goalMl.toLocaleString()} ml · ${goalGlasses} glasses`,
              `الهدف ${formatNumber(goalMl)} مل · ${formatNumber(goalGlasses)} أكواب`,
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraftGoal(String(goalMl));
            setEditingGoal((v) => !v);
          }}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]"
          title={t('Adjust daily water goal', 'تعديل هدف الماء اليومي')}
          aria-label={t('Adjust daily water goal', 'تعديل هدف الماء اليومي')}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </div>

      {editingGoal && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[var(--bg-surface-soft)] p-2.5">
          <input
            type="number"
            min={500}
            max={6000}
            step={250}
            value={draftGoal}
            onChange={(e) => setDraftGoal(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] tabular-nums"
            aria-label={t('Daily water goal in milliliters', 'هدف الماء اليومي بالمليلتر')}
          />
          <button
            type="button"
            onClick={handleSaveGoal}
            className="whitespace-nowrap rounded-xl bg-[var(--accent-lavender)] px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            {t('Save', 'حفظ')}
          </button>
        </div>
      )}

      {/* Signature Pastel Gouache Illustrated Glass */}
      <div className="relative my-4 flex flex-1 flex-col items-center justify-center">
        <div className="relative flex items-center justify-center">
          <svg
            width="196"
            height="202"
            viewBox="0 0 200 206"
            fill="none"
            role="img"
            aria-label={t(
              `Water glass ${Math.round(pct * 100)} percent full, ${amountMl} milliliters consumed`,
              `كوب الماء ممتلئ بنسبة ${formatNumber(Math.round(pct * 100))}٪، تم شرب ${formatNumber(amountMl)} مل`,
            )}
          >
            <defs>
              <clipPath id={clipId}>
                <path d="M54 28 L146 28 L134 178 Q133 184 126 184 L74 184 Q67 184 66 178 Z" />
              </clipPath>
              <linearGradient id={`${clipId}-water`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#BFD9EE" stopOpacity="0.88" />
                <stop offset="52%" stopColor="#9BC1E2" stopOpacity="0.93" />
                <stop offset="100%" stopColor="#7DA4CC" stopOpacity="0.96" />
              </linearGradient>
              <linearGradient id={`${clipId}-back`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D3E4F3" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#A6C4DF" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id={`${clipId}-glass`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FFF8F0" stopOpacity="0.58" />
                <stop offset="20%" stopColor="#FFF8F0" stopOpacity="0.12" />
                <stop offset="80%" stopColor="#FFF8F0" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#FFF8F0" stopOpacity="0.38" />
              </linearGradient>
            </defs>

            {/* Soft painted coaster / grass wash under glass */}
            <ellipse cx="100" cy="191" rx="64" ry="8" fill="#B8CEB2" opacity="0.28" />
            <ellipse cx="100" cy="190" rx="44" ry="5.5" fill="var(--text-primary)" opacity="0.09" />

            {/* Left gouache botanical sprig */}
            <g opacity="0.92">
              <path d="M52 187 Q38 164 33 136" stroke="#89AA82" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="37" cy="166" rx="9" ry="4.6" transform="rotate(-36 37 166)" fill="#A9C7A1" />
              <ellipse cx="47" cy="154" rx="8" ry="4.2" transform="rotate(28 47 154)" fill="#94B58D" />
              <ellipse cx="29" cy="148" rx="7.5" ry="4" transform="rotate(-48 29 148)" fill="#BDD6B6" />
              {/* Tiny painted blossom */}
              <g transform="translate(33 132)">
                <circle cx="0" cy="-4.5" r="3.2" fill="#F0C1B6" />
                <circle cx="4.3" cy="-1.2" r="3.2" fill="#F0C1B6" />
                <circle cx="2.7" cy="3.8" r="3.2" fill="#F0C1B6" />
                <circle cx="-2.7" cy="3.8" r="3.2" fill="#F0C1B6" />
                <circle cx="-4.3" cy="-1.2" r="3.2" fill="#F0C1B6" />
                <circle cx="0" cy="0" r="2.6" fill="#F2D893" />
              </g>
            </g>

            {/* Right gouache botanical sprig & floating dew droplets */}
            <g opacity="0.9">
              <path d="M148 187 Q162 170 166 146" stroke="#89AA82" strokeWidth="2" strokeLinecap="round" />
              <ellipse cx="163" cy="171" rx="8.5" ry="4.2" transform="rotate(32 163 171)" fill="#A9C7A1" />
              <ellipse cx="155" cy="159" rx="7.5" ry="3.8" transform="rotate(-24 155 159)" fill="#93B48C" />
              <circle cx="166" cy="143" r="3.6" fill="#BDAADF" />
              <circle cx="171" cy="138" r="2.8" fill="#D5C6EC" />
              {/* Soft powder-blue droplets */}
              <path d="M161 72 Q165 78 165 82 A4 4 0 1 1 157 82 Q157 78 161 72 Z" fill="#A9C9E6" opacity="0.72" />
              <path d="M36 86 Q39 90.5 39 93 A3 3 0 1 1 33 93 Q33 90.5 36 86 Z" fill="#BBD6EC" opacity="0.62" />
            </g>

            {/* Subtle glass body backdrop */}
            <path
              d="M52 26 L148 26 L135 179 Q134 186 126 186 L74 186 Q66 186 65 179 Z"
              fill={`url(#${clipId}-glass)`}
              stroke="var(--border-strong)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M54 28 L146 28 L134 178 Q133 184 126 184 L74 184 Q67 184 66 178 Z"
              fill="var(--bg-surface-soft)"
              opacity="0.52"
            />

            {/* Animated Liquid clipped to glass interior */}
            <g clipPath={`url(#${clipId})`}>
              <g
                style={{
                  transform: `translateY(${liquidTopY}px)`,
                  transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {/* Back wave */}
                <g className="water-wave-back">
                  <path
                    d="M25 4 Q62.5 -5 100 4 T175 4 T250 4 T325 4 V180 H25 Z"
                    fill={`url(#${clipId}-back)`}
                  />
                </g>
                {/* Front wave */}
                <g className="water-wave-front">
                  <path
                    d="M25 6 Q62.5 14 100 6 T175 6 T250 6 T325 6 V180 H25 Z"
                    fill={`url(#${clipId}-water)`}
                  />
                </g>
                {/* Warm cream gouache surface highlight */}
                {pct > 0.04 && (
                  <ellipse cx="100" cy="7" rx="38" ry="2.4" fill="#FFF8F0" opacity="0.55" />
                )}
                {/* Subtle rising bubbles when pouring */}
                {pct > 0.1 && (
                  <g key={rippleKey} opacity="0.6">
                    <circle cx="83" cy="36" r="2.3" fill="#FFF8F0" />
                    <circle cx="113" cy="54" r="1.7" fill="#FFF8F0" />
                    <circle cx="97" cy="78" r="2.7" fill="#FFF8F0" />
                  </g>
                )}
              </g>
            </g>

            {/* Subtle measurement ticks */}
            {[0.25, 0.5, 0.75].map((mark) => {
              const y = bottomY - (bottomY - topY) * mark;
              return (
                <line
                  key={mark}
                  x1="125"
                  y1={y}
                  x2="136"
                  y2={y}
                  stroke="var(--text-muted)"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.45"
                />
              );
            })}

            {/* Warm gouache glass highlight */}
            <path d="M63 40 L70 166" stroke="#FFF8F0" strokeWidth="5.5" strokeLinecap="round" opacity="0.5" />
            <path d="M136 42 L131 118" stroke="#FFF8F0" strokeWidth="2.4" strokeLinecap="round" opacity="0.34" />

            {/* Glass rim ellipse */}
            <ellipse
              cx="100"
              cy="26"
              rx="48"
              ry="7"
              fill="#FFF8F0"
              fillOpacity="0.28"
              stroke="var(--border-strong)"
              strokeWidth="2.4"
            />
          </svg>

          {/* Ripple feedback ring on add */}
          {rippleKey > 0 && (
            <span
              key={rippleKey}
              className="animate-ripple pointer-events-none absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#9BC1E2]/70"
            />
          )}
        </div>

        <div className="mt-1.5 text-center">
          <div className="text-2xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
            {formatNumber(amountMl)}{' '}
            <span className="text-sm font-medium text-[var(--text-muted)]">{t('ml', 'مل')}</span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
            {remainingMl === 0
              ? t('Daily goal reached — lovely work.', 'وصلتِ لهدفك اليومي — أحسنتِ!')
              : t(
                  `${glasses} glasses logged · ${remainingMl.toLocaleString()} ml left`,
                  `${formatNumber(glasses)} أكواب · متبقي ${formatNumber(remainingMl)} مل`,
                )}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onRemoveGlass}
          disabled={amountMl <= 0}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tint-lavender)] disabled:cursor-not-allowed disabled:opacity-40"
          title={t('Remove one glass', 'إنقاص كوب')}
          aria-label={t('Remove one glass', 'إنقاص كوب')}
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleAdd}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-4 text-sm font-semibold text-white transition-all hover:opacity-92 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="min-w-0 leading-tight text-center">
            {t(`Add glass (${glassSizeMl} ml)`, `إضافة كوب (${formatNumber(glassSizeMl)} مل)`)}
          </span>
        </button>
      </div>
    </div>
  );
}
