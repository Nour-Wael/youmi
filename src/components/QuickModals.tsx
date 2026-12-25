import {useEffect, useState, type FormEvent} from 'react';
import {useLanguage} from '../lib/i18n.tsx';
import {CATEGORY_LABELS, FOLDER_LABELS, PRIORITY_LABELS, translateLookup} from '../lib/translations.ts';
import type {PlannerEvent, PlannerTask} from '../types/planner.ts';
import {Modal} from './ui/Modal.tsx';

const CATEGORIES = ['Personal', 'Work', 'Wellness', 'Social', 'Finance', 'Growth'];

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  initialTask?: PlannerTask | null;
  onSave: (payload: Omit<PlannerTask, 'id' | 'completed'>, id?: number) => Promise<void>;
}

export function TaskModal({open, onClose, defaultDate, initialTask, onSave}: TaskModalProps) {
  const {t, mode, bi} = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [category, setCategory] = useState('Personal');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialTask) {
      setTitle(initialTask.title);
      setDate(initialTask.date);
      setTime(initialTask.time);
      setDurationMinutes(initialTask.durationMinutes);
      setPriority(initialTask.priority);
      setCategory(initialTask.category);
      setNotes(initialTask.notes);
    } else {
      setTitle('');
      setDate(defaultDate);
      setTime('');
      setDurationMinutes(30);
      setPriority('medium');
      setCategory('Personal');
      setNotes('');
    }
  }, [open, initialTask, defaultDate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('Please give your task a title.', 'من فضلك اكتبي عنوانًا للمهمة.'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          title: title.trim(),
          date,
          time,
          durationMinutes: Number(durationMinutes) || 30,
          priority,
          category,
          notes: notes.trim(),
        },
        initialTask?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not save task.', 'تعذر حفظ المهمة.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={initialTask ? t('Edit task', 'تعديل المهمة') : t('Add a task', 'إضافة مهمة')}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Title', 'العنوان')}
          </label>
          <input
            type="text"
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('e.g., Water balcony plants', 'مثال: سقي نباتات الشرفة')}
            maxLength={160}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Date', 'التاريخ')}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Time (optional)', 'الوقت (اختياري)')}
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Duration (min)', 'المدة (بالدقائق)')}
            </label>
            <input
              type="number"
              min={5}
              max={480}
              step={5}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Category', 'التصنيف')}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {translateLookup(CATEGORY_LABELS, c, mode)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Priority', 'الأولوية')}
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="low">{bi(PRIORITY_LABELS.low)}</option>
              <option value="medium">{bi(PRIORITY_LABELS.medium)}</option>
              <option value="high">{bi(PRIORITY_LABELS.high)}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Notes', 'ملاحظات')}
          </label>
          <textarea
            dir="auto"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={600}
            placeholder={t('Any quiet context or helpful reminders...', 'أي تفاصيل لطيفة أو تذكيرات مساعدة...')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        {error && <p className="text-xs font-medium text-[#B35D72]">{error}</p>}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
          >
            {t('Cancel', 'إلغاء')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
          >
            {saving
              ? t('Saving...', 'جارٍ الحفظ...')
              : initialTask
                ? t('Save changes', 'حفظ التغييرات')
                : t('Add task', 'إضافة مهمة')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface EventModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  initialEvent?: PlannerEvent | null;
  onSave: (payload: Omit<PlannerEvent, 'id'>, id?: number) => Promise<void>;
}

export function EventModal({open, onClose, defaultDate, initialEvent, onSave}: EventModalProps) {
  const {t, mode} = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [category, setCategory] = useState('Personal');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialEvent) {
      setTitle(initialEvent.title);
      setDate(initialEvent.date);
      setStartTime(initialEvent.startTime);
      setDurationMinutes(initialEvent.durationMinutes);
      setCategory(initialEvent.category);
      setDescription(initialEvent.description);
    } else {
      setTitle('');
      setDate(defaultDate);
      setStartTime('10:00');
      setDurationMinutes(60);
      setCategory('Personal');
      setDescription('');
    }
  }, [open, initialEvent, defaultDate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('Please enter an event title.', 'من فضلك اكتبي عنوان الموعد.'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          title: title.trim(),
          date,
          startTime: startTime || '09:00',
          durationMinutes: Number(durationMinutes) || 60,
          category,
          description: description.trim(),
        },
        initialEvent?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not save event.', 'تعذر حفظ الموعد.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={initialEvent ? t('Edit event', 'تعديل الموعد') : t('Add event', 'إضافة موعد')}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Event title', 'عنوان الموعد')}
          </label>
          <input
            type="text"
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('e.g., Coffee walk with Hana', 'مثال: قهوة وتمشية مع هنا')}
            maxLength={160}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Date', 'التاريخ')}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Start time', 'وقت البداية')}
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              {t('Duration (min)', 'المدة (بالدقائق)')}
            </label>
            <input
              type="number"
              min={10}
              max={720}
              step={10}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Category', 'التصنيف')}
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {translateLookup(CATEGORY_LABELS, c, mode)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Description', 'الوصف')}
          </label>
          <textarea
            dir="auto"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={800}
            placeholder={t('Location, notes, or details...', 'المكان، ملاحظات، أو تفاصيل...')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        {error && <p className="text-xs font-medium text-[#B35D72]">{error}</p>}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
          >
            {t('Cancel', 'إلغاء')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
          >
            {saving
              ? t('Saving...', 'جارٍ الحفظ...')
              : initialEvent
                ? t('Save changes', 'حفظ التغييرات')
                : t('Add event', 'إضافة موعد')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface QuickNoteModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (title: string, content: string, folder: string) => Promise<void>;
}

export function QuickNoteModal({open, onClose, onSave}: QuickNoteModalProps) {
  const {t, mode} = useLanguage();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [folder, setFolder] = useState('Personal');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setContent('');
    setFolder('Personal');
    setError('');
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('Give your note a short title.', 'اكتبي عنوانًا قصيرًا لملاحظتك.'));
      return;
    }
    setSaving(true);
    try {
      await onSave(title.trim(), content.trim(), folder);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not save note.', 'تعذر حفظ الملاحظة.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('Add a note', 'كتابة ملاحظة')}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Title', 'العنوان')}
          </label>
          <input
            type="text"
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('Thought, idea, or reminder...', 'فكرة، خاطرة، أو تذكير...')}
            maxLength={140}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
            autoFocus
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Folder', 'المجلد')}
          </label>
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            {['Personal', 'Reading', 'Ideas', 'Travel', 'Home'].map((f) => (
              <option key={f} value={f}>
                {translateLookup(FOLDER_LABELS, f, mode)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {t('Note', 'الملاحظة')}
          </label>
          <textarea
            dir="auto"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            maxLength={8000}
            placeholder={t('Write freely...', 'اكتبي بحرية...')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>
        {error && <p className="text-xs font-medium text-[#B35D72]">{error}</p>}
        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
          >
            {t('Cancel', 'إلغاء')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
          >
            {saving ? t('Saving...', 'جارٍ الحفظ...') : t('Save note', 'حفظ الملاحظة')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
