import {BookOpen, Edit3, Palette, Plus, Search, Trash2} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {
  COVER_STYLE_LABELS,
  JOURNAL_TEMPLATE_LABELS,
  MOOD_LABELS,
  translateLookup,
} from '../../lib/translations.ts';
import type {
  JournalEntry,
  JournalNotebook,
  JournalPage,
  NotebookCoverStyle,
} from '../../types/planner.ts';
import {CoverStudioModal} from '../journal/CoverStudioModal.tsx';
import {resolveCoverDesign} from '../journal/coverPresets.ts';
import {NOTEBOOK_COVERS} from '../journal/GouacheStickers.tsx';
import {JournalCoverSurface} from '../journal/JournalCoverSurface.tsx';
import {JOURNAL_TEMPLATES} from '../journal/JournalTemplates.ts';
import {ScrapbookEditor} from '../journal/ScrapbookEditor.tsx';
import {Modal} from '../ui/Modal.tsx';

const RIBBON_SWATCHES = ['#F1C5D0', '#A995D1', '#E9C46A', '#B8CEB2', '#9DB8D8', '#C8927B'];

interface JournalViewProps {
  todayIso: string;
  entries: JournalEntry[];
  notebooks: JournalNotebook[];
  pages: JournalPage[];
  onCreateNotebook: (payload: {
    title: string;
    description: string;
    coverStyle: NotebookCoverStyle;
    coverColor: string;
    ribbonColor: string;
    templateId: string;
  }) => Promise<JournalNotebook>;
  onUpdateNotebook: (
    id: number,
    patch: Partial<Pick<JournalNotebook, 'title' | 'description' | 'coverStyle' | 'coverColor' | 'ribbonColor' | 'frontCover' | 'backCover'>>,
  ) => Promise<void>;
  onDeleteNotebook: (id: number) => Promise<void>;
  onSeedStarterNotebooks: () => Promise<void>;
  onCreatePage: (
    notebookId: number,
    payload: Omit<JournalPage, 'id' | 'notebookId' | 'pageOrder' | 'createdAt' | 'updatedAt'>,
  ) => Promise<JournalPage>;
  onUpdatePage: (
    pageId: number,
    patch: Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDuplicatePage: (pageId: number) => Promise<JournalPage>;
  onReorderPages: (notebookId: number, orderedPageIds: number[]) => Promise<void>;
  onDeletePage: (pageId: number) => Promise<void>;
  onDeleteEntry: (id: number) => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function JournalView({
  todayIso,
  entries,
  notebooks,
  pages,
  onCreateNotebook,
  onUpdateNotebook,
  onDeleteNotebook,
  onSeedStarterNotebooks,
  onCreatePage,
  onUpdatePage,
  onDuplicatePage,
  onReorderPages,
  onDeletePage,
  onDeleteEntry,
  onNotify,
}: JournalViewProps) {
  const [activeNotebookId, setActiveNotebookId] = useState<number | null>(null);
  const [jumpPageId, setJumpPageId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [coverFilter, setCoverFilter] = useState<'all' | NotebookCoverStyle>('all');
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Create/Edit Notebook Modal state
  const {mode, t, formatNumber, formatShortDate, formatDate} = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNotebook, setEditingNotebook] = useState<JournalNotebook | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverStyle, setCoverStyle] = useState<NotebookCoverStyle>('daily');
  const [ribbonColor, setRibbonColor] = useState(RIBBON_SWATCHES[0]);
  const [templateId, setTemplateId] = useState('daily');
  const [savingNb, setSavingNb] = useState(false);
  const [seedingStarters, setSeedingStarters] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{notebook: JournalNotebook; pageCount: number} | null>(null);
  const [deletingNb, setDeletingNb] = useState(false);
  const [studioNotebookId, setStudioNotebookId] = useState<number | null>(null);

  const openCreateModal = () => {
    setEditingNotebook(null);
    setTitle('');
    setDescription('');
    setCoverStyle('daily');
    setRibbonColor(NOTEBOOK_COVERS.daily.defaultRibbon);
    setTemplateId('daily');
    setModalOpen(true);
  };

  const openEditModal = (nb: JournalNotebook) => {
    setEditingNotebook(nb);
    setTitle(nb.title);
    setDescription(nb.description);
    setCoverStyle(nb.coverStyle);
    setRibbonColor(nb.ribbonColor || NOTEBOOK_COVERS[nb.coverStyle]?.defaultRibbon || RIBBON_SWATCHES[0]);
    setModalOpen(true);
  };

  const handleSaveNotebook = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSavingNb(true);
    try {
      const meta = NOTEBOOK_COVERS[coverStyle];
      if (editingNotebook) {
        await onUpdateNotebook(editingNotebook.id, {
          title: title.trim(),
          description: description.trim(),
          coverStyle,
          coverColor: meta.bg,
          ribbonColor,
        });
      } else {
        const created = await onCreateNotebook({
          title: title.trim(),
          description: description.trim(),
          coverStyle,
          coverColor: meta.bg,
          ribbonColor,
          templateId,
        });
        setActiveNotebookId(created.id);
        setJumpPageId(null);
      }
      setModalOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Could not save notebook.', 'تعذر حفظ الدفتر.'), 'error');
    } finally {
      setSavingNb(false);
    }
  };

  const activeNotebook = useMemo(
    () => notebooks.find((n) => n.id === activeNotebookId) ?? null,
    [notebooks, activeNotebookId],
  );
  const studioNotebook = useMemo(
    () => notebooks.find((n) => n.id === studioNotebookId) ?? null,
    [notebooks, studioNotebookId],
  );

  const filteredNotebooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notebooks.filter((nb) => {
      if (coverFilter !== 'all' && nb.coverStyle !== coverFilter) return false;
      if (!q) return true;
      if (nb.title.toLowerCase().includes(q) || nb.description.toLowerCase().includes(q)) return true;
      const nbPages = pages.filter((p) => p.notebookId === nb.id);
      return nbPages.some(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.mood.toLowerCase().includes(q) ||
          p.elements.some((el) => el.content?.toLowerCase().includes(q) || el.caption?.toLowerCase().includes(q)),
      );
    });
  }, [notebooks, pages, searchQuery, coverFilter]);

  const matchingPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return pages
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.mood.toLowerCase().includes(q) ||
          p.elements.some((el) => el.content?.toLowerCase().includes(q) || el.caption?.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [pages, searchQuery]);

  // Inside an open notebook scrapbook editor
  if (activeNotebook) {
    const nbPages = pages.filter((p) => p.notebookId === activeNotebook.id);
    return (
      <ScrapbookEditor
        notebook={activeNotebook}
        pages={nbPages}
        todayIso={todayIso}
        initialPageId={jumpPageId}
        onBackToShelf={() => {
          setActiveNotebookId(null);
          setJumpPageId(null);
        }}
        onCreatePage={onCreatePage}
        onUpdatePage={onUpdatePage}
        onDuplicatePage={onDuplicatePage}
        onReorderPages={onReorderPages}
        onDeletePage={onDeletePage}
        onUpdateNotebook={onUpdateNotebook}
        onNotify={onNotify}
      />
    );
  }

  // Journal Bookshelf Library View
  return (
    <div className="animate-fade-rise space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={`${mode === 'en' ? 'font-hand text-xl' : 'font-arabic text-base'} text-[var(--accent-lavender)]`}>
            {t('Your personal bookshelf', 'مكتبتك الشخصية')}
          </p>
          <h1 className="text-[26px] leading-[1.35] font-bold tracking-normal text-[var(--text-primary)] sm:text-[32px]">
            {t('My Journal', 'مذكراتي')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)] tabular-nums">
            {mode === 'ar'
              ? `${formatNumber(notebooks.length)} ${notebooks.length === 1 ? 'دفتر' : 'دفاتر'} · ${formatNumber(pages.length)} ${pages.length === 1 ? 'صفحة مزينة' : 'صفحات مزينة'}`
              : `${notebooks.length} ${notebooks.length === 1 ? 'notebook' : 'notebooks'} · ${pages.length} decorated ${pages.length === 1 ? 'page' : 'pages'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] tabular-nums"
            >
              {t('Classic entries', 'تدوينات سابقة')} ({formatNumber(entries.length)})
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-92"
          >
            <Plus className="h-4 w-4" /> {t('New notebook', 'دفتر جديد')}
          </button>
        </div>
      </div>

      {/* Search & Filter Strip */}
      {notebooks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full min-w-0 flex-1 sm:min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              dir="auto"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search notebooks, page titles, or memories...', 'ابحثي في دفاترك وصفحاتك وذكرياتك...')}
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pe-4 ps-10 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
            />
          </div>

          <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {(['all', 'daily', 'memories', 'study', 'travel', 'ideas', 'gratitude'] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setCoverFilter(style)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  coverFilter === style
                    ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]'
                }`}
              >
                {translateLookup(COVER_STYLE_LABELS, style, mode)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Matching Pages Jump List (when searching) */}
      {searchQuery.trim() && matchingPages.length > 0 && (
        <div className="youmi-surface rounded-3xl p-4">
          <p className="mb-2.5 text-xs font-semibold text-[var(--text-muted)]">{t('Matching pages', 'الصفحات المطابقة')}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {matchingPages.map((pg) => {
              const nb = notebooks.find((n) => n.id === pg.notebookId);
              return (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => {
                    setActiveNotebookId(pg.notebookId);
                    setJumpPageId(pg.id);
                  }}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-start hover:bg-[var(--bg-tint-lavender)]/60"
                >
                  <div className="min-w-0">
                    <p dir="auto" className="truncate py-0.5 text-sm font-semibold text-[var(--text-primary)]">{pg.title}</p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {nb?.title ?? t('Journal', 'مذكراتي')} · {formatDate(pg.date)}
                    </p>
                  </div>
                  <BookOpen className="h-4 w-4 shrink-0 text-[var(--accent-lavender)]" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bookshelf Grid */}
      {notebooks.length === 0 ? (
        <div className="youmi-surface paper-grain flex flex-col items-center justify-center rounded-[28px] px-6 py-14 text-center">
          <div className="h-32 w-32 overflow-hidden rounded-3xl bg-[#FFF8F0] p-1 shadow-[0_10px_24px_-14px_rgba(81,68,95,0.28)]">
            <img
              src="/src/assets/images/storybook_empty_garden_1798052435165.jpg"
              alt={t('Garden flowers illustration', 'رسم أزهار الحديقة')}
              className="h-full w-full rounded-[20px] object-cover"
            />
          </div>
          <h2 className="mt-5 text-xl font-bold text-[var(--text-primary)]">{t('Your bookshelf is waiting', 'مكتبتكِ بانتظاركِ')}</h2>
          <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            {t(
              'Create a custom illustrated notebook with stickers, washi tape, and Polaroid photo memories — or start with four ready-made journals.',
              'أنشئي دفترًا مصوّرًا خاصًا بكِ بالملصقات والأشرطة والصور — أو ابدئي بأربعة دفاتر جاهزة.',
            )}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              disabled={seedingStarters}
              onClick={async () => {
                setSeedingStarters(true);
                try {
                  await onSeedStarterNotebooks();
                } finally {
                  setSeedingStarters(false);
                }
              }}
              className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-92 disabled:opacity-60"
            >
              {seedingStarters ? t('Preparing shelf...', 'جاري تجهيز المكتبة...') : t('Load 4 starter journals', 'تحميل ٤ دفاتر جاهزة')}
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-soft)]"
            >
              {t('Create blank journal', 'إنشاء دفتر فارغ')}
            </button>
          </div>
        </div>
      ) : (
        <div className="scrapbook-desk rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/55 p-6 sm:p-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredNotebooks.map((nb) => {
              const pageCount = pages.filter((p) => p.notebookId === nb.id).length;
              const frontDesign = resolveCoverDesign(nb, 'front', mode);
              return (
                <article key={nb.id} className="group flex flex-col">
                  {/* Customized Standing Book Cover */}
                  <button
                    type="button"
                    onClick={() => {
                      setJumpPageId(null);
                      setActiveNotebookId(nb.id);
                    }}
                    className="relative aspect-[3/4] w-full overflow-hidden rounded-s-[8px] rounded-e-[18px] text-start shadow-[10px_14px_26px_-14px_rgba(65,50,82,0.42),3px_3px_0_#EFE7DC,6px_6px_0_#E3D9CD] transition-transform duration-300 group-hover:-translate-y-1.5"
                    aria-label={t(`Open ${nb.title}`, `فتح ${nb.title}`)}
                  >
                    <JournalCoverSurface
                      design={frontDesign}
                      side="front"
                      ribbonColor={nb.ribbonColor}
                      interactive={false}
                    />
                  </button>

                  {/* Metadata below the book (zero pills, clean text) */}
                  <div className="mt-3.5 flex items-start justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <p dir="auto" className="truncate py-0.5 text-sm font-bold text-[var(--text-primary)]">{nb.title}</p>
                      {nb.description && (
                        <p dir="auto" className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">{nb.description}</p>
                      )}
                      <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                        {mode === 'ar'
                          ? `${formatNumber(pageCount)} ${pageCount === 1 ? 'صفحة' : 'صفحات'} · آخر تعديل ${formatShortDate(nb.updatedAt)}`
                          : `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · Edited ${formatShortDate(nb.updatedAt)}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setStudioNotebookId(nb.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--accent-lavender)] hover:bg-[var(--bg-tint-lavender)]"
                        title={t('Customize cover', 'تصميم الغلاف')}
                        aria-label={`${t('Customize cover', 'تصميم الغلاف')} ${nb.title}`}
                      >
                        <Palette className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(nb)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-tint-lavender)] hover:text-[var(--text-primary)]"
                        title={t('Edit notebook details', 'تعديل بيانات الدفتر')}
                        aria-label={`${t('Edit', 'تعديل')} ${nb.title}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({notebook: nb, pageCount})}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#C45F7A] hover:bg-[#FAE7EC]"
                        title={t('Delete notebook', 'حذف الدفتر')}
                        aria-label={`${t('Delete', 'حذف')} ${nb.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {/* Add New Book Slot */}
            <button
              type="button"
              onClick={openCreateModal}
              className="flex aspect-[3/4] w-full flex-col items-center justify-center rounded-s-[8px] rounded-e-[18px] border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/55 px-6 text-center text-[var(--text-muted)] transition-colors hover:border-[var(--accent-lavender)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-7 w-7" />
              <span className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} mt-2 text-[var(--text-primary)]`}>
                {t('New notebook', 'دفتر جديد')}
              </span>
              <span className="mt-1 text-xs">{t('Choose a cover & paper style', 'اختاري الغلاف ونمط الورق')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Notebook Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNotebook ? t('Edit notebook cover', 'تعديل غلاف الدفتر') : t('Create a new notebook', 'إنشاء دفتر جديد')}
        subtitle={t('Give your diary a cozy cover, title, and bookmark ribbon.', 'اختاري لمذكراتكِ غلافًا دافئًا وعنوانًا وشريطًا فاصلًا.')}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveNotebook} className="space-y-4">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            {t('Title', 'العنوان')}
            <input
              type="text"
              dir="auto"
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('e.g., Soft Mornings, Travel Diary, Ideas & Dreams', 'مثال: صباحات هادئة، مذكرات السفر، أفكار وأحلام')}
              className="mt-1 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
            />
          </label>

          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            {t('Description', 'الوصف')}
            <input
              type="text"
              dir="auto"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('What memories will live inside?', 'ما الذكريات التي ستعيش داخل هذا الدفتر؟')}
              className="mt-1 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-sm font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
            />
          </label>

          <div>
            <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Cover art', 'تصميم الغلاف')}</p>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {(Object.keys(NOTEBOOK_COVERS) as NotebookCoverStyle[]).map((key) => {
                const c = NOTEBOOK_COVERS[key];
                const active = coverStyle === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setCoverStyle(key);
                      setRibbonColor(c.defaultRibbon);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1 transition-all ${
                      active ? 'ring-2 ring-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/40' : 'hover:bg-[var(--bg-surface-soft)]'
                    }`}
                  >
                    <div
                      style={{backgroundColor: c.bg}}
                      className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-black/10"
                    >
                      {c.image && <img src={c.image} alt={translateLookup(COVER_STYLE_LABELS, key, mode)} className="h-full w-full object-cover" />}
                    </div>
                    <span className="w-full truncate py-0.5 text-center text-[10px] font-medium text-[var(--text-secondary)]">
                      {translateLookup(COVER_STYLE_LABELS, key, mode)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">{t('Ribbon bookmark', 'شريط الفاصل')}</p>
              <div className="flex gap-2">
                {RIBBON_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setRibbonColor(hex)}
                    style={{backgroundColor: hex}}
                    className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                      ribbonColor === hex ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/40' : 'border-black/15'
                    }`}
                    aria-label={t('Select ribbon color', 'اختيار لون الشريط')}
                  />
                ))}
              </div>
            </div>

            {!editingNotebook && (
              <label className="block flex-1 min-w-[160px] text-xs font-semibold text-[var(--text-secondary)]">
                {t('First page template', 'قالب الصفحة الأولى')}
                <select
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-normal text-[var(--text-primary)] outline-none"
                >
                  {JOURNAL_TEMPLATES.map((tpl) => {
                    const lbl = JOURNAL_TEMPLATE_LABELS[tpl.id];
                    return (
                      <option key={tpl.id} value={tpl.id}>
                        {lbl ? (mode === 'ar' ? lbl.name.ar : lbl.name.en) : tpl.name}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingNotebook ? (
              <button
                type="button"
                onClick={() => {
                  const id = editingNotebook.id;
                  setModalOpen(false);
                  setStudioNotebookId(id);
                }}
                className="flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-tint-lavender)]/60 px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <Palette className="h-3.5 w-3.5" /> {t('Open Cover Studio', 'فتح استوديو الغلاف')}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-2xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
              >
                {t('Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                disabled={savingNb}
                className="rounded-2xl bg-[var(--accent-lavender)] px-5 py-2 text-sm font-semibold text-white hover:opacity-92 disabled:opacity-60"
              >
                {savingNb ? t('Saving...', 'جاري الحفظ...') : editingNotebook ? t('Save details', 'حفظ البيانات') : t('Create notebook', 'إنشاء الدفتر')}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Legacy Classic Entries Drawer/Modal */}
      <Modal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title={t('Past classic journal entries', 'التدوينات السابقة')}
        subtitle={t('Your earlier entries remain safely archived here.', 'تبقى تدويناتكِ السابقة محفوظة بأمان هنا.')}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 dir="auto" className="text-sm font-bold text-[var(--text-primary)]">{entry.title || t('Untitled entry', 'تدوينة بلا عنوان')}</h4>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatDate(entry.date)} · {t('Mood', 'المزاج')}: {translateLookup(MOOD_LABELS, entry.mood, mode)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteEntry(entry.id)}
                  className="rounded-lg p-1.5 text-[#C45F7A] hover:bg-[#FAE7EC]"
                  title={t('Delete classic entry', 'حذف التدوينة')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {entry.content && (
                <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
                  {entry.content}
                </p>
              )}
              {entry.gratitude.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 ps-4 text-xs text-[var(--text-muted)]">
                  {entry.gratitude.map((g, i) => (
                    <li key={i} dir="auto">{g}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Modal>

      {/* In-app Delete Notebook Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingNb) setDeleteTarget(null);
        }}
        title={t('Delete notebook?', 'حذف الدفتر؟')}
        subtitle={
          deleteTarget
            ? mode === 'ar'
              ? `سيتم حذف "${deleteTarget.notebook.title}" وجميع صفحاته (${formatNumber(deleteTarget.pageCount)}) نهائيًا من هذا الجهاز.`
              : `This permanently deletes "${deleteTarget.notebook.title}" and all ${deleteTarget.pageCount} of its pages from this device.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={deletingNb}
            onClick={() => setDeleteTarget(null)}
            className="rounded-2xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
          >
            {t('Cancel', 'إلغاء')}
          </button>
          <button
            type="button"
            disabled={deletingNb}
            onClick={async () => {
              if (!deleteTarget) return;
              setDeletingNb(true);
              try {
                await onDeleteNotebook(deleteTarget.notebook.id);
                setDeleteTarget(null);
              } finally {
                setDeletingNb(false);
              }
            }}
            className="rounded-2xl bg-[#B35D72] px-5 py-2 text-sm font-semibold text-white hover:opacity-92 disabled:opacity-55"
          >
            {deletingNb ? t('Deleting...', 'جاري الحذف...') : t('Delete notebook', 'حذف الدفتر')}
          </button>
        </div>
      </Modal>

      {/* Journal Cover Studio Modal */}
      {studioNotebook && (
        <CoverStudioModal
          open={Boolean(studioNotebook)}
          notebook={studioNotebook}
          initialSide="front"
          onClose={() => setStudioNotebookId(null)}
          onSaveCover={(patch) => onUpdateNotebook(studioNotebook.id, patch)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
