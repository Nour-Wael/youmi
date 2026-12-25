import {Check, Pin, Plus, Search, Trash2} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {FOLDER_LABELS, translateLookup} from '../../lib/translations.ts';
import type {ChecklistItem, PersonalNote} from '../../types/planner.ts';
import {Modal} from '../ui/Modal.tsx';

interface NotesViewProps {
  notes: PersonalNote[];
  onCreateNote: (data: Omit<PersonalNote, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateNote: (id: number, patch: Partial<Omit<PersonalNote, 'id' | 'updatedAt'>>) => Promise<void>;
  onDeleteNote: (id: number) => Promise<void>;
}

const FOLDERS = ['All', 'Personal', 'Reading', 'Travel', 'Ideas', 'Home'];

export function NotesView({notes, onCreateNote, onUpdateNote, onDeleteNote}: NotesViewProps) {
  const {mode, t, bi} = useLanguage();
  const [folder, setFolder] = useState('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newFolder, setNewFolder] = useState('Personal');
  const [newKind, setNewKind] = useState<'note' | 'list'>('note');
  const [newContent, setNewContent] = useState('');
  const [listDrafts, setListDrafts] = useState<Record<number, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (folder !== 'All' && n.folder !== folder) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.checklist.some((i) => i.text.toLowerCase().includes(q))
      );
    });
  }, [notes, folder, search]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreateNote({
      title: newTitle.trim(),
      folder: newFolder,
      kind: newKind,
      content: newKind === 'note' ? newContent.trim() : '',
      checklist:
        newKind === 'list' && newContent.trim()
          ? newContent
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
              .map((text, idx) => ({id: `${Date.now()}-${idx}`, text, done: false}))
          : [],
      pinned: false,
    });
    setNewTitle('');
    setNewContent('');
    setModalOpen(false);
  };

  const toggleItem = async (note: PersonalNote, itemId: string) => {
    const next: ChecklistItem[] = note.checklist.map((i) =>
      i.id === itemId ? {...i, done: !i.done} : i,
    );
    await onUpdateNote(note.id, {checklist: next});
  };

  const addListItem = async (note: PersonalNote) => {
    const text = (listDrafts[note.id] ?? '').trim();
    if (!text) return;
    const next = [...note.checklist, {id: String(Date.now()), text, done: false}];
    await onUpdateNote(note.id, {checklist: next});
    setListDrafts((p) => ({...p, [note.id]: ''}));
  };

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-normal text-[var(--text-primary)] sm:text-3xl">
            {t('Personal Pages', 'صفحاتي وملاحظاتي')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('Keep reading lists, packing plans, notes, and quiet ideas organized in one place.', 'اجمعي قوائم القراءة وخطط السفر والملاحظات والأفكار الهادئة في مكان واحد.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> {t('New page', 'صفحة جديدة')}
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 no-scrollbar">
          {FOLDERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolder(f)}
              className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                folder === f
                  ? 'bg-[var(--accent-lavender)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {translateLookup(FOLDER_LABELS, f, mode)}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            dir="auto"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search notes & lists...', 'ابحثي في الملاحظات والقوائم...')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pe-3 ps-9 text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="youmi-surface rounded-3xl p-12 text-center">
          <p className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} text-[var(--text-secondary)]`}>
            {t('Blank pages are invitations', 'الصفحات البيضاء دعوة لبداية جميلة')}
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white"
          >
            {t('Create note or list', 'إنشاء ملاحظة أو قائمة')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((n) => (
            <article key={n.id} className="youmi-surface flex flex-col rounded-3xl p-5 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    {translateLookup(FOLDER_LABELS, n.folder, mode)} · {n.kind === 'list' ? t('List', 'قائمة') : t('Note', 'ملاحظة')}
                  </p>
                  <h2 dir="auto" className="mt-0.5 truncate py-0.5 text-base font-bold text-[var(--text-primary)]">{n.title}</h2>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void onUpdateNote(n.id, {pinned: !n.pinned})}
                    className={`rounded-lg p-1.5 transition-colors ${
                      n.pinned ? 'text-[var(--accent-lavender)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                    aria-label={n.pinned ? t('Unpin', 'إلغاء التثبيت') : t('Pin', 'تثبيت')}
                  >
                    <Pin className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteNote(n.id)}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[#B35D72]"
                    aria-label={t('Delete page', 'حذف الصفحة')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {n.kind === 'note' ? (
                <p dir="auto" className="mt-3 flex-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
                  {n.content || t('Empty note', 'ملاحظة فارغة')}
                </p>
              ) : (
                <div className="mt-3 flex flex-1 flex-col">
                  <div className="flex-1 space-y-2">
                    {n.checklist.map((item) => (
                      <div key={item.id} className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void toggleItem(n, item.id)}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            item.done ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white' : 'border-[var(--border-strong)]'
                          }`}
                          aria-label={item.text}
                        >
                          {item.done && <Check className="h-3 w-3" strokeWidth={3} />}
                        </button>
                        <span dir="auto" className={`min-w-0 flex-1 break-words text-sm ${item.done ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'}`}>
                          {item.text}
                        </span>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void addListItem(n);
                    }}
                    className="mt-4 flex gap-2 border-t border-[var(--border-subtle)] pt-3"
                  >
                    <input
                      type="text"
                      dir="auto"
                      value={listDrafts[n.id] ?? ''}
                      onChange={(e) => setListDrafts((p) => ({...p, [n.id]: e.target.value}))}
                      placeholder={t('Add item...', 'أضيفي عنصرًا...')}
                      className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs"
                    />
                    <button type="submit" className="rounded-xl bg-[var(--bg-tint-lavender)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      {t('Add', 'إضافة')}
                    </button>
                  </form>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('Create personal page', 'إنشاء صفحة شخصية')}>
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div className="flex gap-2 rounded-2xl bg-[var(--bg-surface-soft)] p-1">
            <button
              type="button"
              onClick={() => setNewKind('note')}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold ${newKind === 'note' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)]'}`}
            >
              {t('Note', 'ملاحظة')}
            </button>
            <button
              type="button"
              onClick={() => setNewKind('list')}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold ${newKind === 'list' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)]'}`}
            >
              {t('Checklist', 'قائمة مهام')}
            </button>
          </div>
          <input
            type="text"
            dir="auto"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t('Page title', 'عنوان الصفحة')}
            required
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm"
          />
          <select
            value={newFolder}
            onChange={(e) => setNewFolder(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm"
          >
            {FOLDERS.filter((f) => f !== 'All').map((f) => (
              <option key={f} value={f}>{translateLookup(FOLDER_LABELS, f, mode)}</option>
            ))}
          </select>
          <textarea
            dir="auto"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            rows={5}
            placeholder={newKind === 'list' ? t('One item per line...', 'عنصر واحد في كل سطر...') : t('Write freely...', 'اكتبي بحرية...')}
            className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-2xl px-4 py-2 text-sm text-[var(--text-secondary)]">
              {t('Cancel', 'إلغاء')}
            </button>
            <button type="submit" className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-sm font-semibold text-white">
              {t('Create', 'إنشاء')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
