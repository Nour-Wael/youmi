import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ImagePlus,
  LayoutGrid,
  List,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent, type TouchEvent} from 'react';
import type {
  JournalNotebook,
  JournalPage,
  PageBorderStyle,
  PaperStyle,
  PaperTint,
  PhotoFrameStyle,
  ScrapbookElement,
} from '../../types/planner.ts';
import {Modal} from '../ui/Modal.tsx';
import {CoverStudioModal} from './CoverStudioModal.tsx';
import {resolveCoverDesign} from './coverPresets.ts';
import {
  GouacheSticker,
  NOTEBOOK_COVERS,
  STICKER_CATEGORIES,
  STICKER_LIBRARY,
  STICKY_COLORS,
  WASHI_PATTERNS,
  type StickerCategory,
} from './GouacheStickers.tsx';
import {JournalCoverSurface} from './JournalCoverSurface.tsx';
import {JOURNAL_TEMPLATES, PAPER_TINT_STYLES, type JournalTemplate} from './JournalTemplates.ts';
import {JournalFontPicker} from './JournalFontPicker.tsx';
import {ScrapbookPageCanvas} from './ScrapbookPageCanvas.tsx';
import {useLanguage} from '../../lib/i18n.tsx';
import {
  PREPARE_UPDATE_EVENT,
  setEditLock,
  setUnsavedEditLock,
} from '../../lib/pwaUpdateManager.ts';
import {
  BORDER_STYLE_LABELS,
  JOURNAL_ELEMENT_TYPES,
  JOURNAL_MOODS,
  JOURNAL_PAPER_TINTS,
  JOURNAL_STICKER_CATS,
  JOURNAL_TEMPLATE_LABELS,
  PAPER_STYLE_LABELS,
  PHOTO_FRAME_LABELS,
  STICKY_COLOR_LABELS,
  WASHI_LABELS,
  translateLookup,
} from '../../lib/translations.ts';
import type {TypographyPreset} from '../../lib/journalFonts.ts';

type ToolTab = 'write' | 'photos' | 'stickers' | 'decor' | 'templates' | 'page';

const MOOD_OPTIONS = ['calm', 'joyful', 'radiant', 'reflective', 'tender', 'tired'];
const PHOTO_FRAMES: Array<{id: PhotoFrameStyle; label: string}> = [
  {id: 'polaroid', label: 'Polaroid'},
  {id: 'white', label: 'White'},
  {id: 'tape', label: 'Taped'},
  {id: 'rounded', label: 'Rounded'},
  {id: 'scallop', label: 'Stitched'},
  {id: 'none', label: 'Clean'},
];
const PAPER_STYLES: Array<{id: PaperStyle; label: string}> = [
  {id: 'lined', label: 'Lined'},
  {id: 'dotted', label: 'Dotted'},
  {id: 'grid', label: 'Grid'},
  {id: 'blank', label: 'Blank'},
];
const BORDER_STYLES: Array<{id: PageBorderStyle; label: string}> = [
  {id: 'none', label: 'None'},
  {id: 'botanical', label: 'Botanical'},
  {id: 'dashed', label: 'Dashed'},
  {id: 'stitch', label: 'Stitch'},
  {id: 'double', label: 'Double'},
];

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const ALLOWED_UPLOAD_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

async function compressImageFile(file: File): Promise<string> {
  if (!ALLOWED_UPLOAD_MIME.has(file.type.toLowerCase())) {
    throw new Error('Please upload a JPEG, PNG, WebP, or GIF image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image is too large. Please choose a file under 10 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 1200;
        let {width, height} = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

interface ScrapbookEditorProps {
  notebook: JournalNotebook;
  pages: JournalPage[];
  todayIso: string;
  initialPageId?: number | null;
  skipCover?: boolean;
  onBackToShelf: () => void;
  onCreatePage: (notebookId: number, payload: Omit<JournalPage, 'id' | 'notebookId' | 'pageOrder' | 'createdAt' | 'updatedAt'>) => Promise<JournalPage>;
  onUpdatePage: (pageId: number, patch: Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  onDuplicatePage: (pageId: number) => Promise<JournalPage>;
  onReorderPages: (notebookId: number, orderedPageIds: number[]) => Promise<void>;
  onDeletePage: (pageId: number) => Promise<void>;
  onUpdateNotebook?: (
    id: number,
    patch: Partial<Pick<JournalNotebook, 'title' | 'description' | 'coverStyle' | 'coverColor' | 'ribbonColor' | 'frontCover' | 'backCover'>>,
  ) => Promise<void>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export function ScrapbookEditor({
  notebook,
  pages,
  todayIso,
  initialPageId = null,
  skipCover = false,
  onBackToShelf,
  onCreatePage,
  onUpdatePage,
  onDuplicatePage,
  onReorderPages,
  onDeletePage,
  onUpdateNotebook,
  onNotify,
}: ScrapbookEditorProps) {
  const {mode, isRtl, t, formatNumber} = useLanguage();
  const tplName = (id: string, fallback: string) => {
    const entry = JOURNAL_TEMPLATE_LABELS[id];
    if (!entry) return fallback;
    return mode === 'ar' ? entry.name.ar : entry.name.en;
  };
  const tplDesc = (id: string, fallback: string) => {
    const entry = JOURNAL_TEMPLATE_LABELS[id];
    if (!entry) return fallback;
    return mode === 'ar' ? entry.description.ar : entry.description.en;
  };
  const orderedPages = useMemo(
    () => [...pages].sort((a, b) => a.pageOrder - b.pageOrder || a.id - b.id),
    [pages],
  );

  const [bookStage, setBookStage] = useState<'front' | 'open' | 'back'>(
    !skipCover && !initialPageId ? 'front' : 'open',
  );
  const [coverAnim, setCoverAnim] = useState<'opening' | 'closing' | null>(null);
  const [curlDir, setCurlDir] = useState<'next' | 'prev' | null>(null);
  const [coverStudioOpen, setCoverStudioOpen] = useState(false);
  const [coverStudioSide, setCoverStudioSide] = useState<'front' | 'back'>('front');
  const [spreadIndex, setSpreadIndex] = useState(0); // desktop pair start (0, 2, 4...)
  const [mobileIndex, setMobileIndex] = useState(0);
  const [activePageId, setActivePageId] = useState<number | null>(initialPageId ?? orderedPages[0]?.id ?? null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [turnAnim, setTurnAnim] = useState<'next' | 'prev' | null>(null);
  const [toolTab, setToolTab] = useState<ToolTab>('write');
  const [stickerCat, setStickerCat] = useState<StickerCategory>('Flowers & Nature');
  const [tocOpen, setTocOpen] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isDesktop, setIsDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [confirmTemplate, setConfirmTemplate] = useState<JournalTemplate | null>(null);

  // Undo/Redo history per page id
  const [historyMap, setHistoryMap] = useState<Record<number, {past: ScrapbookElement[][]; future: ScrapbookElement[][]}>>({});
  const saveTimersRef = useRef<Map<number, number>>(new Map());
  const pendingPatchesRef = useRef<Map<number, Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>>>(new Map());
  const bookAnimTimerRef = useRef<number | null>(null);
  const curlTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);

  // Local editable mirror of pages for instant 60fps dragging/typing
  const [localPages, setLocalPages] = useState<JournalPage[]>(orderedPages);

  useEffect(() => {
    setLocalPages((prev) => {
      const pendingIds = new Set(saveTimersRef.current.keys());
      return orderedPages.map((serverPg) => {
        if (pendingIds.has(serverPg.id)) {
          return prev.find((lp) => lp.id === serverPg.id) ?? serverPg;
        }
        return serverPg;
      });
    });
  }, [orderedPages]);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Jump straight to requested page when opening from search
  useEffect(() => {
    if (!initialPageId) return;
    const idx = localPages.findIndex((p) => p.id === initialPageId);
    if (idx >= 0) {
      setSpreadIndex(idx % 2 === 0 ? idx : idx - 1);
      setMobileIndex(idx);
      setActivePageId(initialPageId);
      setBookStage('open');
      setCoverAnim(null);
    }
  }, [initialPageId]);

  useEffect(() => {
    if (!activePageId && localPages[0]) {
      setActivePageId(localPages[0].id);
    }
  }, [activePageId, localPages]);

  // Tell the PWA update manager when a user is actively editing an open journal spread
  useEffect(() => {
    setEditLock('scrapbook-editor', bookStage === 'open');
    return () => {
      setEditLock('scrapbook-editor', false);
    };
  }, [bookStage]);

  // Flush pending timers on unmount
  useEffect(() => {
    return () => {
      saveTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      saveTimersRef.current.clear();
      pendingPatchesRef.current.clear();
      setUnsavedEditLock('scrapbook-editor', false);
      if (bookAnimTimerRef.current) window.clearTimeout(bookAnimTimerRef.current);
      if (curlTimerRef.current) window.clearTimeout(curlTimerRef.current);
    };
  }, []);

  // Immediately flush any queued journal saves before a user-confirmed PWA update reloads
  useEffect(() => {
    const onPrepareUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{promises: Promise<unknown>[]}>).detail;
      if (saveTimersRef.current.size === 0 && pendingPatchesRef.current.size === 0) return;
      saveTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      saveTimersRef.current.clear();
      const entries = Array.from(pendingPatchesRef.current.entries());
      pendingPatchesRef.current.clear();
      entries.forEach(([pageId, patch]) => {
        const p = Promise.resolve(onUpdatePage(pageId, patch)).then(() => {
          setSaveState('saved');
        });
        detail?.promises?.push(p);
      });
      setUnsavedEditLock('scrapbook-editor', false);
    };
    window.addEventListener(PREPARE_UPDATE_EVENT, onPrepareUpdate);
    return () => window.removeEventListener(PREPARE_UPDATE_EVENT, onPrepareUpdate);
  }, [onUpdatePage]);

  const coverMeta = NOTEBOOK_COVERS[notebook.coverStyle] ?? NOTEBOOK_COVERS.daily;

  const scheduleSave = useCallback(
    (pageId: number, patch: Partial<Omit<JournalPage, 'id' | 'notebookId' | 'createdAt' | 'updatedAt'>>) => {
      const existing = saveTimersRef.current.get(pageId);
      if (existing) window.clearTimeout(existing);
      pendingPatchesRef.current.set(pageId, patch);
      setUnsavedEditLock('scrapbook-editor', true);
      setSaveState('saving');
      const timer = window.setTimeout(async () => {
        saveTimersRef.current.delete(pageId);
        pendingPatchesRef.current.delete(pageId);
        try {
          await onUpdatePage(pageId, patch);
          setSaveState('saved');
        } catch {
          setSaveState('error');
          onNotify(t('Could not save page changes.', 'تعذر حفظ تغييرات الصفحة.'), 'error');
        } finally {
          if (pendingPatchesRef.current.size === 0) {
            setUnsavedEditLock('scrapbook-editor', false);
          }
        }
      }, 650);
      saveTimersRef.current.set(pageId, timer);
    },
    [onUpdatePage, onNotify, t],
  );

  const activePage = useMemo(
    () => localPages.find((p) => p.id === activePageId) ?? localPages[isDesktop ? spreadIndex : mobileIndex] ?? null,
    [localPages, activePageId, isDesktop, spreadIndex, mobileIndex],
  );

  const selectedElement = useMemo(
    () => activePage?.elements.find((e) => e.id === selectedElementId) ?? null,
    [activePage, selectedElementId],
  );

  const pushHistory = useCallback((pageId: number, prevElements: ScrapbookElement[]) => {
    setHistoryMap((curr) => {
      const entry = curr[pageId] ?? {past: [], future: []};
      return {
        ...curr,
        [pageId]: {
          past: [...entry.past.slice(-24), structuredClone(prevElements)],
          future: [],
        },
      };
    });
  }, []);

  const mutateActivePage = useCallback(
    (
      pageId: number,
      updater: (pg: JournalPage) => JournalPage,
      options?: {recordHistory?: boolean; immediate?: boolean},
    ) => {
      setLocalPages((prev) => {
        const target = prev.find((p) => p.id === pageId);
        if (!target) return prev;
        if (options?.recordHistory) {
          pushHistory(pageId, target.elements);
        }
        const updated = updater(target);
        scheduleSave(pageId, {
          title: updated.title,
          date: updated.date,
          mood: updated.mood,
          paperStyle: updated.paperStyle,
          paperTint: updated.paperTint,
          borderStyle: updated.borderStyle,
          templateId: updated.templateId,
          elements: updated.elements,
        });
        return prev.map((p) => (p.id === pageId ? updated : p));
      });
    },
    [pushHistory, scheduleSave],
  );

  const snapshotBeforeDragRef = useRef<ScrapbookElement[] | null>(null);

  const handleUpdateElement = useCallback(
    (pageId: number, elId: string, patch: Partial<ScrapbookElement>, record = false) => {
      if (record) {
        snapshotBeforeDragRef.current = null;
      } else if (!snapshotBeforeDragRef.current) {
        const found = localPages.find((p) => p.id === pageId);
        if (found) snapshotBeforeDragRef.current = structuredClone(found.elements);
      }
      mutateActivePage(
        pageId,
        (pg) => ({
          ...pg,
          elements: pg.elements.map((el) => (el.id === elId ? {...el, ...patch} : el)),
        }),
        {recordHistory: record},
      );
    },
    [localPages, mutateActivePage],
  );

  const handleCommitSnapshot = useCallback(
    (pageId: number) => {
      if (snapshotBeforeDragRef.current) {
        pushHistory(pageId, snapshotBeforeDragRef.current);
        snapshotBeforeDragRef.current = null;
      }
    },
    [pushHistory],
  );

  const handleUndo = useCallback(() => {
    if (!activePage) return;
    const entry = historyMap[activePage.id];
    if (!entry || entry.past.length === 0) return;
    const prevElements = entry.past[entry.past.length - 1];
    const currentSnapshot = structuredClone(activePage.elements);
    setHistoryMap((curr) => ({
      ...curr,
      [activePage.id]: {
        past: entry.past.slice(0, -1),
        future: [currentSnapshot, ...entry.future.slice(0, 24)],
      },
    }));
    mutateActivePage(activePage.id, (pg) => ({...pg, elements: prevElements}));
  }, [activePage, historyMap, mutateActivePage]);

  const handleRedo = useCallback(() => {
    if (!activePage) return;
    const entry = historyMap[activePage.id];
    if (!entry || entry.future.length === 0) return;
    const nextElements = entry.future[0];
    const currentSnapshot = structuredClone(activePage.elements);
    setHistoryMap((curr) => ({
      ...curr,
      [activePage.id]: {
        past: [...entry.past.slice(-24), currentSnapshot],
        future: entry.future.slice(1),
      },
    }));
    mutateActivePage(activePage.id, (pg) => ({...pg, elements: nextElements}));
  }, [activePage, historyMap, mutateActivePage]);

  // Keyboard shortcuts for Undo / Redo / Delete
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput && selectedElementId && activePage) {
        mutateActivePage(
          activePage.id,
          (pg) => ({...pg, elements: pg.elements.filter((el) => el.id !== selectedElementId)}),
          {recordHistory: true},
        );
        setSelectedElementId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, selectedElementId, activePage, mutateActivePage]);

  const triggerTurnAnim = useCallback((dir: 'next' | 'prev') => {
    setTurnAnim(dir);
    setCurlDir(dir);
    if (curlTimerRef.current) window.clearTimeout(curlTimerRef.current);
    curlTimerRef.current = window.setTimeout(() => {
      setTurnAnim(null);
      setCurlDir(null);
    }, 520);
  }, []);

  const openCoverStudio = (side: 'front' | 'back' = 'front') => {
    setCoverStudioSide(side);
    setCoverStudioOpen(true);
  };

  const openJournalFromCover = useCallback(() => {
    if (coverAnim) return;
    if (bookAnimTimerRef.current) window.clearTimeout(bookAnimTimerRef.current);
    setCoverAnim('opening');
    bookAnimTimerRef.current = window.setTimeout(() => {
      setBookStage('open');
      setCoverAnim(null);
      if (!activePageId && localPages[0]) {
        setActivePageId(localPages[0].id);
      }
      triggerTurnAnim('next');
    }, 640);
  }, [coverAnim, activePageId, localPages, triggerTurnAnim]);

  const closeJournalToFront = useCallback(() => {
    if (coverAnim) return;
    if (bookAnimTimerRef.current) window.clearTimeout(bookAnimTimerRef.current);
    setSelectedElementId(null);
    setBookStage('front');
    setCoverAnim('closing');
    bookAnimTimerRef.current = window.setTimeout(() => {
      setCoverAnim(null);
    }, 620);
  }, [coverAnim]);

  const goBackToLastPageFromBack = useCallback(() => {
    if (localPages.length === 0) {
      closeJournalToFront();
      return;
    }
    const lastIdx = localPages.length - 1;
    const lastSpread = lastIdx % 2 === 0 ? lastIdx : lastIdx - 1;
    setSpreadIndex(Math.max(0, lastSpread));
    setMobileIndex(lastIdx);
    setActivePageId(localPages[lastIdx]?.id ?? null);
    setBookStage('open');
    triggerTurnAnim('prev');
  }, [localPages, closeJournalToFront, triggerTurnAnim]);

  const addElementToPage = (pageId: number, el: ScrapbookElement) => {
    mutateActivePage(pageId, (pg) => ({...pg, elements: [...pg.elements, el]}), {recordHistory: true});
    setActivePageId(pageId);
    setSelectedElementId(el.id);
  };

  const addQuickElement = (partial: Omit<ScrapbookElement, 'id' | 'zIndex'>) => {
    if (!activePage) return;
    const maxZ = activePage.elements.reduce((m, el) => Math.max(m, el.zIndex), 1);
    const id = uid(partial.type);
    addElementToPage(activePage.id, {id, zIndex: maxZ + 1, ...partial});
  };

  const handlePhotoUpload = async (file: File, pageId?: number, xPct = 20, yPct = 22) => {
    const targetId = pageId ?? activePage?.id;
    if (!targetId) return;
    try {
      const dataUrl = await compressImageFile(file);
      const pg = localPages.find((p) => p.id === targetId);
      const maxZ = (pg?.elements ?? []).reduce((m, el) => Math.max(m, el.zIndex), 1);
      addElementToPage(targetId, {
        id: uid('photo'),
        type: 'photo',
        x: Math.min(40, xPct),
        y: Math.min(45, yPct),
        width: 56,
        height: 44,
        rotation: Math.round((Math.random() - 0.5) * 6),
        zIndex: maxZ + 1,
        src: dataUrl,
        caption: t('Sweet memory', 'ذكرى جميلة'),
        frameStyle: 'polaroid',
        cropX: 50,
        cropY: 50,
        cropZoom: 1,
      });
      onNotify(t('Photo added to your page.', 'تمت إضافة الصورة إلى الصفحة.'), 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Could not add photo.', 'تعذر إضافة الصورة.'), 'error');
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handlePhotoUpload(file);
    e.target.value = '';
  };

  const handleNewPage = async (template?: JournalTemplate) => {
    const tpl = template ?? JOURNAL_TEMPLATES.find((x) => x.id === 'daily')!;
    const localizedTitle =
      tpl.id === 'blank' ? t('Untitled page', 'صفحة جديدة') : tplName(tpl.id, tpl.name);
    try {
      const created = await onCreatePage(notebook.id, {
        title: localizedTitle,
        date: todayIso,
        mood: 'calm',
        paperStyle: tpl.paperStyle,
        paperTint: tpl.paperTint,
        borderStyle: tpl.borderStyle,
        templateId: tpl.id,
        elements: tpl.build(todayIso),
      });
      setLocalPages((prev) => [...prev, created]);
      const newIdx = localPages.length;
      setSpreadIndex(newIdx % 2 === 0 ? newIdx : newIdx - 1);
      setMobileIndex(newIdx);
      setActivePageId(created.id);
      setSelectedElementId(null);
      setBookStage('open');
      setCoverAnim(null);
      triggerTurnAnim('next');
      onNotify(mode === 'ar' ? `تمت إضافة "${created.title}".` : `Added "${created.title}".`, 'success');
    } catch {
      onNotify(t('Could not add page.', 'تعذر إضافة الصفحة.'), 'error');
    }
  };

  const applyTemplateToCurrent = (tpl: JournalTemplate) => {
    if (!activePage) return;
    mutateActivePage(
      activePage.id,
      (pg) => ({
        ...pg,
        paperStyle: tpl.paperStyle,
        paperTint: tpl.paperTint,
        borderStyle: tpl.borderStyle,
        templateId: tpl.id,
        elements: tpl.build(pg.date),
      }),
      {recordHistory: true},
    );
    setSelectedElementId(null);
    setConfirmTemplate(null);
    onNotify(mode === 'ar' ? `تم تطبيق قالب ${tplName(tpl.id, tpl.name)}.` : `Applied ${tpl.name} layout.`, 'success');
  };

  const handleMoveLayer = (pageId: number, elId: string, dir: 'up' | 'down') => {
    mutateActivePage(
      pageId,
      (pg) => {
        const sorted = [...pg.elements].sort((a, b) => a.zIndex - b.zIndex);
        const idx = sorted.findIndex((e) => e.id === elId);
        if (idx < 0) return pg;
        const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return pg;
        const next = [...sorted];
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        return {...pg, elements: next.map((e, i) => ({...e, zIndex: i + 1}))};
      },
      {recordHistory: true},
    );
  };

  const handleDuplicateElement = () => {
    if (!activePage || !selectedElement) return;
    const maxZ = activePage.elements.reduce((m, el) => Math.max(m, el.zIndex), 1);
    const copy: ScrapbookElement = {
      ...structuredClone(selectedElement),
      id: uid(selectedElement.type),
      x: Math.min(82, selectedElement.x + 4),
      y: Math.min(82, selectedElement.y + 4),
      zIndex: maxZ + 1,
    };
    addElementToPage(activePage.id, copy);
  };

  const handleDeleteCurrentPage = async (pageId: number) => {
    if (localPages.length <= 1) {
      onNotify(t('Keep at least one page inside this notebook.', 'أبقي صفحة واحدة على الأقل داخل الدفتر.'), 'info');
      return;
    }
    try {
      await onDeletePage(pageId);
      const remaining = localPages.filter((p) => p.id !== pageId);
      setLocalPages(remaining);
      const nextIdx = Math.max(0, Math.min(mobileIndex, remaining.length - 1));
      setMobileIndex(nextIdx);
      setSpreadIndex(nextIdx % 2 === 0 ? nextIdx : nextIdx - 1);
      setActivePageId(remaining[nextIdx]?.id ?? null);
      setSelectedElementId(null);
      onNotify(t('Page removed.', 'تم حذف الصفحة.'));
    } catch {
      onNotify(t('Could not delete page.', 'تعذر حذف الصفحة.'), 'error');
    }
  };

  const handleDuplicateCurrentPage = async (pageId: number) => {
    try {
      const copy = await onDuplicatePage(pageId);
      const idx = localPages.findIndex((p) => p.id === pageId);
      const next = [...localPages];
      next.splice(idx + 1, 0, copy);
      setLocalPages(next.map((p, i) => ({...p, pageOrder: i})));
      setActivePageId(copy.id);
      const newIdx = idx + 1;
      setMobileIndex(newIdx);
      setSpreadIndex(newIdx % 2 === 0 ? newIdx : newIdx - 1);
      onNotify(t('Page duplicated.', 'تم نسخ الصفحة.'), 'success');
    } catch {
      onNotify(t('Could not duplicate page.', 'تعذر نسخ الصفحة.'), 'error');
    }
  };

  const handleReorderSingle = async (idx: number, dir: -1 | 1) => {
    const swap = idx + dir;
    if (swap < 0 || swap >= localPages.length) return;
    const next = [...localPages];
    [next[idx], next[swap]] = [next[swap], next[idx]];
    const ordered = next.map((p, i) => ({...p, pageOrder: i}));
    setLocalPages(ordered);
    try {
      await onReorderPages(notebook.id, ordered.map((p) => p.id));
    } catch {
      onNotify(t('Could not reorder pages.', 'تعذر إعادة ترتيب الصفحات.'), 'error');
    }
  };

  const goPrev = useCallback(() => {
    if (bookStage === 'back') {
      goBackToLastPageFromBack();
      return;
    }
    if (isDesktop) {
      if (spreadIndex <= 0) {
        closeJournalToFront();
        return;
      }
      const next = Math.max(0, spreadIndex - 2);
      setSpreadIndex(next);
      setActivePageId(localPages[next]?.id ?? null);
    } else {
      if (mobileIndex <= 0) {
        closeJournalToFront();
        return;
      }
      const next = mobileIndex - 1;
      setMobileIndex(next);
      setActivePageId(localPages[next]?.id ?? null);
    }
    setSelectedElementId(null);
    triggerTurnAnim('prev');
  }, [bookStage, goBackToLastPageFromBack, isDesktop, spreadIndex, mobileIndex, localPages, closeJournalToFront, triggerTurnAnim]);

  const goNext = useCallback(() => {
    if (bookStage === 'front') {
      openJournalFromCover();
      return;
    }
    if (isDesktop) {
      if (spreadIndex + 2 >= localPages.length) {
        setSelectedElementId(null);
        setBookStage('back');
        return;
      }
      const next = spreadIndex + 2;
      setSpreadIndex(next);
      setActivePageId(localPages[next]?.id ?? null);
    } else {
      if (mobileIndex + 1 >= localPages.length) {
        setSelectedElementId(null);
        setBookStage('back');
        return;
      }
      const next = mobileIndex + 1;
      setMobileIndex(next);
      setActivePageId(localPages[next]?.id ?? null);
    }
    setSelectedElementId(null);
    triggerTurnAnim('next');
  }, [bookStage, openJournalFromCover, isDesktop, spreadIndex, mobileIndex, localPages, triggerTurnAnim]);

  // Keyboard arrow navigation when not editing inputs or modals
  useEffect(() => {
    const onArrowNav = (e: KeyboardEvent) => {
      if (coverStudioOpen || tocOpen || Boolean(confirmTemplate) || selectedElementId) return;
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) goNext();
        else goPrev();
      }
    };
    window.addEventListener('keydown', onArrowNav);
    return () => window.removeEventListener('keydown', onArrowNav);
  }, [coverStudioOpen, tocOpen, confirmTemplate, selectedElementId, isRtl, goPrev, goNext]);

  const jumpToPage = (idx: number) => {
    setSpreadIndex(idx % 2 === 0 ? idx : idx - 1);
    setMobileIndex(idx);
    setActivePageId(localPages[idx]?.id ?? null);
    setSelectedElementId(null);
    setBookStage('open');
    setCoverAnim(null);
    setTocOpen(false);
    triggerTurnAnim('next');
  };

  const onTouchStart = (e: TouchEvent) => {
    if (selectedElementId) return;
    touchStartXRef.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (touchStartXRef.current === null || selectedElementId) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (isRtl) {
      if (dx > 55) goNext();
      else if (dx < -55) goPrev();
    } else {
      if (dx < -55) goNext();
      else if (dx > 55) goPrev();
    }
  };

  const onSpreadPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || selectedElementId) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, textarea, select, [contenteditable="true"], [data-scrapbook-el]')) return;
    pointerStartXRef.current = e.clientX;
  };
  const onSpreadPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null || selectedElementId) return;
    const dx = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(dx) < 65) return;
    if (isRtl) {
      if (dx > 65) goNext();
      else if (dx < -65) goPrev();
    } else {
      if (dx < -65) goNext();
      else if (dx > 65) goPrev();
    }
  };

  const canUndo = Boolean(activePage && historyMap[activePage.id]?.past.length);
  const canRedo = Boolean(activePage && historyMap[activePage.id]?.future.length);

  const leftPage = localPages[spreadIndex] ?? null;
  const rightPage = localPages[spreadIndex + 1] ?? null;
  const singlePage = localPages[mobileIndex] ?? localPages[0] ?? null;

  const isTextSelected =
    selectedElement &&
    (selectedElement.type === 'text' ||
      selectedElement.type === 'heading' ||
      selectedElement.type === 'sticky' ||
      selectedElement.type === 'scrap');

  const startDragItem = (e: React.DragEvent, payload: Partial<ScrapbookElement>) => {
    e.dataTransfer.setData('application/x-youmi-item', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const frontCoverDesign = useMemo(
    () => resolveCoverDesign(notebook, 'front', mode),
    [notebook, mode],
  );
  const backCoverDesign = useMemo(
    () => resolveCoverDesign(notebook, 'back', mode),
    [notebook, mode],
  );

  // Stage 1: Closed Front Hardcover Screen (with realistic 3D swing open/close)
  if (bookStage === 'front') {
    return (
      <div className="animate-fade-rise flex flex-col items-center gap-6 py-4">
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToShelf}
            className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
          >
            {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />} {t('All notebooks', 'كل الدفاتر')}
          </button>
          <div className="flex items-center gap-2">
            {onUpdateNotebook && (
              <button
                type="button"
                onClick={() => openCoverStudio('front')}
                className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <Palette className="h-4 w-4 text-[var(--accent-lavender)]" /> {t('Customize cover', 'تصميم الغلاف')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
            >
              <LayoutGrid className="h-4 w-4" /> {t('Contents', 'الفهرس')}
            </button>
          </div>
        </div>

        <div className="book-stage flex w-full flex-col items-center py-2">
          <button
            type="button"
            onClick={openJournalFromCover}
            onTouchStart={onTouchStart}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null) return;
              const dx = e.changedTouches[0].clientX - touchStartXRef.current;
              touchStartXRef.current = null;
              if (isRtl ? dx > 45 : dx < -45) openJournalFromCover();
            }}
            className="group relative aspect-[3/4] w-full max-w-[360px] cursor-pointer text-start transition-transform duration-300 hover:-translate-y-1.5"
            aria-label={`${t('Open', 'فتح')} ${notebook.title}`}
          >
            {/* Inside first page revealed beneath the swinging front cover */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-s-[10px] rounded-e-[22px] border border-[#E5DACB] bg-[#FFFBF4] shadow-[inset_16px_0_28px_-20px_rgba(65,50,82,0.22)]">
              <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                <span className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} text-[#8E7AA8]`}>
                  {notebook.title}
                </span>
                <p className="mt-2 text-xs text-[#85818D]">
                  {mode === 'ar'
                    ? `${formatNumber(localPages.length)} ${localPages.length === 1 ? 'صفحة' : 'صفحات'}`
                    : `${localPages.length} ${localPages.length === 1 ? 'page' : 'pages'}`}
                </p>
              </div>
            </div>

            {/* 3D Hardcover Leaf */}
            <div
              className={`book-hardcover-depth absolute inset-0 overflow-hidden rounded-s-[10px] rounded-e-[22px] ${
                coverAnim === 'opening'
                  ? 'cover-opening-leaf'
                  : coverAnim === 'closing'
                    ? 'cover-closing-leaf'
                    : ''
              }`}
            >
              <JournalCoverSurface
                design={frontCoverDesign}
                side="front"
                ribbonColor={notebook.ribbonColor}
                interactive={false}
              />
            </div>
          </button>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openJournalFromCover}
              className="flex items-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-92"
            >
              <BookOpen className="h-4 w-4" /> {t('Open journal', 'فتح الدفتر')}
            </button>
            {onUpdateNotebook && (
              <button
                type="button"
                onClick={() => openCoverStudio('front')}
                className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <Palette className="h-4 w-4" /> {t('Design cover', 'تخصيص الغلاف')}
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {t('Tap or swipe the cover to open', 'اضغطي على الغلاف أو اسحبيه للفتح')}
          </p>
        </div>

        {/* TOC Modal even from cover */}
        <TOCModal
          open={tocOpen}
          onClose={() => setTocOpen(false)}
          pages={localPages}
          notebookTitle={notebook.title}
          onJump={jumpToPage}
          onAddPage={() => void handleNewPage()}
          onDuplicate={(id) => void handleDuplicateCurrentPage(id)}
          onDelete={(id) => void handleDeleteCurrentPage(id)}
          onMove={(idx, dir) => void handleReorderSingle(idx, dir)}
        />

        {onUpdateNotebook && (
          <CoverStudioModal
            open={coverStudioOpen}
            notebook={notebook}
            initialSide={coverStudioSide}
            onClose={() => setCoverStudioOpen(false)}
            onSaveCover={(patch) => onUpdateNotebook(notebook.id, patch)}
            onNotify={onNotify}
          />
        )}
      </div>
    );
  }

  // Stage 3: Back Hardcover Screen (tap or close returns to Front Cover with 3D swing)
  if (bookStage === 'back') {
    return (
      <div className="animate-fade-rise flex flex-col items-center gap-6 py-4">
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={goBackToLastPageFromBack}
            className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
          >
            {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />} {t('Previous page', 'الصفحة السابقة')}
          </button>
          <div className="flex items-center gap-2">
            {onUpdateNotebook && (
              <button
                type="button"
                onClick={() => openCoverStudio('back')}
                className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <Palette className="h-4 w-4 text-[var(--accent-lavender)]" /> {t('Customize back cover', 'تصميم الغلاف الخلفي')}
              </button>
            )}
            <button
              type="button"
              onClick={onBackToShelf}
              className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {t('Library', 'المكتبة')}
            </button>
          </div>
        </div>

        <div className="book-stage flex w-full flex-col items-center py-2">
          <button
            type="button"
            onClick={closeJournalToFront}
            onTouchStart={onTouchStart}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null) return;
              const dx = e.changedTouches[0].clientX - touchStartXRef.current;
              touchStartXRef.current = null;
              if (isRtl ? dx < -45 : dx > 45) goBackToLastPageFromBack();
              else if (isRtl ? dx > 45 : dx < -45) closeJournalToFront();
            }}
            className="book-hardcover-depth group relative aspect-[3/4] w-full max-w-[360px] cursor-pointer overflow-hidden rounded-s-[22px] rounded-e-[10px] text-start transition-transform duration-300 hover:-translate-y-1.5"
            aria-label={t('Close journal and return to front cover', 'إغلاق الدفتر والعودة إلى الغلاف الأمامي')}
          >
            <JournalCoverSurface
              design={backCoverDesign}
              side="back"
              ribbonColor={notebook.ribbonColor}
              interactive={false}
            />
          </button>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={closeJournalToFront}
              className="flex items-center gap-2 rounded-2xl bg-[var(--accent-lavender)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-92"
            >
              <BookOpen className="h-4 w-4" /> {t('Close journal', 'إغلاق الدفتر')}
            </button>
            <button
              type="button"
              onClick={() => {
                void handleNewPage().then(() => setBookStage('open'));
              }}
              className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
            >
              <Plus className="h-4 w-4" /> {t('Add new page', 'إضافة صفحة جديدة')}
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {t('The end — tap the back cover to close', 'نهاية الدفتر — اضغطي على الغلاف الخلفي للإغلاق')}
          </p>
        </div>

        {onUpdateNotebook && (
          <CoverStudioModal
            open={coverStudioOpen}
            notebook={notebook}
            initialSide={coverStudioSide}
            onClose={() => setCoverStudioOpen(false)}
            onSaveCover={(patch) => onUpdateNotebook(notebook.id, patch)}
            onNotify={onNotify}
          />
        )}
      </div>
    );
  }

  return (
    <div className="animate-fade-rise space-y-4">
      {/* Top Notebook Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToShelf}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
          >
            {isRtl ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />} {t('Library', 'المكتبة')}
          </button>
          <button
            type="button"
            onClick={closeJournalToFront}
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:flex"
          >
            {t('Cover', 'الغلاف')}
          </button>
          {onUpdateNotebook && (
            <button
              type="button"
              onClick={() => openCoverStudio('front')}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              title={t('Customize cover', 'تصميم الغلاف')}
              aria-label={t('Customize cover', 'تصميم الغلاف')}
            >
              <Palette className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
              <span className="hidden md:inline">{t('Cover studio', 'استوديو الغلاف')}</span>
            </button>
          )}
          <div className="min-w-0 ps-1">
            <h2 dir="auto" className="truncate py-0.5 text-base font-bold text-[var(--text-primary)]">{notebook.title}</h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Save status */}
          <span className="me-1 hidden items-center gap-1 text-xs text-[var(--text-muted)] sm:flex">
            {saveState === 'saving' && t('Saving...', 'جاري الحفظ...')}
            {saveState === 'saved' && (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--accent-sage)]" /> {t('Saved', 'تم الحفظ')}
              </>
            )}
            {saveState === 'error' && t('Save error', 'تعذر الحفظ')}
          </span>

          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-35"
            title={t('Undo (Ctrl+Z)', 'تراجع')}
            aria-label={t('Undo', 'تراجع')}
          >
            <Undo2 className="h-4 w-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-35"
            title={t('Redo (Ctrl+Shift+Z)', 'إعادة')}
            aria-label={t('Redo', 'إعادة')}
          >
            <Redo2 className="h-4 w-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={() => setTocOpen(true)}
            aria-label={t('Pages', 'الصفحات')}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)] tabular-nums"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('Pages', 'الصفحات')} ({formatNumber(localPages.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => void handleNewPage()}
            aria-label={t('New page', 'صفحة جديدة')}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent-lavender)] px-3 text-xs font-semibold text-white hover:opacity-92"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('New page', 'صفحة جديدة')}</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Open Book Spread + Right/Bottom Scrapbook Toolbox */}
      <div className="grid gap-5 xl:grid-cols-[1fr_308px]">
        {/* Open-Book Desk Area */}
        <div className="scrapbook-desk flex flex-col items-center justify-between rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/70 p-3 sm:p-5">
          {/* Spread Container */}
          <div
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            onPointerDown={onSpreadPointerDown}
            onPointerUp={onSpreadPointerUp}
            className={`book-stage animate-book-open relative flex w-full items-center justify-center overflow-hidden rounded-2xl ${
              turnAnim === 'next' ? 'animate-turn-next' : turnAnim === 'prev' ? 'animate-turn-prev' : ''
            }`}
          >
            {/* Realistic 3D Page-Curl Flipping Sheet Overlay */}
            {curlDir && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 z-30 rounded-xl shadow-[0_14px_34px_-12px_rgba(45,30,60,0.34)] ${
                  isDesktop ? 'w-1/2 end-0' : 'inset-x-0'
                } ${curlDir === 'next' ? 'page-curl-next' : 'page-curl-prev'}`}
                style={{
                  background:
                    'linear-gradient(100deg, rgba(255,252,246,0.97) 0%, rgba(246,238,226,0.94) 55%, rgba(226,214,200,0.88) 100%)',
                }}
              />
            )}
            {isDesktop ? (
              <div className="relative grid w-full max-w-[820px] grid-cols-2 items-stretch">
                {/* Leading Page (Left in LTR, Right in RTL) */}
                <div className="book-stack-left relative z-[2] rounded-s-[14px]">
                  {leftPage ? (
                    <ScrapbookPageCanvas
                      page={leftPage}
                      pageNumber={spreadIndex + 1}
                      side="left"
                      isActivePage={activePage?.id === leftPage.id}
                      selectedElementId={activePage?.id === leftPage.id ? selectedElementId : null}
                      onActivatePage={() => setActivePageId(leftPage.id)}
                      onSelectElement={(id) => {
                        setActivePageId(leftPage.id);
                        setSelectedElementId(id);
                      }}
                      onUpdateElement={(id, patch, rec) => handleUpdateElement(leftPage.id, id, patch, rec)}
                      onCommitSnapshot={() => handleCommitSnapshot(leftPage.id)}
                      canUndo={Boolean(historyMap[leftPage.id]?.past.length)}
                      canRedo={Boolean(historyMap[leftPage.id]?.future.length)}
                      onUndo={handleUndo}
                      onRedo={handleRedo}
                      onDeleteElement={(id) => {
                        mutateActivePage(
                          leftPage.id,
                          (pg) => ({...pg, elements: pg.elements.filter((e) => e.id !== id)}),
                          {recordHistory: true},
                        );
                        setSelectedElementId(null);
                      }}
                      onMoveLayer={(id, dir) => handleMoveLayer(leftPage.id, id, dir)}
                      onAddElementAt={(el) => addElementToPage(leftPage.id, el)}
                      onDropImageFile={(file, x, y) => void handlePhotoUpload(file, leftPage.id, x, y)}
                      onClickEmptyPaper={(x, y) =>
                        addElementToPage(leftPage.id, {
                          id: uid('text'),
                          type: 'text',
                          x,
                          y,
                          width: 48,
                          rotation: 0,
                          zIndex: leftPage.elements.reduce((m, e) => Math.max(m, e.zIndex), 1) + 1,
                          content: t('Write here...', 'اكتبي هنا...'),
                          fontFamily: mode === 'ar' ? 'marhey' : 'sans',
                          fontSize: 14,
                          color: PAPER_TINT_STYLES[leftPage.paperTint]?.ink ?? '#51445F',
                          align: mode === 'ar' ? 'right' : 'left',
                        })
                      }
                    />
                  ) : null}
                </div>

                {/* Central Spine Seam */}
                <div
                  className="pointer-events-none inset-x-0 mx-auto absolute top-0 bottom-0 z-10 w-6"
                  style={{
                    background:
                      'linear-gradient(to right, transparent, rgba(58,42,74,0.18) 46%, rgba(45,30,60,0.28) 50%, rgba(58,42,74,0.18) 54%, transparent)',
                  }}
                />
                {/* Ribbon peeking along spine */}
                <div
                  className="pointer-events-none inset-x-0 mx-auto absolute -bottom-2 z-20 h-7 w-3 rounded-b-[2px] opacity-90 shadow-xs"
                  style={{
                    backgroundColor: notebook.ribbonColor || coverMeta.defaultRibbon,
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
                  }}
                />

                {/* Trailing Page (Right in LTR, Left in RTL) */}
                <div className="book-stack-right relative z-[1] rounded-e-[14px]">
                  {rightPage ? (
                    <ScrapbookPageCanvas
                      page={rightPage}
                      pageNumber={spreadIndex + 2}
                      side="right"
                      isActivePage={activePage?.id === rightPage.id}
                      selectedElementId={activePage?.id === rightPage.id ? selectedElementId : null}
                      onActivatePage={() => setActivePageId(rightPage.id)}
                      onSelectElement={(id) => {
                        setActivePageId(rightPage.id);
                        setSelectedElementId(id);
                      }}
                      onUpdateElement={(id, patch, rec) => handleUpdateElement(rightPage.id, id, patch, rec)}
                      onCommitSnapshot={() => handleCommitSnapshot(rightPage.id)}
                      canUndo={Boolean(historyMap[rightPage.id]?.past.length)}
                      canRedo={Boolean(historyMap[rightPage.id]?.future.length)}
                      onUndo={handleUndo}
                      onRedo={handleRedo}
                      onDeleteElement={(id) => {
                        mutateActivePage(
                          rightPage.id,
                          (pg) => ({...pg, elements: pg.elements.filter((e) => e.id !== id)}),
                          {recordHistory: true},
                        );
                        setSelectedElementId(null);
                      }}
                      onMoveLayer={(id, dir) => handleMoveLayer(rightPage.id, id, dir)}
                      onAddElementAt={(el) => addElementToPage(rightPage.id, el)}
                      onDropImageFile={(file, x, y) => void handlePhotoUpload(file, rightPage.id, x, y)}
                      onClickEmptyPaper={(x, y) =>
                        addElementToPage(rightPage.id, {
                          id: uid('text'),
                          type: 'text',
                          x,
                          y,
                          width: 48,
                          rotation: 0,
                          zIndex: rightPage.elements.reduce((m, e) => Math.max(m, e.zIndex), 1) + 1,
                          content: t('Write here...', 'اكتبي هنا...'),
                          fontFamily: mode === 'ar' ? 'marhey' : 'sans',
                          fontSize: 14,
                          color: PAPER_TINT_STYLES[rightPage.paperTint]?.ink ?? '#51445F',
                          align: mode === 'ar' ? 'right' : 'left',
                        })
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleNewPage()}
                      className="book-page-right flex aspect-[3/4] w-full flex-col items-center justify-center rounded-e-[14px] bg-[#FAF4EC] px-6 text-center text-[var(--text-muted)] transition-colors hover:bg-[#F5ECE2]"
                    >
                      <Plus className="h-7 w-7 opacity-60" />
                      <span className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'} mt-2 text-[var(--text-primary)]`}>
                        {t('Add next page', 'أضيفي الصفحة التالية')}
                      </span>
                      <span className="mt-1 text-xs">{t('Choose from blank or 12 cute templates', 'اختاري صفحة فارغة أو من ١٢ قالبًا جاهزًا')}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Mobile Single-Page View */
              <div className="w-full max-w-[390px]">
                {singlePage && (
                  <ScrapbookPageCanvas
                    page={singlePage}
                    pageNumber={mobileIndex + 1}
                    side="single"
                    isActivePage
                    selectedElementId={selectedElementId}
                    onActivatePage={() => setActivePageId(singlePage.id)}
                    onSelectElement={setSelectedElementId}
                    onUpdateElement={(id, patch, rec) => handleUpdateElement(singlePage.id, id, patch, rec)}
                    onCommitSnapshot={() => handleCommitSnapshot(singlePage.id)}
                    canUndo={Boolean(historyMap[singlePage.id]?.past.length)}
                    canRedo={Boolean(historyMap[singlePage.id]?.future.length)}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onDeleteElement={(id) => {
                      mutateActivePage(
                        singlePage.id,
                        (pg) => ({...pg, elements: pg.elements.filter((e) => e.id !== id)}),
                        {recordHistory: true},
                      );
                      setSelectedElementId(null);
                    }}
                    onMoveLayer={(id, dir) => handleMoveLayer(singlePage.id, id, dir)}
                    onAddElementAt={(el) => addElementToPage(singlePage.id, el)}
                    onDropImageFile={(file, x, y) => void handlePhotoUpload(file, singlePage.id, x, y)}
                    onClickEmptyPaper={(x, y) =>
                      addElementToPage(singlePage.id, {
                        id: uid('text'),
                        type: 'text',
                        x,
                        y,
                        width: 58,
                        rotation: 0,
                        zIndex: singlePage.elements.reduce((m, e) => Math.max(m, e.zIndex), 1) + 1,
                        content: t('Write here...', 'اكتبي هنا...'),
                        fontFamily: mode === 'ar' ? 'marhey' : 'sans',
                        fontSize: 14,
                        color: PAPER_TINT_STYLES[singlePage.paperTint]?.ink ?? '#51445F',
                        align: mode === 'ar' ? 'right' : 'left',
                      })
                    }
                  />
                )}
              </div>
            )}
          </div>

          {/* Bottom Spread Navigation & Element Inspector */}
          <div className="mt-4 flex w-full max-w-[820px] flex-col gap-3">
            {selectedElement && activePage && (
              <div className="youmi-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {translateLookup(JOURNAL_ELEMENT_TYPES, selectedElement.type, mode)}
                  </span>
                  <span className="text-[var(--text-muted)]">·</span>
                  <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    {t('Rotate', 'تدوير')}
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      value={selectedElement.rotation}
                      onChange={(e) => handleUpdateElement(activePage.id, selectedElement.id, {rotation: Number(e.target.value)})}
                      className="w-20 accent-[var(--accent-lavender)]"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    {t('Fade', 'الشفافية')}
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={selectedElement.opacity ?? 1}
                      onChange={(e) => handleUpdateElement(activePage.id, selectedElement.id, {opacity: Number(e.target.value)})}
                      className="w-16 accent-[var(--accent-lavender)]"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleUpdateElement(activePage.id, selectedElement.id, {rotation: 0}, true)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]"
                    title={t('Straighten', 'اعتدال')}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveLayer(activePage.id, selectedElement.id, 'up')}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]"
                    title={t('Bring forward', 'تقديم للأمام')}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveLayer(activePage.id, selectedElement.id, 'down')}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]"
                    title={t('Send backward', 'إرسال للخلف')}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDuplicateElement}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]"
                    title={t('Duplicate', 'نسخ')}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      mutateActivePage(
                        activePage.id,
                        (pg) => ({...pg, elements: pg.elements.filter((el) => el.id !== selectedElement.id)}),
                        {recordHistory: true},
                      );
                      setSelectedElementId(null);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#C45F7A] hover:bg-[#FAE7EC]"
                    title={t('Delete element', 'حذف العنصر')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Page Turn Controls */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={goPrev}
                className="flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                <span>{(isDesktop ? spreadIndex === 0 : mobileIndex === 0) ? t('Cover', 'الغلاف') : t('Previous', 'السابق')}</span>
              </button>

              <p className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {mode === 'ar'
                  ? isDesktop
                    ? `الصفحات ${formatNumber(spreadIndex + 1)}${rightPage ? `–${formatNumber(spreadIndex + 2)}` : ''} من ${formatNumber(localPages.length)}`
                    : `صفحة ${formatNumber(mobileIndex + 1)} من ${formatNumber(localPages.length)}`
                  : isDesktop
                    ? `Pages ${spreadIndex + 1}${rightPage ? `–${spreadIndex + 2}` : ''} of ${localPages.length}`
                    : `Page ${mobileIndex + 1} of ${localPages.length}`}
                {activePage?.title ? ` · ${activePage.title}` : ''}
              </p>

              <button
                type="button"
                onClick={goNext}
                className="flex items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
              >
                <span>
                  {(isDesktop ? spreadIndex + 2 >= localPages.length : mobileIndex + 1 >= localPages.length)
                    ? t('Back cover', 'الغلاف الخلفي')
                    : t('Next', 'التالي')}
                </span>
                {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Scrapbook Toolbox Sidebar */}
        <aside className="youmi-surface flex h-fit flex-col rounded-[24px] p-4 xl:sticky xl:top-6">
          {/* Tool Tabs */}
          <div className="grid grid-cols-6 gap-1 rounded-2xl bg-[var(--bg-surface-soft)] p-1">
            {([
              {id: 'write', label: t('Write', 'كتابة'), icon: Type},
              {id: 'photos', label: t('Photos', 'صور'), icon: ImagePlus},
              {id: 'stickers', label: t('Stickers', 'ملصقات'), icon: Sticker},
              {id: 'decor', label: t('Decor', 'تزيين'), icon: Sparkles},
              {id: 'templates', label: t('Layouts', 'قوالب'), icon: LayoutGrid},
              {id: 'page', label: t('Paper', 'ورق'), icon: Palette},
            ] as const).map((tabItem) => {
              const Icon = tabItem.icon;
              const active = toolTab === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setToolTab(tabItem.id)}
                  className={`flex flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-lavender)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                  title={tabItem.label}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate py-0.5">{tabItem.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 max-h-[540px] space-y-4 overflow-y-auto pe-1 no-scrollbar">
            {/* WRITE TAB */}
            {toolTab === 'write' && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Add to page', 'أضيفي للصفحة')}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        addQuickElement({
                          type: 'heading',
                          x: 10,
                          y: 12,
                          width: 76,
                          rotation: 0,
                          content: t('Chapter title', 'عنوان الصفحة'),
                          fontFamily: mode === 'ar' ? 'marhey' : 'hand',
                          fontSize: 28,
                          color: PAPER_TINT_STYLES[activePage?.paperTint ?? 'cream'].ink,
                          align: mode === 'ar' ? 'right' : 'left',
                        })
                      }
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-start text-xs font-semibold hover:bg-[var(--bg-tint-lavender)]"
                    >
                      <span className={`${mode === 'en' ? 'font-hand text-lg' : 'font-arabic text-sm'} block leading-none`}>
                        {t('Heading', 'عنوان')}
                      </span>
                      <span className="mt-1 block text-[11px] font-normal text-[var(--text-muted)]">{t('Handwritten title', 'عنوان بارز')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addQuickElement({
                          type: 'text',
                          x: 10,
                          y: 28,
                          width: 76,
                          rotation: 0,
                          content: t('Double-click to write your thoughts...', 'انقري مرتين لتكتبي أفكاركِ...'),
                          fontFamily: mode === 'ar' ? 'marhey' : 'sans',
                          fontSize: 14,
                          color: PAPER_TINT_STYLES[activePage?.paperTint ?? 'cream'].ink,
                          align: mode === 'ar' ? 'right' : 'left',
                        })
                      }
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-start text-xs font-semibold hover:bg-[var(--bg-tint-lavender)]"
                    >
                      <span className="block text-sm leading-tight">{t('Paragraph', 'فقرة')}</span>
                      <span className="text-[11px] font-normal text-[var(--text-muted)]">{t('Body journal text', 'نص اليوميات')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addQuickElement({
                          type: 'text',
                          x: 14,
                          y: 44,
                          width: 70,
                          rotation: -1.5,
                          content: t('“A sweet little quote to keep.”', '«عبارة لطيفة أحتفظ بها هنا.»'),
                          fontFamily: mode === 'ar' ? 'aref_ruqaa' : 'hand',
                          fontSize: 22,
                          color: '#6F5888',
                          align: 'center',
                        })
                      }
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-start text-xs font-semibold hover:bg-[var(--bg-tint-lavender)]"
                    >
                      <span className={`${mode === 'en' ? 'font-hand text-lg' : 'font-arabic text-sm'} block leading-none`}>
                        {t('Hand quote', 'اقتباس')}
                      </span>
                      <span className="mt-1 block text-[11px] font-normal text-[var(--text-muted)]">{t('Decorative note', 'ملاحظة مزينة')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addQuickElement({
                          type: 'text',
                          x: 10,
                          y: 52,
                          width: 72,
                          rotation: 0,
                          content: t('• First moment\n• Second moment\n• Third moment', '• اللحظة الأولى\n• اللحظة الثانية\n• اللحظة الثالثة'),
                          fontFamily: mode === 'ar' ? 'marhey' : 'sans',
                          fontSize: 14,
                          color: PAPER_TINT_STYLES[activePage?.paperTint ?? 'cream'].ink,
                          align: mode === 'ar' ? 'right' : 'left',
                          isBulletList: true,
                        })
                      }
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2.5 text-start text-xs font-semibold hover:bg-[var(--bg-tint-lavender)]"
                    >
                      <span className="flex items-center gap-1 text-sm leading-tight">
                        <List className="h-3.5 w-3.5" /> {t('Bullet list', 'قائمة نقطية')}
                      </span>
                      <span className="text-[11px] font-normal text-[var(--text-muted)]">{t('Quick checklist', 'قائمة سريعة')}</span>
                    </button>
                  </div>
                </div>

                {/* Dedicated Arabic & English Font Picker + Typography Presets */}
                <JournalFontPicker
                  selectedElement={isTextSelected && selectedElement ? selectedElement : null}
                  onUpdateElement={(patch, commitHistory) => {
                    if (!activePage || !selectedElement) return;
                    handleUpdateElement(activePage.id, selectedElement.id, patch, commitHistory);
                  }}
                  onApplyPresetToPage={(preset: TypographyPreset) => {
                    if (!activePage) return;
                    mutateActivePage(
                      activePage.id,
                      (pg) => ({
                        ...pg,
                        elements: pg.elements.map((el) => {
                          if (el.type !== 'text' && el.type !== 'heading' && el.type !== 'sticky' && el.type !== 'scrap') {
                            return el;
                          }
                          const isHeading = el.type === 'heading';
                          return {
                            ...el,
                            fontFamily: isHeading ? preset.headingFont : preset.bodyFont,
                            fontSize: isHeading ? preset.headingSize : preset.bodySize,
                            lineHeight: preset.lineHeight,
                            letterSpacing: preset.letterSpacing,
                            color: preset.color,
                            ...(preset.textDir ? {textDir: preset.textDir} : {}),
                          };
                        }),
                      }),
                      {recordHistory: true},
                    );
                    onNotify(t(`Applied ${preset.label} to page`, `تم تطبيق نمط ${preset.labelAr}`), 'success');
                  }}
                />
              </div>
            )}

            {/* PHOTOS TAB */}
            {toolTab === 'photos' && (
              <div className="space-y-4">
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileInput} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--accent-lavender)]/45 bg-[var(--bg-tint-lavender)]/35 px-4 py-6 text-center transition-colors hover:bg-[var(--bg-tint-lavender)]/60"
                >
                  <ImagePlus className="h-6 w-6 text-[var(--accent-lavender)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{t('Upload a photo memory', 'ارفعِي صورة من ذكرياتكِ')}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">{t('Or drag & drop any photo directly onto the page', 'أو اسحبي أي صورة مباشرة فوق الصفحة')}</span>
                </button>

                {selectedElement?.type === 'photo' && activePage ? (
                  <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">{t('Photo frame', 'إطار الصورة')}</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PHOTO_FRAMES.map((fr) => (
                        <button
                          key={fr.id}
                          type="button"
                          onClick={() => handleUpdateElement(activePage.id, selectedElement.id, {frameStyle: fr.id}, true)}
                          className={`rounded-xl border py-1.5 text-[11px] font-medium ${
                            selectedElement.frameStyle === fr.id
                              ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {translateLookup(PHOTO_FRAME_LABELS, fr.id, mode, fr.label)}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2 pt-1">
                      <label className="block text-xs text-[var(--text-secondary)]">
                        {t('Handwritten caption', 'تعليق أسفل الصورة')}
                        <input
                          type="text"
                          dir="auto"
                          value={selectedElement.caption ?? ''}
                          onChange={(e) => handleUpdateElement(activePage.id, selectedElement.id, {caption: e.target.value})}
                          placeholder={t('Sweet afternoon light...', 'ضوء دافئ من ظهيرة جميلة...')}
                          className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs outline-none focus:border-[var(--accent-lavender)]"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                        {t('Zoom crop', 'تكبير')}
                        <input
                          type="range"
                          min={1}
                          max={2.4}
                          step={0.05}
                          value={selectedElement.cropZoom ?? 1}
                          onChange={(e) => handleUpdateElement(activePage.id, selectedElement.id, {cropZoom: Number(e.target.value)})}
                          className="w-32 accent-[var(--accent-lavender)]"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                        {t('Pan X', 'إزاحة أفقية')}
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={selectedElement.cropX ?? 50}
                          onChange={(e) => handleUpdateElement(activePage.id, selectedElement.id, {cropX: Number(e.target.value)})}
                          className="w-32 accent-[var(--accent-lavender)]"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                        {t('Pan Y', 'إزاحة رأسية')}
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={selectedElement.cropY ?? 50}
                          onChange={(e) => handleUpdateElement(activePage.id, selectedElement.id, {cropY: Number(e.target.value)})}
                          className="w-32 accent-[var(--accent-lavender)]"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    {t(
                      'Select any photo on the page to change its Polaroid/taped frame, crop zoom, or handwritten caption.',
                      'حددي أي صورة في الصفحة لتغيير إطارها أو تكبيرها أو كتابة تعليق لطيف أسفلها.',
                    )}
                  </p>
                )}
              </div>
            )}

            {/* STICKERS TAB */}
            {toolTab === 'stickers' && (
              <div className="space-y-3">
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {STICKER_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setStickerCat(cat)}
                      className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        stickerCat === cat
                          ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                          : 'bg-[var(--bg-surface-soft)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {translateLookup(JOURNAL_STICKER_CATS, cat, mode, cat.split(' ')[0])}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {translateLookup(JOURNAL_STICKER_CATS, stickerCat, mode)} · {t('click or drag onto page', 'انقري أو اسحبي إلى الصفحة')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {STICKER_LIBRARY.filter((s) => s.category === stickerCat).map((st) => {
                    const isLbl = st.category === 'Journal Labels';
                    return (
                      <button
                        key={st.id}
                        type="button"
                        draggable
                        onDragStart={(e) =>
                          startDragItem(e, {
                            type: isLbl ? 'label' : 'sticker',
                            stickerId: st.id,
                            width: st.defaultWidth,
                            height: isLbl ? 6 : undefined,
                          })
                        }
                        onClick={() =>
                          addQuickElement({
                            type: isLbl ? 'label' : 'sticker',
                            stickerId: st.id,
                            x: 34 + Math.round((Math.random() - 0.5) * 20),
                            y: 34 + Math.round((Math.random() - 0.5) * 20),
                            width: st.defaultWidth,
                            height: isLbl ? 6 : undefined,
                            rotation: Math.round((Math.random() - 0.5) * 14),
                          })
                        }
                        className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2 transition-transform hover:scale-[1.04] hover:bg-[var(--bg-tint-lavender)]/40"
                        title={isLbl ? undefined : st.label}
                      >
                        <div className={isLbl ? 'h-8 w-full px-0.5' : 'h-12 w-12'}>
                          <GouacheSticker id={st.id} />
                        </div>
                        {!isLbl && mode !== 'ar' && (
                          <span className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">{st.label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* DECOR TAB */}
            {toolTab === 'decor' && (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Washi tapes', 'أشرطة زخرفية')}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {WASHI_PATTERNS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        draggable
                        onDragStart={(e) =>
                          startDragItem(e, {
                            type: 'washi',
                            patternId: w.id,
                            width: 34,
                            height: 5,
                          })
                        }
                        onClick={() =>
                          addQuickElement({
                            type: 'washi',
                            patternId: w.id,
                            x: 30,
                            y: 12 + Math.round(Math.random() * 14),
                            width: 34,
                            height: 5,
                            rotation: Math.round((Math.random() - 0.5) * 10),
                          })
                        }
                        className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2 text-start hover:bg-[var(--bg-tint-lavender)]/40"
                      >
                        <div
                          className="washi-tape-edge h-5 w-full"
                          style={{background: w.cssBackground, borderTop: `1px solid ${w.borderColor}`, borderBottom: `1px solid ${w.borderColor}`}}
                        />
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          {translateLookup(WASHI_LABELS, w.id, mode, w.label)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Sticky notes', 'ملاحظات لاصقة')}</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {STICKY_COLORS.map((sc) => {
                      const localizedName = translateLookup(STICKY_COLOR_LABELS, sc.name, mode, sc.name);
                      return (
                        <button
                          key={sc.name}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            startDragItem(e, {
                              type: 'sticky',
                              width: 44,
                              height: 24,
                              content: t('Little note...', 'ملاحظة صغيرة...'),
                              fontFamily: mode === 'ar' ? 'marhey' : 'hand',
                              fontSize: 18,
                              color: sc.ink,
                              bgColor: sc.bg,
                            })
                          }
                          onClick={() =>
                            addQuickElement({
                              type: 'sticky',
                              x: 28,
                              y: 36,
                              width: 44,
                              height: 24,
                              rotation: Math.round((Math.random() - 0.5) * 6),
                              content: t('Little note...', 'ملاحظة صغيرة...'),
                              fontFamily: mode === 'ar' ? 'marhey' : 'hand',
                              fontSize: 18,
                              color: sc.ink,
                              bgColor: sc.bg,
                            })
                          }
                          style={{backgroundColor: sc.bg, color: sc.ink}}
                          className="h-10 rounded-lg border border-black/10 text-[10px] font-semibold shadow-xs transition-transform hover:scale-105"
                          title={localizedName}
                        >
                          {mode === 'ar' ? localizedName.slice(0, 1) : sc.name[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Torn paper scraps', 'قصاصات ورق')}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {label: t('Cream scrap', 'قصاصة كريمية'), bg: '#FFFDF7', ink: '#5A4A36'},
                      {label: t('Lavender scrap', 'قصاصة لافندر'), bg: '#EAE3F6', ink: '#4C3F5E'},
                    ].map((sc) => (
                      <button
                        key={sc.bg}
                        type="button"
                        onClick={() =>
                          addQuickElement({
                            type: 'scrap',
                            x: 20,
                            y: 44,
                            width: 60,
                            height: 20,
                            rotation: Math.round((Math.random() - 0.5) * 5),
                            content: t('Double-click to write', 'انقري مرتين للكتابة'),
                            fontFamily: mode === 'ar' ? 'marhey' : 'hand',
                            fontSize: 19,
                            color: sc.ink,
                            bgColor: sc.bg,
                          })
                        }
                        style={{backgroundColor: sc.bg, color: sc.ink}}
                        className="torn-paper-clip h-11 text-xs font-semibold shadow-xs hover:opacity-90"
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>

                {activePage && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Page border', 'إطار الصفحة')}</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BORDER_STYLES.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => mutateActivePage(activePage.id, (pg) => ({...pg, borderStyle: b.id}))}
                          className={`rounded-xl border py-1.5 text-[11px] font-medium ${
                            activePage.borderStyle === b.id
                              ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {translateLookup(BORDER_STYLE_LABELS, b.id, mode, b.label)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TEMPLATES TAB */}
            {toolTab === 'templates' && (
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--text-muted)]">
                  {t('Apply a layout to the active page or create a fresh page from it.', 'طبّقي قالبًا على الصفحة الحالية أو أنشئي صفحة جديدة منه.')}
                </p>
                <div className="space-y-2">
                  {JOURNAL_TEMPLATES.map((tpl) => {
                    const tBg = PAPER_TINT_STYLES[tpl.paperTint];
                    return (
                      <div
                        key={tpl.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-9 w-7 shrink-0 rounded-md border border-black/10 shadow-xs"
                            style={{backgroundColor: tBg.bg}}
                          />
                          <div className="min-w-0">
                            <p className="truncate py-0.5 text-xs font-semibold text-[var(--text-primary)]">{tplName(tpl.id, tpl.name)}</p>
                            <p className="truncate py-0.5 text-[11px] text-[var(--text-muted)]">{tplDesc(tpl.id, tpl.description)}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (!activePage) return;
                              if (activePage.elements.length > 0) setConfirmTemplate(tpl);
                              else applyTemplateToCurrent(tpl);
                            }}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
                          >
                            {t('Apply', 'تطبيق')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleNewPage(tpl)}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--accent-lavender)] text-white"
                            title={`${t('New page from', 'صفحة جديدة من')} ${tplName(tpl.id, tpl.name)}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PAPER & PAGE TAB */}
            {toolTab === 'page' && activePage && (
              <div className="space-y-4">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  {t('Page title', 'عنوان الصفحة')}
                  <input
                    type="text"
                    dir="auto"
                    value={activePage.title}
                    onChange={(e) => mutateActivePage(activePage.id, (pg) => ({...pg, title: e.target.value}))}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-xs font-normal text-[var(--text-primary)] outline-none focus:border-[var(--accent-lavender)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('Date', 'التاريخ')}
                    <input
                      type="date"
                      value={activePage.date}
                      onChange={(e) => mutateActivePage(activePage.id, (pg) => ({...pg, date: e.target.value}))}
                      className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-normal text-[var(--text-primary)] outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('Mood', 'المزاج')}
                    <select
                      value={activePage.mood}
                      onChange={(e) => mutateActivePage(activePage.id, (pg) => ({...pg, mood: e.target.value}))}
                      className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-normal text-[var(--text-primary)] outline-none"
                    >
                      {MOOD_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {translateLookup(JOURNAL_MOODS, m, mode)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Paper pattern', 'نمط الورق')}</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PAPER_STYLES.map((ps) => (
                      <button
                        key={ps.id}
                        type="button"
                        onClick={() => mutateActivePage(activePage.id, (pg) => ({...pg, paperStyle: ps.id}))}
                        className={`rounded-xl border py-1.5 text-[11px] font-medium ${
                          activePage.paperStyle === ps.id
                            ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {translateLookup(PAPER_STYLE_LABELS, ps.id, mode, ps.label)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{t('Paper tint', 'لون الورق')}</p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(PAPER_TINT_STYLES) as PaperTint[]).map((key) => {
                      const st = PAPER_TINT_STYLES[key];
                      const lbl = translateLookup(JOURNAL_PAPER_TINTS, key, mode, st.label);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => mutateActivePage(activePage.id, (pg) => ({...pg, paperTint: key}))}
                          style={{backgroundColor: st.bg}}
                          className={`h-8 w-8 rounded-xl border transition-transform hover:scale-105 ${
                            activePage.paperTint === key
                              ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/40'
                              : 'border-black/15'
                          }`}
                          title={lbl}
                          aria-label={lbl}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <button
                    type="button"
                    onClick={() => void handleDuplicateCurrentPage(activePage.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
                  >
                    <Copy className="h-3.5 w-3.5" /> {t('Duplicate', 'نسخ')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCurrentPage(activePage.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DFABB9]/60 bg-[#FAE7EC]/60 py-2 text-xs font-semibold text-[#9A425A] hover:bg-[#FAE7EC]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> {t('Delete', 'حذف')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Confirm overwrite template modal */}
      <Modal
        open={Boolean(confirmTemplate)}
        onClose={() => setConfirmTemplate(null)}
        title={
          confirmTemplate
            ? mode === 'ar'
              ? `استخدام قالب ${tplName(confirmTemplate.id, confirmTemplate.name)}؟`
              : `Use ${confirmTemplate.name} template?`
            : ''
        }
        subtitle={t('You can replace this page or add it as a fresh new page.', 'يمكنكِ استبدال هذه الصفحة أو إضافتها كصفحة جديدة.')}
        maxWidthClass="max-w-sm"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => confirmTemplate && applyTemplateToCurrent(confirmTemplate)}
            className="flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
          >
            {t('Replace page', 'استبدال الصفحة')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirmTemplate) void handleNewPage(confirmTemplate);
              setConfirmTemplate(null);
            }}
            className="flex-1 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            {t('Add as new page', 'إضافة كصفحة جديدة')}
          </button>
        </div>
      </Modal>

      {/* Visual Table of Contents Modal */}
      <TOCModal
        open={tocOpen}
        onClose={() => setTocOpen(false)}
        pages={localPages}
        notebookTitle={notebook.title}
        onJump={jumpToPage}
        onAddPage={() => void handleNewPage()}
        onDuplicate={(id) => void handleDuplicateCurrentPage(id)}
        onDelete={(id) => void handleDeleteCurrentPage(id)}
        onMove={(idx, dir) => void handleReorderSingle(idx, dir)}
      />

      {onUpdateNotebook && (
        <CoverStudioModal
          open={coverStudioOpen}
          notebook={notebook}
          initialSide={coverStudioSide}
          onClose={() => setCoverStudioOpen(false)}
          onSaveCover={(patch) => onUpdateNotebook(notebook.id, patch)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}

function TOCModal({
  open,
  onClose,
  pages,
  notebookTitle,
  onJump,
  onAddPage,
  onDuplicate,
  onDelete,
  onMove,
}: {
  open: boolean;
  onClose: () => void;
  pages: JournalPage[];
  notebookTitle: string;
  onJump: (index: number) => void;
  onAddPage: () => void;
  onDuplicate: (id: number) => void;
  onDelete: (id: number) => void;
  onMove: (idx: number, dir: -1 | 1) => void;
}) {
  const {mode, isRtl, t, formatNumber, formatDate} = useLanguage();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${notebookTitle} — ${t('Table of contents', 'فهرس الصفحات')}`}
      subtitle={
        mode === 'ar'
          ? `${formatNumber(pages.length)} ${pages.length === 1 ? 'صفحة' : 'صفحات'} · اضغطي على أي صفحة للانتقال إليها`
          : `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} · click any preview to jump right in`
      }
      maxWidthClass="max-w-4xl"
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {pages.map((pg, idx) => (
          <div key={pg.id} className="group flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => onJump(idx)}
              className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <ScrapbookPageCanvas page={pg} pageNumber={idx + 1} side="single" readOnly compact />
              <span className="absolute end-1.5 bottom-1.5 rounded-md bg-white/88 px-1.5 py-0.5 text-[10px] font-bold text-[#51445F] tabular-nums">
                {formatNumber(idx + 1)}
              </span>
            </button>
            <div className="flex items-start justify-between gap-1 px-0.5">
              <div className="min-w-0">
                <p dir="auto" className="truncate py-0.5 text-xs font-semibold text-[var(--text-primary)]">{pg.title}</p>
                <p className="text-[10px] text-[var(--text-muted)]">{mode === 'ar' ? formatDate(pg.date) : pg.date}</p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMove(idx, -1)}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-tint-lavender)] disabled:opacity-25"
                  title={t('Move earlier', 'تحريك للأمام')}
                >
                  {isRtl ? <ArrowRight className="h-3 w-3" /> : <ArrowLeft className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  disabled={idx === pages.length - 1}
                  onClick={() => onMove(idx, 1)}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-tint-lavender)] disabled:opacity-25"
                  title={t('Move later', 'تحريك للخلف')}
                >
                  {isRtl ? <ArrowLeft className="h-3 w-3" /> : <ArrowRight className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(pg.id)}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-tint-lavender)]"
                  title={t('Duplicate', 'نسخ')}
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(pg.id)}
                  className="rounded p-0.5 text-[#C45F7A] hover:bg-[#FAE7EC]"
                  title={t('Delete', 'حذف')}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() => {
            onClose();
            onAddPage();
          }}
          className="flex aspect-[3/4] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] text-[var(--text-muted)] transition-colors hover:border-[var(--accent-lavender)] hover:text-[var(--text-primary)]"
        >
          <Plus className="h-6 w-6" />
          <span className="mt-1 text-xs font-semibold">{t('New page', 'صفحة جديدة')}</span>
        </button>
      </div>
    </Modal>
  );
}
