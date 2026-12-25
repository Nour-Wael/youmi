import {Check, ImagePlus, Plus, Trash2} from 'lucide-react';
import {useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {sanitizeImageUrl} from '../../lib/richText.ts';
import {GOAL_CATEGORIES, VISION_TONE_LABELS, translateLookup} from '../../lib/translations.ts';
import type {Goal, VisionItem} from '../../types/planner.ts';
import {Modal} from '../ui/Modal.tsx';

interface GoalsViewProps {
  goals: Goal[];
  visionItems: VisionItem[];
  onCreateGoal: (data: Omit<Goal, 'id' | 'milestones'>) => Promise<void>;
  onDeleteGoal: (id: number) => Promise<void>;
  onAddMilestone: (goalId: number, title: string) => Promise<void>;
  onToggleMilestone: (id: number, completed: boolean) => Promise<void>;
  onDeleteMilestone: (id: number) => Promise<void>;
  onCreateVision: (data: Omit<VisionItem, 'id'>) => Promise<void>;
  onDeleteVision: (id: number) => Promise<void>;
}

const SURFACE_STYLES: Record<VisionItem['surfaceTone'], string> = {
  lavender: 'bg-[#EAE3F6] text-[#51445F] dark:bg-[#3A304C] dark:text-[#F4EEF9]',
  blush: 'bg-[#FAE7EC] text-[#51445F] dark:bg-[#443140] dark:text-[#F4EEF9]',
  sage: 'bg-[#E6EFE3] text-[#51445F] dark:bg-[#2E3B35] dark:text-[#F4EEF9]',
  cream: 'bg-[#F7EFE6] text-[#51445F] dark:bg-[#382F3D] dark:text-[#F4EEF9]',
};

export function GoalsView({
  goals,
  visionItems,
  onCreateGoal,
  onDeleteGoal,
  onAddMilestone,
  onToggleMilestone,
  onDeleteMilestone,
  onCreateVision,
  onDeleteVision,
}: GoalsViewProps) {
  const {mode, t, bi, formatShortDate, formatNumber} = useLanguage();
  const [tab, setTab] = useState<'goals' | 'vision'>('goals');
  const [goalModal, setGoalModal] = useState(false);
  const [visionModal, setVisionModal] = useState(false);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<number, string>>({});

  // Goal form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Growth');
  const [targetDate, setTargetDate] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#A995D1');

  // Vision form
  const [vTitle, setVTitle] = useState('');
  const [vCaption, setVCaption] = useState('');
  const [vCategory, setVCategory] = useState('Lifestyle');
  const [vTone, setVTone] = useState<VisionItem['surfaceTone']>('lavender');
  const [vImage, setVImage] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleGoalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateGoal({
      title: title.trim(),
      category,
      targetDate,
      description: description.trim(),
      color,
    });
    setTitle('');
    setDescription('');
    setTargetDate('');
    setGoalModal(false);
  };

  const handleVisionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!vTitle.trim()) return;
    await onCreateVision({
      title: vTitle.trim(),
      caption: vCaption.trim(),
      category: vCategory,
      imageUrl: vImage,
      surfaceTone: vTone,
    });
    setVTitle('');
    setVCaption('');
    setVImage('');
    setVisionModal(false);
  };

  const handleVisionFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const allowed = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
    if (!file || !allowed.has(file.type.toLowerCase()) || file.size > 900 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setVImage(sanitizeImageUrl(reader.result));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-normal text-[var(--text-primary)] sm:text-3xl">
            {t('Goals & Vision Board', 'أهدافي ولوحة الإلهام')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('Keep meaningful directions close and celebrate every small milestone.', 'أبقي وجهاتك الغالية قريبة واحتفلي بكل خطوة صغيرة.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setTab('goals')}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'goals' ? 'bg-[var(--accent-lavender)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('Goals', 'الأهداف')}
            </button>
            <button
              type="button"
              onClick={() => setTab('vision')}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === 'vision' ? 'bg-[var(--accent-blush)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('Vision board', 'لوحة الإلهام')}
            </button>
          </div>
          <button
            type="button"
            onClick={() => (tab === 'goals' ? setGoalModal(true) : setVisionModal(true))}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> {tab === 'goals' ? t('New goal', 'هدف جديد') : t('Add card', 'إضافة بطاقة')}
          </button>
        </div>
      </div>

      {tab === 'goals' ? (
        goals.length === 0 ? (
          <div className="youmi-surface paper-grain flex flex-col items-center rounded-3xl p-12 text-center">
            <div className="mb-4 h-28 w-28 overflow-hidden rounded-3xl bg-[#FFF8F0] p-1 shadow-xs">
              <img
                src="/src/assets/images/storybook_empty_garden_1798052435165.jpg"
                alt={t('Garden path illustration', 'رسم طريق الحديقة')}
                className="h-full w-full rounded-[20px] object-cover"
              />
            </div>
            <p className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} text-[var(--text-secondary)]`}>
              {t('Dream softly, step steadily', 'احلمي بلطف، واخطي بثبات')}
            </p>
            <button
              type="button"
              onClick={() => setGoalModal(true)}
              className="mt-4 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {t('Create first goal', 'أنشئي هدفك الأول')}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {(() => {
              const allMs = goals.reduce((acc, g) => acc + g.milestones.length, 0);
              const doneAll = goals.reduce((acc, g) => acc + g.milestones.filter((m) => m.completed).length, 0);
              const overallPct = allMs > 0 ? Math.round((doneAll / allMs) * 100) : 0;
              return (
                <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] shadow-[var(--shadow-card)]">
                  <div className="relative flex min-h-[176px] w-full flex-col justify-end sm:min-h-[200px]">
                    <img
                      src="/src/assets/images/storybook_goals_path_1798052437200.jpg"
                      alt={t('Winding path through pastel hills', 'طريق متعرج بين التلال')}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#30243D]/78 via-[#30243D]/26 to-transparent" />
                    <div className="relative z-10 flex flex-col justify-between gap-3 p-5 text-white sm:flex-row sm:items-end sm:p-7">
                      <div>
                        <p className="text-xs font-medium text-white/85 tabular-nums">
                          {mode === 'ar'
                            ? `${formatNumber(goals.length)} ${goals.length === 1 ? 'هدف نشط' : 'أهداف نشطة'} · أنجزتِ ${formatNumber(doneAll)} من ${formatNumber(allMs)} محطات`
                            : `${goals.length} active ${goals.length === 1 ? 'goal' : 'goals'} · ${doneAll} of ${allMs} milestones reached`}
                        </p>
                        <p className={`${mode === 'en' ? 'font-hand text-2xl sm:text-[1.7rem]' : 'font-arabic text-xl sm:text-2xl'} mt-0.5 leading-snug text-white drop-shadow-xs`}>
                          {t('Small, steady steps along your own path.', 'خطوات صغيرة وثابتة في طريقكِ الخاص.')}
                        </p>
                      </div>
                      <div className="w-full max-w-[200px]">
                        <div className="mb-1 flex items-center justify-between text-xs font-semibold tabular-nums">
                          <span className="text-white/90">{t('Journey progress', 'تقدم الرحلة')}</span>
                          <span>{formatNumber(overallPct)}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/30">
                          <div
                            className="h-full rounded-full bg-[#F2D893] transition-all duration-500"
                            style={{width: `${Math.max(overallPct, 4)}%`}}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {goals.map((g) => {
                const totalMs = g.milestones.length;
                const doneMs = g.milestones.filter((m) => m.completed).length;
                const pct = totalMs > 0 ? Math.round((doneMs / totalMs) * 100) : 0;
                return (
                  <div key={g.id} className="youmi-surface paper-grain flex flex-col rounded-3xl p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          {translateLookup(GOAL_CATEGORIES, g.category, mode)}
                          {g.targetDate ? ` · ${t('Target', 'الهدف')} ${formatShortDate(g.targetDate)}` : ''}
                        </p>
                        <h2 dir="auto" className="mt-1 text-lg font-bold text-[var(--text-primary)]">{g.title}</h2>
                        {g.description && (
                          <p dir="auto" className="mt-1 text-sm text-[var(--text-secondary)]">{g.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteGoal(g.id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[#B35D72]"
                        aria-label={`${t('Delete', 'حذف')} ${g.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                        <span>
                          {mode === 'ar'
                            ? `${formatNumber(doneMs)} من ${formatNumber(totalMs)} محطات`
                            : `${doneMs} of ${totalMs} milestones`}
                        </span>
                        <span className="font-semibold">{formatNumber(pct)}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{width: `${pct}%`, backgroundColor: g.color}}
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex-1 space-y-2">
                      {g.milestones.map((ms) => (
                        <div
                          key={ms.id}
                          className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-[var(--bg-surface-soft)]"
                        >
                          <button
                            type="button"
                            onClick={() => void onToggleMilestone(ms.id, !ms.completed)}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              ms.completed
                                ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white'
                                : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                            }`}
                            aria-label={ms.title}
                          >
                            {ms.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                          </button>
                          <span
                            dir="auto"
                            className={`flex-1 text-sm ${
                              ms.completed ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {ms.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => void onDeleteMilestone(ms.id)}
                            className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-[var(--text-muted)] hover:text-[#B35D72]"
                            aria-label={t('Remove milestone', 'حذف المحطة')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const text = (milestoneDrafts[g.id] ?? '').trim();
                        if (!text) return;
                        void onAddMilestone(g.id, text);
                        setMilestoneDrafts((p) => ({...p, [g.id]: ''}));
                      }}
                      className="mt-4 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3.5"
                    >
                      <input
                        type="text"
                        dir="auto"
                        value={milestoneDrafts[g.id] ?? ''}
                        onChange={(e) => setMilestoneDrafts((p) => ({...p, [g.id]: e.target.value}))}
                        placeholder={t('Add a milestone...', 'أضيفي محطة صغيرة...')}
                        className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-[var(--bg-tint-lavender)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:opacity-85"
                      >
                        {t('Add', 'إضافة')}
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : (
        /* Vision Board Grid */
        visionItems.length === 0 ? (
          <div className="youmi-surface paper-grain flex flex-col items-center rounded-3xl p-12 text-center">
            <div className="mb-4 h-28 w-28 overflow-hidden rounded-3xl bg-[#FFF8F0] p-1 shadow-xs">
              <img
                src="/src/assets/images/storybook_empty_garden_1798052435165.jpg"
                alt={t('Garden inspiration illustration', 'رسم إلهام الحديقة')}
                className="h-full w-full rounded-[20px] object-cover"
              />
            </div>
            <p className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} text-[var(--text-secondary)]`}>
              {t('Pin moments and moods you want to welcome', 'ثبّتي اللحظات والأجواء التي تتمنين استقبالها')}
            </p>
            <button
              type="button"
              onClick={() => setVisionModal(true)}
              className="mt-4 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {t('Add first card', 'أضيفي بطاقتكِ الأولى')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visionItems.map((item) => (
              <div
                key={item.id}
                className={`paper-grain group relative flex flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] shadow-[var(--shadow-card)] ${SURFACE_STYLES[item.surfaceTone]}`}
              >
                {sanitizeImageUrl(item.imageUrl) && (
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={sanitizeImageUrl(item.imageUrl)}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <p className="text-[11px] font-medium opacity-70">
                      {translateLookup(GOAL_CATEGORIES, item.category, mode)}
                    </p>
                    <h3 dir="auto" className="mt-1 text-xl font-bold">{item.title}</h3>
                    {item.caption && (
                      <p dir="auto" className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-lg'} mt-2 leading-snug opacity-90`}>
                        {item.caption}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void onDeleteVision(item.id)}
                      className="rounded-xl p-2 opacity-60 transition-opacity hover:opacity-100 hover:bg-black/5"
                      aria-label={`${t('Delete', 'حذف')} ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Goal Modal */}
      <Modal open={goalModal} onClose={() => setGoalModal(false)} title={t('New personal goal', 'هدف شخصي جديد')}>
        <form onSubmit={(e) => void handleGoalSubmit(e)} className="space-y-4">
          <input
            type="text"
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('Goal title', 'عنوان الهدف')}
            required
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {['Growth', 'Wellness', 'Finance', 'Career', 'Creative', 'Relationships'].map((c) => (
                <option key={c} value={c}>{translateLookup(GOAL_CATEGORIES, c, mode)}</option>
              ))}
            </select>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <textarea
            dir="auto"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder={t('Why does this goal feel meaningful?', 'لماذا يحمل هذا الهدف معنى لكِ؟')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
          <div className="flex items-center gap-2">
            {['#A995D1', '#F1C5D0', '#B8CEB2', '#E9C46A'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-8 w-8 rounded-full ${color === c ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]' : ''}`}
                style={{backgroundColor: c}}
                aria-label={t('Select color', 'اختيار اللون')}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGoalModal(false)} className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]">
              {t('Cancel', 'إلغاء')}
            </button>
            <button type="submit" className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-sm font-semibold text-white">
              {t('Create goal', 'إنشاء الهدف')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Vision Modal */}
      <Modal open={visionModal} onClose={() => setVisionModal(false)} title={t('Add vision board card', 'إضافة بطاقة للوحة الإلهام')}>
        <form onSubmit={(e) => void handleVisionSubmit(e)} className="space-y-4">
          <input
            type="text"
            dir="auto"
            value={vTitle}
            onChange={(e) => setVTitle(e.target.value)}
            placeholder={t('Card title', 'عنوان البطاقة')}
            required
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
          <input
            type="text"
            dir="auto"
            value={vCaption}
            onChange={(e) => setVCaption(e.target.value)}
            placeholder={t('Short affirmation or visual intention', 'عبارة ملهمة أو نية قصيرة')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={vCategory}
              onChange={(e) => setVCategory(e.target.value)}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {['Lifestyle', 'Wellness', 'Home', 'Adventure', 'Growth', 'Creative'].map((c) => (
                <option key={c} value={c}>{translateLookup(GOAL_CATEGORIES, c, mode)}</option>
              ))}
            </select>
            <select
              value={vTone}
              onChange={(e) => setVTone(e.target.value as VisionItem['surfaceTone'])}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {(['lavender', 'blush', 'sage', 'cream'] as const).map((tone) => (
                <option key={tone} value={tone}>{translateLookup(VISION_TONE_LABELS, tone, mode)}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <input ref={fileRef} type="file" accept="image/*" onChange={handleVisionFile} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
            >
              <ImagePlus className="h-4 w-4" />
              {vImage ? t('Change image', 'تغيير الصورة') : t('Attach image (optional)', 'إرفاق صورة (اختياري)')}
            </button>
            {vImage && <span className="text-xs text-[var(--accent-sage)]">{t('Image ready', 'الصورة جاهزة')}</span>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVisionModal(false)} className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]">
              {t('Cancel', 'إلغاء')}
            </button>
            <button type="submit" className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-sm font-semibold text-white">
              {t('Pin card', 'تثبيت البطاقة')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
