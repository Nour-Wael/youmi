import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Italic,
  LayoutTemplate,
  Palette,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Underline,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {useEffect, useRef, useState, type ChangeEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {
  PREPARE_UPDATE_EVENT,
  setEditLock,
  setUnsavedEditLock,
} from '../../lib/pwaUpdateManager.ts';
import {JOURNAL_FONTS} from '../../lib/journalFonts.ts';
import {
  JOURNAL_STICKER_CATS,
  PHOTO_FRAME_LABELS,
  WASHI_LABELS,
  translateLookup,
} from '../../lib/translations.ts';
import type {
  CoverDesign,
  JournalNotebook,
  PhotoFrameStyle,
  ScrapbookElement,
} from '../../types/planner.ts';
import {
  compressCoverImageFile,
  COVER_BORDERS,
  COVER_GRADIENTS,
  COVER_PATTERNS,
  COVER_TEMPLATES,
  PASTEL_COVER_PALETTES,
  resolveCoverDesign,
  type CoverTemplateDef,
} from './coverPresets.ts';
import {
  GouacheSticker,
  STICKER_CATEGORIES,
  STICKER_LIBRARY,
  WASHI_PATTERNS,
  type StickerCategory,
} from './GouacheStickers.tsx';
import {JournalCoverSurface} from './JournalCoverSurface.tsx';

type StudioTab = 'templates' | 'background' | 'text' | 'stickers' | 'photos';

const RIBBON_SWATCHES = ['#F1C5D0', '#A995D1', '#E9C46A', '#B8CEB2', '#9DB8D8', '#C8927B'];
const TEXT_COLORS = ['#51445F', '#633F4D', '#3A4D66', '#3F4E3C', '#5C4A2B', '#FFFFFF', '#9B7FB8', '#C47188'];
const FRAME_LIST: PhotoFrameStyle[] = ['polaroid', 'white', 'tape', 'rounded', 'scallop', 'none'];

interface CoverStudioModalProps {
  open: boolean;
  initialSide?: 'front' | 'back';
  notebook: JournalNotebook;
  onClose: () => void;
  onSaveCover: (
    patch: Partial<Pick<JournalNotebook, 'frontCover' | 'backCover' | 'ribbonColor' | 'coverColor'>>,
  ) => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

function uid(prefix: string): string {
  return `cv-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function CoverStudioModal({
  open,
  initialSide = 'front',
  notebook,
  onClose,
  onSaveCover,
  onNotify,
}: CoverStudioModalProps) {
  const {mode, t, formatNumber} = useLanguage();
  const isAr = mode === 'ar';

  const [side, setSide] = useState<'front' | 'back'>(initialSide);
  const [frontDraft, setFrontDraft] = useState<CoverDesign>(() =>
    resolveCoverDesign(notebook, 'front', mode),
  );
  const [backDraft, setBackDraft] = useState<CoverDesign>(() =>
    resolveCoverDesign(notebook, 'back', mode),
  );
  const [ribbonDraft, setRibbonDraft] = useState(notebook.ribbonColor || '#F1C5D0');
  const [tab, setTab] = useState<StudioTab>('templates');
  const [stickerCat, setStickerCat] = useState<StickerCategory>('Flowers & Nature');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<CoverTemplateDef | null>(null);

  const [history, setHistory] = useState<{
    front: {past: CoverDesign[]; future: CoverDesign[]};
    back: {past: CoverDesign[]; future: CoverDesign[]};
  }>({
    front: {past: [], future: []},
    back: {past: [], future: []},
  });

  const bgPhotoRef = useRef<HTMLInputElement>(null);
  const elementPhotoRef = useRef<HTMLInputElement>(null);
  const dragSnapshotRef = useRef<CoverDesign | null>(null);
  const autoSaveTimerRef = useRef<number | null>(null);
  const pendingCoverPatchRef = useRef<{
    frontCover: CoverDesign;
    backCover: CoverDesign;
    ribbonColor: string;
    coverColor: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setSide(initialSide);
    setFrontDraft(resolveCoverDesign(notebook, 'front', mode));
    setBackDraft(resolveCoverDesign(notebook, 'back', mode));
    setRibbonDraft(notebook.ribbonColor || '#F1C5D0');
    setSelectedId(null);
    setPreviewMode(false);
    setZoom(1);
    setConfirmReset(false);
    setPendingTemplate(null);
    setSaveState('idle');
    setHistory({front: {past: [], future: []}, back: {past: [], future: []}});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, notebook.id, initialSide]);

  useEffect(() => {
    setEditLock('cover-studio', open);
    return () => {
      setEditLock('cover-studio', false);
    };
  }, [open]);

  useEffect(() => {
    const onPrepareUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{promises: Promise<unknown>[]}>).detail;
      const pending = pendingCoverPatchRef.current;
      if (!pending) return;
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      pendingCoverPatchRef.current = null;
      setUnsavedEditLock('cover-studio', false);
      const p = Promise.resolve(onSaveCover(pending)).then(() => {
        setSaveState('saved');
      });
      detail?.promises?.push(p);
    };
    window.addEventListener(PREPARE_UPDATE_EVENT, onPrepareUpdate);
    return () => window.removeEventListener(PREPARE_UPDATE_EVENT, onPrepareUpdate);
  }, [onSaveCover]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
      pendingCoverPatchRef.current = null;
      setUnsavedEditLock('cover-studio', false);
    };
  }, []);

  if (!open) return null;

  const activeDraft = side === 'front' ? frontDraft : backDraft;
  const setActiveDraft = (next: CoverDesign) => {
    if (side === 'front') setFrontDraft(next);
    else setBackDraft(next);
  };

  const selectedEl = activeDraft.elements.find((e) => e.id === selectedId) ?? null;

  const scheduleAutoSave = (
    nextFront: CoverDesign,
    nextBack: CoverDesign,
    nextRibbon: string,
  ) => {
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    const payload = {
      frontCover: {...nextFront, updatedAt: new Date().toISOString()},
      backCover: {...nextBack, updatedAt: new Date().toISOString()},
      ribbonColor: nextRibbon,
      coverColor: nextFront.backgroundColor,
    };
    pendingCoverPatchRef.current = payload;
    setUnsavedEditLock('cover-studio', true);
    setSaveState('saving');
    autoSaveTimerRef.current = window.setTimeout(async () => {
      autoSaveTimerRef.current = null;
      pendingCoverPatchRef.current = null;
      try {
        await onSaveCover(payload);
        setSaveState('saved');
      } catch {
        setSaveState('error');
      } finally {
        if (!pendingCoverPatchRef.current) {
          setUnsavedEditLock('cover-studio', false);
        }
      }
    }, 650);
  };

  const commitDesignChange = (next: CoverDesign, recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => ({
        ...prev,
        [side]: {
          past: [...prev[side].past.slice(-24), structuredClone(activeDraft)],
          future: [],
        },
      }));
    }
    setActiveDraft(next);
    const nextFront = side === 'front' ? next : frontDraft;
    const nextBack = side === 'back' ? next : backDraft;
    scheduleAutoSave(nextFront, nextBack, ribbonDraft);
  };

  const handleUndo = () => {
    const bucket = history[side];
    if (bucket.past.length === 0) return;
    const prevDesign = bucket.past[bucket.past.length - 1];
    setHistory((h) => ({
      ...h,
      [side]: {
        past: bucket.past.slice(0, -1),
        future: [structuredClone(activeDraft), ...bucket.future.slice(0, 24)],
      },
    }));
    setActiveDraft(prevDesign);
    scheduleAutoSave(
      side === 'front' ? prevDesign : frontDraft,
      side === 'back' ? prevDesign : backDraft,
      ribbonDraft,
    );
  };

  const handleRedo = () => {
    const bucket = history[side];
    if (bucket.future.length === 0) return;
    const nextDesign = bucket.future[0];
    setHistory((h) => ({
      ...h,
      [side]: {
        past: [...bucket.past.slice(-24), structuredClone(activeDraft)],
        future: bucket.future.slice(1),
      },
    }));
    setActiveDraft(nextDesign);
    scheduleAutoSave(
      side === 'front' ? nextDesign : frontDraft,
      side === 'back' ? nextDesign : backDraft,
      ribbonDraft,
    );
  };

  const updateElementLive = (id: string, patch: Partial<ScrapbookElement>) => {
    if (!dragSnapshotRef.current) {
      dragSnapshotRef.current = structuredClone(activeDraft);
    }
    const next: CoverDesign = {
      ...activeDraft,
      elements: activeDraft.elements.map((el) => (el.id === id ? {...el, ...patch} : el)),
    };
    setActiveDraft(next);
    scheduleAutoSave(
      side === 'front' ? next : frontDraft,
      side === 'back' ? next : backDraft,
      ribbonDraft,
    );
  };

  const commitElementLive = () => {
    if (!dragSnapshotRef.current) return;
    const snap = dragSnapshotRef.current;
    dragSnapshotRef.current = null;
    setHistory((prev) => ({
      ...prev,
      [side]: {
        past: [...prev[side].past.slice(-24), snap],
        future: [],
      },
    }));
  };

  const updateElementImmediate = (id: string, patch: Partial<ScrapbookElement>) => {
    commitDesignChange({
      ...activeDraft,
      elements: activeDraft.elements.map((el) => (el.id === id ? {...el, ...patch} : el)),
    });
  };

  const addElement = (partial: Omit<ScrapbookElement, 'id' | 'zIndex'>) => {
    const maxZ = activeDraft.elements.reduce((m, el) => Math.max(m, el.zIndex ?? 1), 1);
    const id = uid(partial.type);
    const next: CoverDesign = {
      ...activeDraft,
      elements: [...activeDraft.elements, {id, zIndex: maxZ + 1, ...partial}],
    };
    commitDesignChange(next);
    setSelectedId(id);
  };

  const duplicateElement = (id: string) => {
    const target = activeDraft.elements.find((e) => e.id === id);
    if (!target) return;
    const maxZ = activeDraft.elements.reduce((m, el) => Math.max(m, el.zIndex ?? 1), 1);
    const copyId = uid(target.type);
    const copy: ScrapbookElement = {
      ...structuredClone(target),
      id: copyId,
      x: Math.min(82 - target.width * 0.1, target.x + 5),
      y: Math.min(82, target.y + 5),
      zIndex: maxZ + 1,
    };
    commitDesignChange({...activeDraft, elements: [...activeDraft.elements, copy]});
    setSelectedId(copyId);
  };

  const deleteElement = (id: string) => {
    commitDesignChange({
      ...activeDraft,
      elements: activeDraft.elements.filter((e) => e.id !== id),
    });
    if (selectedId === id) setSelectedId(null);
  };

  const moveLayer = (id: string, dir: 'up' | 'down') => {
    const sorted = [...activeDraft.elements].sort((a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1));
    const idx = sorted.findIndex((e) => e.id === id);
    if (idx < 0) return;
    const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const copy = [...sorted];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    const normalized = copy.map((el, i) => ({...el, zIndex: i + 1}));
    commitDesignChange({...activeDraft, elements: normalized});
  };

  const handleUploadBackground = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressCoverImageFile(file, 1000);
      commitDesignChange({
        ...activeDraft,
        textureImage: dataUrl,
        gradient: '',
        photoFit: 'cover',
        photoOpacity: 0.96,
        photoCropX: 50,
        photoCropY: 50,
        photoZoom: 1,
      });
      onNotify(t('Cover photo applied.', 'تم تعيين صورة الغلاف.'), 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : t('Could not upload photo.', 'تعذر رفع الصورة.'),
        'error',
      );
    }
  };

  const handleUploadElementPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressCoverImageFile(file, 900);
      addElement({
        type: 'photo',
        x: 24,
        y: 30,
        width: 52,
        height: 40,
        rotation: -3,
        src: dataUrl,
        frameStyle: 'polaroid',
        caption: '',
        cropX: 50,
        cropY: 50,
        cropZoom: 1,
      });
      onNotify(t('Photo added to cover.', 'تمت إضافة الصورة إلى الغلاف.'), 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : t('Could not upload photo.', 'تعذر رفع الصورة.'),
        'error',
      );
    }
  };

  const applyTemplate = (tpl: CoverTemplateDef) => {
    const built = tpl.build(notebook.title, mode, side);
    commitDesignChange(built);
    setRibbonDraft(tpl.ribbon);
    scheduleAutoSave(
      side === 'front' ? built : frontDraft,
      side === 'back' ? built : backDraft,
      tpl.ribbon,
    );
    setSelectedId(null);
    setPendingTemplate(null);
    onNotify(
      isAr ? `تم تطبيق قالب ${tpl.nameAr}.` : `Applied ${tpl.nameEn} template.`,
      'success',
    );
  };

  const handleResetCover = () => {
    const blank = COVER_TEMPLATES.find((x) => x.id === 'blank-canvas')!.build(
      notebook.title,
      mode,
      side,
    );
    commitDesignChange(blank);
    setSelectedId(null);
    setConfirmReset(false);
    onNotify(t('Cover reset to blank canvas.', 'تمت إعادة تعيين الغلاف.'), 'info');
  };

  const handleDone = async () => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    try {
      await onSaveCover({
        frontCover: {...frontDraft, updatedAt: new Date().toISOString()},
        backCover: {...backDraft, updatedAt: new Date().toISOString()},
        ribbonColor: ribbonDraft,
        coverColor: frontDraft.backgroundColor,
      });
      onNotify(t('Cover design saved.', 'تم حفظ تصميم الغلاف.'), 'success');
      onClose();
    } catch {
      onNotify(t('Could not save cover design.', 'تعذر حفظ تصميم الغلاف.'), 'error');
    }
  };

  const canUndo = history[side].past.length > 0;
  const canRedo = history[side].future.length > 0;
  const filteredStickers = STICKER_LIBRARY.filter((s) => s.category === stickerCat);

  const tabs: Array<{id: StudioTab; icon: typeof LayoutTemplate; en: string; ar: string}> = [
    {id: 'templates', icon: LayoutTemplate, en: 'Templates', ar: 'القوالب'},
    {id: 'background', icon: Palette, en: 'Style', ar: 'الخلفية'},
    {id: 'text', icon: Type, en: 'Text', ar: 'النص'},
    {id: 'stickers', icon: Sparkles, en: 'Stickers', ar: 'الملصقات'},
    {id: 'photos', icon: ImagePlus, en: 'Photos', ar: 'الصور'},
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-canvas)]"
      role="dialog"
      aria-modal="true"
      aria-label={t('Journal Cover Studio', 'استوديو غلاف المذكرات')}
    >
      {/* Top Bar */}
      <header className="pt-safe flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
            aria-label={t('Close studio', 'إغلاق الاستوديو')}
          >
            <X className="h-4.5 w-4.5" />
          </button>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
              {t('Cover Studio', 'استوديو الغلاف')}
            </h2>
            <p className="hidden text-[11px] text-[var(--text-muted)] sm:block">
              {saveState === 'saving'
                ? t('Auto-saving...', 'جارٍ الحفظ التلقائي...')
                : saveState === 'saved'
                  ? t('Saved automatically', 'تم الحفظ تلقائيًا')
                  : notebook.title}
            </p>
          </div>
        </div>

        {/* Front / Back Switch */}
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-0.5 text-xs font-semibold">
          {(['front', 'back'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSide(s);
                setSelectedId(null);
              }}
              className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                side === s
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-lavender)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {s === 'front' ? t('Front cover', 'الغلاف الأمامي') : t('Back cover', 'الغلاف الخلفي')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label={t('Undo', 'تراجع')}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            aria-label={t('Redo', 'إعادة')}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewMode((v) => !v);
              setSelectedId(null);
            }}
            className={`hidden h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold sm:flex ${
              previewMode
                ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            {previewMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {previewMode ? t('Edit', 'تحرير') : t('Preview', 'معاينة')}
          </button>
          <button
            type="button"
            onClick={() => void handleDone()}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent-lavender)] px-4 text-xs font-semibold text-white shadow-xs hover:opacity-92"
          >
            <Check className="h-4 w-4" />
            {t('Done', 'تم')}
          </button>
        </div>
      </header>

      {/* Main Editor Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[1fr_360px]">
        {/* Live Cover Canvas Stage */}
        <div className="scrapbook-desk flex min-h-0 flex-col items-center justify-center overflow-auto p-5 sm:p-8">
          <div className="w-full max-w-[330px] sm:max-w-[360px]">
            <JournalCoverSurface
              design={activeDraft}
              side={side}
              ribbonColor={ribbonDraft}
              interactive={!previewMode}
              selectedId={previewMode ? null : selectedId}
              onSelectElement={setSelectedId}
              onUpdateElement={updateElementLive}
              onCommitElement={commitElementLive}
              onDuplicateElement={duplicateElement}
              onDeleteElement={deleteElement}
              zoom={zoom}
              className="book-hardcover-depth"
            />
          </div>

          {/* Zoom & Quick Hint Bar */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.1) * 10) / 10))}
              aria-label={t('Zoom out', 'تصغير')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[48px] text-center text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
              {formatNumber(Math.round(zoom * 100))}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.3, Math.round((z + 0.1) * 10) / 10))}
              aria-label={t('Zoom in', 'تكبير')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewMode((v) => !v);
                setSelectedId(null);
              }}
              className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] sm:hidden"
            >
              {previewMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {previewMode ? t('Edit', 'تحرير') : t('Preview', 'معاينة')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-muted)] hover:text-[#B35D72]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('Reset', 'إعادة ضبط')}
            </button>
          </div>
          {!previewMode && (
            <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
              {t(
                'Drag any item to move, use the corner dot to resize, or the bottom handle to rotate.',
                'اسحبي أي عنصر لتحريكه، واسحبي النقطة الجانبية لتغيير حجمه أو السفلية لتدويره.',
              )}
            </p>
          )}
        </div>

        {/* Side / Bottom Customization Panel */}
        {!previewMode && (
          <aside className="pb-safe flex min-h-0 max-h-[46vh] flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:max-h-none lg:border-t-0 lg:border-s">
            {/* Tool Tabs */}
            <div className="grid shrink-0 grid-cols-5 border-b border-[var(--border-subtle)] p-1.5">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t(item.en, item.ar)}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Selected Element Layer & Action Bar */}
              {selectedEl && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-lavender)]/35 bg-[var(--bg-tint-lavender)]/35 p-2.5 text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {t('Selected item', 'العنصر المحدد')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveLayer(selectedEl.id, 'up')}
                      title={t('Bring forward', 'تقديم للأمام')}
                      aria-label={t('Bring forward', 'تقديم للأمام')}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(selectedEl.id, 'down')}
                      title={t('Send backward', 'إرسال للخلف')}
                      aria-label={t('Send backward', 'إرسال للخلف')}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateElement(selectedEl.id)}
                      title={t('Duplicate', 'تكرار')}
                      aria-label={t('Duplicate', 'تكرار')}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteElement(selectedEl.id)}
                      title={t('Delete', 'حذف')}
                      aria-label={t('Delete', 'حذف')}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[#FAE7EC] text-[#B35D72]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB: TEMPLATES */}
              {tab === 'templates' && (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t('Ready-made cover templates', 'قوالب غلاف جاهزة')}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {COVER_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          if (activeDraft.elements.length > 0) setPendingTemplate(tpl);
                          else applyTemplate(tpl);
                        }}
                        className="group cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/55 p-2 text-start transition-colors hover:border-[var(--accent-lavender)]"
                      >
                        <div
                          className="h-14 w-full rounded-xl border border-black/8 shadow-xs"
                          style={{backgroundColor: tpl.swatch}}
                        />
                        <p className="mt-1.5 truncate text-xs font-semibold text-[var(--text-primary)]">
                          {isAr ? tpl.nameAr : tpl.nameEn}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: BACKGROUND & STYLE */}
              {tab === 'background' && (
                <div className="space-y-4">
                  {/* Any Color + Pastel Palette */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        {t('Cover color', 'لون الغلاف')}
                      </span>
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[var(--accent-lavender)]">
                        <span>{t('Custom', 'مخصص')}</span>
                        <input
                          type="color"
                          value={activeDraft.backgroundColor || '#FFF8F0'}
                          onChange={(e) =>
                            commitDesignChange({
                              ...activeDraft,
                              backgroundColor: e.target.value,
                              gradient: '',
                            })
                          }
                          className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-6 gap-2">
                      {PASTEL_COVER_PALETTES.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          title={isAr ? p.labelAr : p.labelEn}
                          onClick={() =>
                            commitDesignChange({
                              ...activeDraft,
                              backgroundColor: p.hex,
                              gradient: '',
                            })
                          }
                          className={`h-8 w-full cursor-pointer rounded-xl border transition-transform hover:scale-105 ${
                            activeDraft.backgroundColor === p.hex && !activeDraft.gradient
                              ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/35'
                              : 'border-black/10'
                          }`}
                          style={{backgroundColor: p.hex}}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Gradients */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Gradients', 'التدرجات اللونية')}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {COVER_GRADIENTS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => commitDesignChange({...activeDraft, gradient: g.css})}
                          className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2 text-xs font-medium ${
                            (activeDraft.gradient || '') === g.css
                              ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/40'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <span
                            className="h-5 w-5 shrink-0 rounded-md border border-black/10"
                            style={{background: g.css || activeDraft.backgroundColor}}
                          />
                          <span className="truncate">{isAr ? g.labelAr : g.labelEn}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Patterns & Textures */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Patterns & textures', 'النقوش والخامات')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {COVER_PATTERNS.map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => commitDesignChange({...activeDraft, pattern: pt.id})}
                          className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
                            (activeDraft.pattern ?? 'none') === pt.id
                              ? 'bg-[var(--accent-lavender)] text-white'
                              : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {isAr ? pt.labelAr : pt.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Upload Background Photo */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Cover background photo', 'صورة خلفية الغلاف')}
                    </span>
                    <input
                      ref={bgPhotoRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => void handleUploadBackground(e)}
                      className="hidden"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => bgPhotoRef.current?.click()}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--accent-lavender)]/60 bg-[var(--bg-tint-lavender)]/30 py-2.5 text-xs font-semibold text-[var(--accent-lavender)]"
                      >
                        <ImagePlus className="h-4 w-4" />
                        {t('Upload photo', 'رفع صورة')}
                      </button>
                      {activeDraft.textureImage && (
                        <button
                          type="button"
                          onClick={() =>
                            commitDesignChange({...activeDraft, textureImage: undefined})
                          }
                          className="cursor-pointer rounded-2xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[#B35D72]"
                        >
                          {t('Remove', 'إزالة')}
                        </button>
                      )}
                    </div>
                    {activeDraft.textureImage && (
                      <div className="space-y-2 rounded-2xl bg-[var(--bg-surface-soft)]/70 p-3 text-[11px]">
                        <label className="block space-y-1">
                          <span className="flex justify-between font-medium">
                            <span>{t('Opacity', 'الشفافية')}</span>
                            <span className="tabular-nums">
                              {formatNumber(Math.round((activeDraft.photoOpacity ?? 0.94) * 100))}%
                            </span>
                          </span>
                          <input
                            type="range"
                            min={0.2}
                            max={1}
                            step={0.05}
                            value={activeDraft.photoOpacity ?? 0.94}
                            onChange={(e) =>
                              commitDesignChange({
                                ...activeDraft,
                                photoOpacity: Number(e.target.value),
                              }, false)
                            }
                            className="w-full accent-[var(--accent-lavender)]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="flex justify-between font-medium">
                            <span>{t('Zoom', 'التكبير')}</span>
                            <span className="tabular-nums">
                              {formatNumber(Math.round((activeDraft.photoZoom ?? 1) * 100))}%
                            </span>
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={2.2}
                            step={0.05}
                            value={activeDraft.photoZoom ?? 1}
                            onChange={(e) =>
                              commitDesignChange({
                                ...activeDraft,
                                photoZoom: Number(e.target.value),
                              }, false)
                            }
                            className="w-full accent-[var(--accent-lavender)]"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Border & Ribbon */}
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Decorative border', 'الإطار الزخرفي')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {COVER_BORDERS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => commitDesignChange({...activeDraft, borderStyle: b.id})}
                          className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
                            (activeDraft.borderStyle ?? 'none') === b.id
                              ? 'bg-[var(--accent-lavender)] text-white'
                              : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {isAr ? b.labelAr : b.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Bookmark ribbon color', 'لون شريط الفاصل')}
                    </span>
                    <div className="flex gap-2">
                      {RIBBON_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => {
                            setRibbonDraft(hex);
                            scheduleAutoSave(frontDraft, backDraft, hex);
                          }}
                          className={`h-8 w-8 cursor-pointer rounded-full border ${
                            ribbonDraft === hex
                              ? 'border-[var(--text-primary)] ring-2 ring-[var(--accent-lavender)]/40'
                              : 'border-black/10'
                          }`}
                          style={{backgroundColor: hex}}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: TEXT */}
              {tab === 'text' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        addElement({
                          type: 'heading',
                          x: 12,
                          y: 34,
                          width: 76,
                          rotation: 0,
                          content: notebook.title || t('My Journal', 'مذكراتي'),
                          fontFamily: isAr ? 'marhey' : 'playfair',
                          fontSize: 22,
                          fontWeight: 700,
                          color: '#51445F',
                          align: 'center',
                          bgColor: 'rgba(255,253,248,0.9)',
                        })
                      }
                      className="cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-tint-lavender)]/40 py-2.5 text-xs font-bold text-[var(--text-primary)]"
                    >
                      + {t('Title', 'عنوان')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addElement({
                          type: 'text',
                          x: 18,
                          y: 62,
                          width: 64,
                          rotation: 0,
                          content: t('Write a quote or date', 'اكتبي عبارة أو تاريخًا'),
                          fontFamily: isAr ? 'tajawal' : 'caveat',
                          fontSize: 15,
                          color: '#6F647A',
                          align: 'center',
                        })
                      }
                      className="cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] py-2.5 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      + {t('Text box', 'مربع نص')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addElement({
                          type: 'sticky',
                          x: 20,
                          y: 44,
                          width: 60,
                          rotation: -2,
                          content: t('My name · 2026', 'اسمي · ٢٠٢٦'),
                          fontFamily: isAr ? 'marhey' : 'caveat',
                          fontSize: 16,
                          color: '#51445F',
                          align: 'center',
                          bgColor: '#FFF7DF',
                        })
                      }
                      className="col-span-2 cursor-pointer rounded-2xl border border-[#DFCE9B] bg-[#FFF7DF] py-2 text-xs font-semibold text-[#5B4C31]"
                    >
                      + {t('Sticky note label', 'بطاقة ملاحظة لاصقة')}
                    </button>
                  </div>

                  {selectedEl &&
                  (selectedEl.type === 'text' ||
                    selectedEl.type === 'heading' ||
                    selectedEl.type === 'sticky') ? (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                      <textarea
                        rows={2}
                        dir={selectedEl.textDir ?? 'auto'}
                        value={selectedEl.content ?? ''}
                        onChange={(e) =>
                          updateElementImmediate(selectedEl.id, {content: e.target.value})
                        }
                        className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      />

                      <label className="block space-y-1 text-xs">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {t('Font family', 'نوع الخط')}
                        </span>
                        <select
                          value={selectedEl.fontFamily ?? 'quicksand'}
                          onChange={(e) =>
                            updateElementImmediate(selectedEl.id, {fontFamily: e.target.value})
                          }
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs"
                        >
                          {JOURNAL_FONTS.map((f) => (
                            <option key={f.key} value={f.key}>
                              {isAr ? f.labelAr : f.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="flex justify-between font-semibold text-[var(--text-secondary)]">
                          <span>{t('Size', 'الحجم')}</span>
                          <span className="tabular-nums">
                            {formatNumber(selectedEl.fontSize ?? 16)}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={11}
                          max={36}
                          step={1}
                          value={selectedEl.fontSize ?? 16}
                          onChange={(e) =>
                            updateElementImmediate(selectedEl.id, {
                              fontSize: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[var(--accent-lavender)]"
                        />
                      </label>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateElementImmediate(selectedEl.id, {bold: !selectedEl.bold})
                          }
                          aria-label={t('Bold', 'عريض')}
                          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border ${
                            selectedEl.bold
                              ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <Bold className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateElementImmediate(selectedEl.id, {italic: !selectedEl.italic})
                          }
                          aria-label={t('Italic', 'مائل')}
                          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border ${
                            selectedEl.italic
                              ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <Italic className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateElementImmediate(selectedEl.id, {
                              underline: !selectedEl.underline,
                            })
                          }
                          aria-label={t('Underline', 'تسطير')}
                          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border ${
                            selectedEl.underline
                              ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          <Underline className="h-3.5 w-3.5" />
                        </button>
                        {(['left', 'center', 'right'] as const).map((al) => {
                          const Icon =
                            al === 'left'
                              ? AlignLeft
                              : al === 'center'
                                ? AlignCenter
                                : AlignRight;
                          return (
                            <button
                              key={al}
                              type="button"
                              onClick={() => updateElementImmediate(selectedEl.id, {align: al})}
                              aria-label={al}
                              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border ${
                                (selectedEl.align ?? 'center') === al
                                  ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]'
                                  : 'border-[var(--border-subtle)]'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}
                        <select
                          value={selectedEl.textDir ?? 'auto'}
                          onChange={(e) =>
                            updateElementImmediate(selectedEl.id, {
                              textDir: e.target.value as 'auto' | 'rtl' | 'ltr',
                            })
                          }
                          className="ms-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-1 text-[11px]"
                        >
                          <option value="auto">{t('Auto', 'تلقائي')}</option>
                          <option value="rtl">{t('RTL', 'يمين')}</option>
                          <option value="ltr">{t('LTR', 'يسار')}</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateElementImmediate(selectedEl.id, {color: c})}
                            className={`h-6 w-6 cursor-pointer rounded-full border ${
                              selectedEl.color === c
                                ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/40'
                                : 'border-black/15'
                            }`}
                            style={{backgroundColor: c}}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedEl.color || '#51445F'}
                          onChange={(e) =>
                            updateElementImmediate(selectedEl.id, {color: e.target.value})
                          }
                          className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          {t('Bookplate background', 'خلفية بطاقة النص')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateElementImmediate(selectedEl.id, {
                              bgColor: selectedEl.bgColor ? '' : 'rgba(255,253,248,0.9)',
                            })
                          }
                          className="cursor-pointer rounded-lg bg-[var(--bg-surface-soft)] px-2.5 py-1 font-semibold text-[var(--accent-lavender)]"
                        >
                          {selectedEl.bgColor ? t('Remove', 'إزالة') : t('Add', 'إضافة')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      {t(
                        'Tap any text box on the cover to edit its text, font, size, color, and alignment.',
                        'اضغطي على أي نص في الغلاف لتعديل الكلمات والخط والحجم واللون والمحاذاة.',
                      )}
                    </p>
                  )}
                </div>
              )}

              {/* TAB: STICKERS & WASHI */}
              {tab === 'stickers' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {STICKER_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setStickerCat(cat)}
                        className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                          stickerCat === cat
                            ? 'bg-[var(--bg-tint-lavender)] text-[var(--accent-lavender)]'
                            : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)]'
                        }`}
                      >
                        {translateLookup(JOURNAL_STICKER_CATS, cat, mode, cat)}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {filteredStickers.map((stk) => (
                      <button
                        key={stk.id}
                        type="button"
                        onClick={() =>
                          addElement({
                            type: 'sticker',
                            stickerId: stk.id,
                            x: 38,
                            y: 38,
                            width: stk.defaultWidth + 4,
                            rotation: 0,
                          })
                        }
                        title={stk.label}
                        className="flex aspect-square cursor-pointer items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/50 p-2 transition-transform hover:scale-105"
                      >
                        <GouacheSticker id={stk.id} className="h-full w-full" />
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Washi tape', 'أشرطة واشي')}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {WASHI_PATTERNS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() =>
                            addElement({
                              type: 'washi',
                              patternId: w.id,
                              x: 22,
                              y: 18,
                              width: 48,
                              height: 6,
                              rotation: -6,
                            })
                          }
                          className="cursor-pointer rounded-xl border border-[var(--border-subtle)] p-2 text-start"
                        >
                          <div
                            className="washi-tape-edge h-4 w-full"
                            style={{background: w.cssBackground}}
                          />
                          <p className="mt-1 truncate text-[10px] font-medium text-[var(--text-muted)]">
                            {translateLookup(WASHI_LABELS, w.id, mode, w.label)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: PERSONAL PHOTOS */}
              {tab === 'photos' && (
                <div className="space-y-4">
                  <input
                    ref={elementPhotoRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => void handleUploadElementPhoto(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => elementPhotoRef.current?.click()}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--accent-lavender)]/60 bg-[var(--bg-tint-lavender)]/35 py-3.5 text-xs font-semibold text-[var(--accent-lavender)]"
                  >
                    <ImagePlus className="h-4.5 w-4.5" />
                    {t('Add photo to cover', 'إضافة صورة إلى الغلاف')}
                  </button>

                  {selectedEl && selectedEl.type === 'photo' ? (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <div>
                        <span className="mb-1.5 block font-semibold text-[var(--text-secondary)]">
                          {t('Frame style', 'شكل الإطار')}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {FRAME_LIST.map((fr) => (
                            <button
                              key={fr}
                              type="button"
                              onClick={() =>
                                updateElementImmediate(selectedEl.id, {frameStyle: fr})
                              }
                              className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                                (selectedEl.frameStyle ?? 'polaroid') === fr
                                  ? 'bg-[var(--accent-lavender)] text-white'
                                  : 'bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {translateLookup(PHOTO_FRAME_LABELS, fr, mode, fr)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block space-y-1">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {t('Caption', 'تعليق الصورة')}
                        </span>
                        <input
                          type="text"
                          dir="auto"
                          value={selectedEl.caption ?? ''}
                          onChange={(e) =>
                            updateElementImmediate(selectedEl.id, {caption: e.target.value})
                          }
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1.5 text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="flex justify-between font-medium">
                          <span>{t('Crop zoom', 'تكبير القص')}</span>
                          <span className="tabular-nums">
                            {formatNumber(Math.round((selectedEl.cropZoom ?? 1) * 100))}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={2.2}
                          step={0.05}
                          value={selectedEl.cropZoom ?? 1}
                          onChange={(e) =>
                            updateElementImmediate(selectedEl.id, {
                              cropZoom: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[var(--accent-lavender)]"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="font-medium">{t('Horizontal crop', 'محور أفقي')}</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={selectedEl.cropX ?? 50}
                            onChange={(e) =>
                              updateElementImmediate(selectedEl.id, {
                                cropX: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--accent-lavender)]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="font-medium">{t('Vertical crop', 'محور عمودي')}</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={selectedEl.cropY ?? 50}
                            onChange={(e) =>
                              updateElementImmediate(selectedEl.id, {
                                cropY: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[var(--accent-lavender)]"
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      {t(
                        'Upload one or more photos, frame them as Polaroids, crop, rotate, and layer them with stickers and text.',
                        'ارفعي صورة أو أكثر، وضعيها في إطار بولارويد مع القص والتدوير وتنسيقها مع الملصقات والنصوص.',
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Confirm Reset Dialog */}
      {confirmReset && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1D1626]/45 p-4 backdrop-blur-xs">
          <div className="youmi-surface w-full max-w-sm rounded-3xl p-5 text-center">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {t('Reset this cover?', 'إعادة ضبط هذا الغلاف؟')}
            </h3>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {t(
                'This clears all items on the current cover side only. Your pages stay completely safe.',
                'سيتم مسح عناصر هذا الوجه من الغلاف فقط، وتبقى صفحاتكِ محفوظة تمامًا.',
              )}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
              >
                {t('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                onClick={handleResetCover}
                className="cursor-pointer rounded-xl bg-[#B35D72] px-4 py-2 text-xs font-semibold text-white"
              >
                {t('Reset cover', 'إعادة الضبط')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Template Replace Dialog */}
      {pendingTemplate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1D1626]/45 p-4 backdrop-blur-xs">
          <div className="youmi-surface w-full max-w-sm rounded-3xl p-5 text-center">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {isAr ? `تطبيق قالب ${pendingTemplate.nameAr}؟` : `Apply ${pendingTemplate.nameEn}?`}
            </h3>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {t(
                'This replaces the current cover layout. You can always press Undo.',
                'سيستبدل هذا تصميم الغلاف الحالي، ويمكنكِ دائمًا التراجع.',
              )}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setPendingTemplate(null)}
                className="cursor-pointer rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
              >
                {t('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                onClick={() => applyTemplate(pendingTemplate)}
                className="cursor-pointer rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white"
              >
                {t('Apply template', 'تطبيق القالب')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
