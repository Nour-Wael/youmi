import {Edit2, Plus, Trash2} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {
  FLOWER_CATALOG,
  addDays,
  calculateHabitStreak,
  calculateOrchardStage,
  fromIsoDate,
} from '../../lib/dateUtils.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {FLOWER_LABELS, FREQUENCY_LABELS, ORCHARD_STAGE_LABELS, translateLookup} from '../../lib/translations.ts';
import {getDefaultSelectedDaysForFrequency, WEEKDAY_OPTIONS} from '../../lib/spiritualCompanion.ts';
import type {FlowerType, Habit, HabitLog} from '../../types/planner.ts';
import {FlowerIcon, OrchardTree} from '../BotanicalSVGs.tsx';
import {Modal} from '../ui/Modal.tsx';

interface HabitsOrchardViewProps {
  todayIso: string;
  habits: Habit[];
  habitLogs: HabitLog[];
  onToggleHabit: (habitId: number, date: string) => void;
  onCreateHabit: (data: Omit<Habit, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateHabit: (id: number, data: Partial<Omit<Habit, 'id' | 'createdAt'>>) => Promise<void>;
  onDeleteHabit: (id: number) => Promise<void>;
}

const COLOR_SWATCHES = ['#F0BAC4', '#AE9AD6', '#A6C49E', '#EDD084', '#EBB9A8', '#DC92A1', '#A5C2DC', '#E5A8BE'];

export function HabitsOrchardView({
  todayIso,
  habits,
  habitLogs,
  onToggleHabit,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit,
}: HabitsOrchardViewProps) {
  const {t, bi, mode, formatDate, formatNumber} = useLanguage();
  const [tab, setTab] = useState<'habits' | 'orchard'>('habits');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [recentBlooms, setRecentBlooms] = useState<Record<string, number>>({});

  // Form state
  const [name, setName] = useState('');
  const [flowerType, setFlowerType] = useState<FlowerType>('cherry');
  const [color, setColor] = useState('#F1C5D0');
  const [frequency, setFrequency] = useState<'daily' | 'weekdays' | 'weekends' | 'weekly'>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [reminderTime, setReminderTime] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const last7Days = useMemo(() => Array.from({length: 7}, (_, i) => addDays(todayIso, i - 6)), [todayIso]);

  const logKeySet = useMemo(
    () => new Set(habitLogs.map((l) => `${l.habitId}:${l.date}`)),
    [habitLogs],
  );

  const totalByHabit = useMemo(() => {
    const map = new Map<number, number>();
    for (const l of habitLogs) {
      map.set(l.habitId, (map.get(l.habitId) ?? 0) + 1);
    }
    return map;
  }, [habitLogs]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setFlowerType('cherry');
    setColor('#F1C5D0');
    setFrequency('daily');
    setSelectedDays([0, 1, 2, 3, 4, 5, 6]);
    setReminderTime('');
    setDescription('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (h: Habit) => {
    setEditing(h);
    setName(h.name);
    setFlowerType(h.flowerType);
    setColor(h.color);
    setFrequency(h.frequency);
    setSelectedDays(h.selectedDays ?? getDefaultSelectedDaysForFrequency(h.frequency));
    setReminderTime(h.reminderTime);
    setDescription(h.description);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give your habit a name.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        flowerType,
        color,
        frequency,
        selectedDays,
        reminderTime,
        description: description.trim(),
      };
      if (editing) {
        await onUpdateHabit(editing.id, payload);
      } else {
        await onCreateHabit(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save habit.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = (habitId: number, date: string) => {
    const key = `${habitId}:${date}`;
    if (!logKeySet.has(key)) {
      setRecentBlooms((prev) => ({...prev, [key]: Date.now()}));
    }
    onToggleHabit(habitId, date);
  };

  const todayBloomedCount = habits.filter((h) => logKeySet.has(`${h.id}:${todayIso}`)).length;
  const totalOrchardCompletions = habitLogs.length;

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] leading-[1.35] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
            {t('My Habits', 'عاداتي')}
          </h1>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)] sm:text-[15px]">
            {t(
              'Every gentle completion blooms a flower and nurtures your growing orchard.',
              'كل خطوة لطيفة تفتح زهرة وتروي بستانك الصغير.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-2xl bg-[var(--bg-surface)] p-1 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setTab('habits')}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'habits'
                  ? 'bg-[var(--accent-lavender)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('Flowers', 'الزهور')}
            </button>
            <button
              type="button"
              onClick={() => setTab('orchard')}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'orchard'
                  ? 'bg-[var(--accent-sage)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('Orchard', 'البستان')}
            </button>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92"
          >
            <Plus className="h-4 w-4" /> {t('New habit', 'عادة جديدة')}
          </button>
        </div>
      </div>

      {/* Quiet Summary Strip */}
      <div className="youmi-surface grid grid-cols-3 gap-2.5 rounded-3xl p-4 sm:gap-4 sm:p-5">
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Bloomed today', 'تفتحت اليوم')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
            <span dir="ltr" className="inline-block">
              {formatNumber(todayBloomedCount)}
              <span className="text-sm font-medium text-[var(--text-muted)]"> / {formatNumber(habits.length)}</span>
            </span>
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Orchard trees', 'أشجار البستان')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(habits.length)}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Total blooms kept', 'إجمالي التفتح')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(totalOrchardCompletions)}</p>
        </div>
      </div>

      {habits.length === 0 ? (
        <div className="youmi-surface paper-grain flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
          <div className="h-32 w-32 overflow-hidden rounded-3xl bg-[#FFF8F0] p-1 shadow-[0_10px_24px_-14px_rgba(81,68,95,0.28)]">
            <img
              src="/src/assets/images/storybook_empty_garden_1798052435165.jpg"
              alt={t('Watercolor watering can and garden flowers', 'رسم إبريق سقي وزهور حديقة')}
              className="h-full w-full rounded-[20px] object-cover"
            />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-[var(--text-primary)]">
            {t('Your garden is ready to plant', 'حديقتك جاهزة للزراعة')}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-[var(--text-muted)]">
            {t(
              'Pick a flower for a small daily ritual. Every time you show up, it opens and your orchard tree grows taller.',
              'اختاري زهرة لعادة يومية لطيفة، وفي كل مرة تنجزينها تتفتح وتكبر شجرتك في البستان.',
            )}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
          >
            {t('Plant first habit', 'ازرعي أول عادة')}
          </button>
        </div>
      ) : tab === 'habits' ? (
        <div className="space-y-4">
          {habits.map((h) => {
            const streak = calculateHabitStreak(h.id, habitLogs, todayIso);
            const total = totalByHabit.get(h.id) ?? 0;
            const todayKey = `${h.id}:${todayIso}`;
            const doneToday = logKeySet.has(todayKey);

            return (
              <div
                key={h.id}
                className="youmi-surface flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggle(h.id, todayIso)}
                    className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border transition-all active:scale-95 ${
                      doneToday
                        ? 'border-[var(--border-strong)] bg-[var(--bg-tint-lavender)]/55'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] hover:border-[var(--accent-lavender)]'
                    }`}
                    aria-label={doneToday ? `Unbloom ${h.name}` : `Bloom ${h.name}`}
                    aria-pressed={doneToday}
                  >
                    <FlowerIcon
                      key={`${todayKey}-${recentBlooms[todayKey] ?? 0}-${doneToday}`}
                      type={h.flowerType}
                      color={h.color}
                      bloomed={doneToday}
                      size={48}
                      animate={Boolean(recentBlooms[todayKey])}
                    />
                  </button>

                  <div className="min-w-0">
                    <h3 dir="auto" className="truncate text-base font-semibold text-[var(--text-primary)]">{h.name}</h3>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {translateLookup(FREQUENCY_LABELS, h.frequency, mode)}
                      {h.reminderTime ? ` · ${h.reminderTime}` : ''}
                      {' · '}
                      <span className="tabular-nums">{t(`${streak}d streak`, `${formatNumber(streak)} يوم متتالي`)}</span>
                      {' · '}
                      <span className="tabular-nums">{t(`${total} blooms`, `${formatNumber(total)} تفتح`)}</span>
                    </p>
                    {h.description && (
                      <p dir="auto" className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">{h.description}</p>
                    )}
                  </div>
                </div>

                {/* Last 7 days gentle flower history */}
                <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                  <div className="grid w-full grid-cols-7 gap-0.5 sm:flex sm:w-auto sm:items-center sm:gap-1.5">
                    {last7Days.map((iso) => {
                      const key = `${h.id}:${iso}`;
                      const active = logKeySet.has(key);
                      const label = formatDate(iso, {weekday: 'narrow'});
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => handleToggle(h.id, iso)}
                          className={`flex flex-col items-center rounded-xl p-1 transition-colors ${
                            iso === todayIso ? 'bg-[var(--bg-surface-soft)]' : 'hover:bg-[var(--bg-surface-soft)]'
                          }`}
                          title={`${h.name} on ${iso}`}
                          aria-label={`${h.name} on ${iso}: ${active ? 'bloomed' : 'not yet'}`}
                        >
                          <FlowerIcon
                            key={`${key}-${recentBlooms[key] ?? 0}-${active}`}
                            type={h.flowerType}
                            color={h.color}
                            bloomed={active}
                            size={28}
                            animate={Boolean(recentBlooms[key])}
                          />
                          <span className="mt-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(h)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]"
                      aria-label={t(`Edit ${h.name}`, `تعديل ${h.name}`)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteHabit(h.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[#B35D72]"
                      aria-label={t(`Delete ${h.name}`, `حذف ${h.name}`)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Growing Orchard View */
        <div className="space-y-5">
          <div className="youmi-surface overflow-hidden rounded-3xl">
            {/* Illustrated Pastel Gouache Orchard Meadow Banner */}
            <div className="relative flex min-h-[196px] w-full flex-col justify-end overflow-hidden sm:min-h-[220px]">
              <img
                src="/src/assets/images/storybook_orchard_meadow_1798052436241.jpg"
                alt={t('Pastel gouache storybook orchard meadow', 'مرج بستان مرسوم بأسلوب الغواش الباستيل')}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#283329]/78 via-[#283329]/28 to-transparent" />
              <div className="relative z-10 flex flex-col justify-between gap-2 p-5 text-white sm:flex-row sm:items-end sm:p-6 sm:px-8">
                <div>
                  <h2 className="text-xl font-bold drop-shadow-xs sm:text-2xl">
                    {t('Your growing orchard', 'بستانك المتنامي')}
                  </h2>
                  <p className="font-hand mt-0.5 text-2xl text-white/95 drop-shadow-xs">
                    {t(
                      'Missed days only pause the rain — your roots stay safe.',
                      'الأيام الفائتة تهدّئ المطر فقط… أما جذورك فباقية بأمان.',
                    )}
                  </p>
                </div>
                <p className="text-xs text-white/85">
                  {t(
                    'Seedling → Sprout → Sapling → Flowering → Full Canopy',
                    'بذرة ← برعم ← شتلة ← مزهرة ← مورقة بالكامل',
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
              {habits.map((h) => {
                const total = totalByHabit.get(h.id) ?? 0;
                const info = calculateOrchardStage(total);
                const treeMeta = FLOWER_LABELS[h.flowerType];
                const doneToday = logKeySet.has(`${h.id}:${todayIso}`);
                return (
                  <div
                    key={h.id}
                    className="paper-grain flex flex-col rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-b from-[var(--bg-surface-soft)]/55 to-[var(--bg-tint-sage)]/35 p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 dir="auto" className="text-base font-semibold text-[var(--text-primary)]">{h.name}</h3>
                        <p className="text-xs text-[var(--text-muted)]">
                          {treeMeta ? bi(treeMeta.treeName) : t('Garden Tree', 'شجرة الحديقة')} · {bi(ORCHARD_STAGE_LABELS[info.stage])}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle(h.id, todayIso)}
                        className="rounded-xl p-1 transition-transform hover:scale-105"
                        title={doneToday ? t('Watered today', 'سُقيت اليوم') : t('Water this tree today', 'اسقي هذه الشجرة اليوم')}
                      >
                        <FlowerIcon type={h.flowerType} color={h.color} bloomed={doneToday} size={32} />
                      </button>
                    </div>

                    <div className="my-3 flex flex-1 items-end justify-center">
                      <OrchardTree stage={info.stage} accentColor={h.color} size={142} />
                    </div>

                    <div className="mt-2">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                        <span>{t(`${total} total blooms`, `${formatNumber(total)} مرة تفتح`)}</span>
                        <span>
                          {info.stage === 5
                            ? t('Mature canopy', 'مكتملة النمو')
                            : t(`Next stage at ${info.nextMilestone}`, `المرحلة التالية عند ${formatNumber(info.nextMilestone)}`)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(8, Math.round(info.progress * 100))}%`,
                            backgroundColor: h.color,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('Edit habit flower', 'تعديل زهرة العادة') : t('Plant a new habit', 'زراعة عادة جديدة')}
        subtitle={t(
          'Choose a flower species that feels meaningful for this routine.',
          'اختاري نوع الزهرة الأقرب لقلبك لهذه العادة.',
        )}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Habit name', 'اسم العادة')}
            </label>
            <input
              type="text"
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('e.g., Morning walk, Read 15 pages', 'مثال: مشي الصباح، قراءة ١٥ صفحة')}
              maxLength={100}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
              autoFocus
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Flower species', 'نوع الزهرة')}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {FLOWER_CATALOG.map((f) => {
                const selected = flowerType === f.type;
                const flLabel = FLOWER_LABELS[f.type]?.label;
                return (
                  <button
                    key={f.type}
                    type="button"
                    onClick={() => {
                      setFlowerType(f.type);
                      setColor(f.defaultColor);
                    }}
                    className={`flex flex-col items-center rounded-2xl border p-2 text-center transition-colors ${
                      selected
                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/60'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/50 hover:bg-[var(--bg-surface-soft)]'
                    }`}
                  >
                    <FlowerIcon type={f.type} color={selected ? color : f.defaultColor} bloomed size={34} />
                    <span className="mt-1 w-full truncate text-[10px] font-medium text-[var(--text-secondary)]">
                      {flLabel ? (mode === 'ar' ? flLabel.ar : flLabel.en.split(' ')[0]) : f.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Petal tint', 'لون البتلات')}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color === swatch ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]' : ''
                  }`}
                  style={{backgroundColor: swatch}}
                  aria-label={swatch}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                {t('Frequency', 'التكرار')}
              </label>
              <select
                value={frequency}
                onChange={(e) => {
                  const nextFreq = e.target.value as Habit['frequency'];
                  setFrequency(nextFreq);
                  setSelectedDays(getDefaultSelectedDaysForFrequency(nextFreq));
                }}
                className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="daily">{bi(FREQUENCY_LABELS.daily)}</option>
                <option value="weekdays">{bi(FREQUENCY_LABELS.weekdays)}</option>
                <option value="weekends">{bi(FREQUENCY_LABELS.weekends)}</option>
                <option value="weekly">{bi(FREQUENCY_LABELS.weekly)}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                {t('Gentle reminder', 'تذكير لطيف')}
              </label>
              <input
                type="time"
                dir="ltr"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Reminder weekdays', 'أيام التذكير')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_OPTIONS.map((d) => {
                const active = selectedDays.includes(d.day);
                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() =>
                      setSelectedDays((prev) =>
                        prev.includes(d.day)
                          ? prev.length > 1
                            ? prev.filter((x) => x !== d.day)
                            : prev
                          : [...prev, d.day],
                      )
                    }
                    className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--accent-lavender)] text-white'
                        : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {mode === 'ar' ? d.shortAr : d.shortEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Why it matters', 'لماذا تهمك هذه العادة؟')}
            </label>
            <textarea
              dir="auto"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={400}
              placeholder={t('A gentle note to remind yourself...', 'ملاحظة لطيفة لتذكير نفسك...')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#B35D72]">{error}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
            >
              {t('Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving
                ? t('Saving...', 'جارٍ الحفظ...')
                : editing
                  ? t('Save habit', 'حفظ العادة')
                  : t('Plant habit', 'زراعة العادة')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
