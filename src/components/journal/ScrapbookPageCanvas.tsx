import {ArrowDown, ArrowUp, RotateCw, Trash2} from 'lucide-react';
import {useEffect, useRef, useState, type DragEvent as ReactDragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {sanitizeImageUrl} from '../../lib/richText.ts';
import {isArabicText} from '../../lib/journalFonts.ts';
import {JOURNAL_MOODS, translateLookup} from '../../lib/translations.ts';
import type {JournalPage, PaperStyle, ScrapbookElement} from '../../types/planner.ts';
import {GouacheSticker, WASHI_PATTERNS} from './GouacheStickers.tsx';
import {PAPER_TINT_STYLES} from './JournalTemplates.ts';
import {RichTextEditableBlock} from './RichTextEditableBlock.tsx';

interface ScrapbookPageCanvasProps {
  page: JournalPage;
  pageNumber: number;
  side: 'left' | 'right' | 'single';
  isActivePage?: boolean;
  selectedElementId?: string | null;
  readOnly?: boolean;
  compact?: boolean;
  onActivatePage?: () => void;
  onSelectElement?: (id: string | null) => void;
  onUpdateElement?: (id: string, patch: Partial<ScrapbookElement>, commitHistory?: boolean) => void;
  onDeleteElement?: (id: string) => void;
  onMoveLayer?: (id: string, dir: 'up' | 'down') => void;
  onAddElementAt?: (el: ScrapbookElement) => void;
  onDropImageFile?: (file: File, xPct: number, yPct: number) => void;
  onClickEmptyPaper?: (xPct: number, yPct: number) => void;
  onCommitSnapshot?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

function getPaperPatternStyle(paperStyle: PaperStyle, lineColor: string) {
  if (paperStyle === 'lined') {
    return {
      backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, ${lineColor} 27px, ${lineColor} 28px)`,
      backgroundPosition: '0 36px',
    };
  }
  if (paperStyle === 'dotted') {
    return {
      backgroundImage: `radial-gradient(${lineColor} 1.25px, transparent 1.25px)`,
      backgroundSize: '20px 20px',
    };
  }
  if (paperStyle === 'grid') {
    return {
      backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
      backgroundSize: '22px 22px',
    };
  }
  return {};
}

function BotanicalCorners({color}: {color: string}) {
  return (
    <div className="pointer-events-none absolute inset-2.5 z-[1]" aria-hidden="true">
      <svg className="absolute top-0 left-0 h-14 w-14 opacity-70" viewBox="0 0 60 60" fill="none">
        <path d="M4 50 Q4 10 50 6" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="14" cy="18" rx="6" ry="3" transform="rotate(-40 14 18)" fill={color} opacity="0.45" />
        <ellipse cx="26" cy="10" rx="5.5" ry="2.6" transform="rotate(-15 26 10)" fill={color} opacity="0.4" />
        <ellipse cx="8" cy="32" rx="5" ry="2.5" transform="rotate(-68 8 32)" fill={color} opacity="0.38" />
        <circle cx="11" cy="12" r="2.6" fill="#F1C5D0" opacity="0.9" />
      </svg>
      <svg className="absolute top-0 right-0 h-14 w-14 -scale-x-100 opacity-70" viewBox="0 0 60 60" fill="none">
        <path d="M4 50 Q4 10 50 6" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="14" cy="18" rx="6" ry="3" transform="rotate(-40 14 18)" fill={color} opacity="0.45" />
        <ellipse cx="26" cy="10" rx="5.5" ry="2.6" transform="rotate(-15 26 10)" fill={color} opacity="0.4" />
        <circle cx="11" cy="12" r="2.6" fill="#A995D1" opacity="0.7" />
      </svg>
      <svg className="absolute bottom-0 left-0 h-12 w-12 -scale-y-100 opacity-55" viewBox="0 0 60 60" fill="none">
        <path d="M4 46 Q6 12 46 6" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="14" cy="18" rx="5.5" ry="2.6" transform="rotate(-40 14 18)" fill={color} opacity="0.45" />
      </svg>
      <svg className="absolute right-0 bottom-0 h-12 w-12 scale-[-1] opacity-55" viewBox="0 0 60 60" fill="none">
        <path d="M4 46 Q6 12 46 6" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="14" cy="18" rx="5.5" ry="2.6" transform="rotate(-40 14 18)" fill={color} opacity="0.45" />
      </svg>
    </div>
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

type DragState =
  | {
      mode: 'move';
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      moved: boolean;
    }
  | {
      mode: 'resize';
      id: string;
      startX: number;
      startY: number;
      origW: number;
      origH?: number;
      keepAspect: boolean;
      moved: boolean;
    }
  | {
      mode: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      origRot: number;
      moved: boolean;
    };

export function ScrapbookPageCanvas({
  page,
  pageNumber,
  side,
  isActivePage = false,
  selectedElementId = null,
  readOnly = false,
  compact = false,
  onActivatePage,
  onSelectElement,
  onUpdateElement,
  onDeleteElement,
  onMoveLayer,
  onAddElementAt,
  onDropImageFile,
  onClickEmptyPaper,
  onCommitSnapshot,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: ScrapbookPageCanvasProps) {
  const {mode, t, formatNumber, formatDate} = useLanguage();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const tint = PAPER_TINT_STYLES[page.paperTint] ?? PAPER_TINT_STYLES.cream;
  const patternStyle = getPaperPatternStyle(page.paperStyle, tint.lineColor);
  const isDarkPaper = page.paperTint === 'night';

  useEffect(() => {
    if (!selectedElementId) {
      setEditingId(null);
    }
  }, [selectedElementId]);

  useEffect(() => {
    if (!dragState) return;
    const elRect = canvasRef.current?.getBoundingClientRect();
    if (!elRect) return;

    const handleMove = (e: PointerEvent) => {
      if (dragState.mode === 'move') {
        const dxPct = ((e.clientX - dragState.startX) / elRect.width) * 100;
        const dyPct = ((e.clientY - dragState.startY) / elRect.height) * 100;
        if (Math.abs(dxPct) > 0.25 || Math.abs(dyPct) > 0.25) {
          dragState.moved = true;
        }
        const nextX = Math.max(-6, Math.min(92, dragState.origX + dxPct));
        const nextY = Math.max(-4, Math.min(93, dragState.origY + dyPct));
        onUpdateElement?.(dragState.id, {x: Number(nextX.toFixed(2)), y: Number(nextY.toFixed(2))}, false);
      } else if (dragState.mode === 'resize') {
        const dxPct = ((e.clientX - dragState.startX) / elRect.width) * 100;
        const dyPct = ((e.clientY - dragState.startY) / elRect.height) * 100;
        dragState.moved = true;
        const nextW = Math.max(8, Math.min(96, dragState.origW + dxPct));
        if (dragState.origH !== undefined && !dragState.keepAspect) {
          const nextH = Math.max(3, Math.min(90, dragState.origH + dyPct));
          onUpdateElement?.(
            dragState.id,
            {width: Number(nextW.toFixed(2)), height: Number(nextH.toFixed(2))},
            false,
          );
        } else {
          onUpdateElement?.(dragState.id, {width: Number(nextW.toFixed(2))}, false);
        }
      } else if (dragState.mode === 'rotate') {
        const angle =
          Math.atan2(e.clientY - dragState.centerY, e.clientX - dragState.centerX) * (180 / Math.PI);
        dragState.moved = true;
        const nextRot = Math.round(dragState.origRot + (angle - dragState.startAngle));
        onUpdateElement?.(dragState.id, {rotation: nextRot}, false);
      }
    };

    const handleUp = () => {
      if (dragState.moved) {
        onCommitSnapshot?.();
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragState, onUpdateElement, onCommitSnapshot]);

  const startMove = (e: ReactPointerEvent, item: ScrapbookElement) => {
    if (readOnly || editingId === item.id) return;
    e.stopPropagation();
    onActivatePage?.();
    onSelectElement?.(item.id);
    setDragState({
      mode: 'move',
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      moved: false,
    });
  };

  const startResize = (e: ReactPointerEvent, item: ScrapbookElement) => {
    if (readOnly) return;
    e.stopPropagation();
    e.preventDefault();
    const keepAspect = item.type === 'sticker';
    setDragState({
      mode: 'resize',
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origW: item.width,
      origH: item.height,
      keepAspect,
      moved: false,
    });
  };

  const startRotate = (e: ReactPointerEvent, item: ScrapbookElement) => {
    if (readOnly) return;
    e.stopPropagation();
    e.preventDefault();
    const target = (e.currentTarget as HTMLElement).parentElement;
    const rect = target?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    setDragState({
      mode: 'rotate',
      id: item.id,
      centerX: cx,
      centerY: cy,
      startAngle,
      origRot: item.rotation,
      moved: false,
    });
  };

  const handlePaperDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.paperLayer) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = Math.max(4, Math.min(72, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(4, Math.min(84, ((e.clientY - rect.top) / rect.height) * 100));
    onActivatePage?.();
    onClickEmptyPaper?.(Number(xPct.toFixed(1)), Number(yPct.toFixed(1)));
  };

  const handlePaperClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.paperLayer) {
      onActivatePage?.();
      onSelectElement?.(null);
      setEditingId(null);
    }
  };

  const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (readOnly) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    if (readOnly) return;
    e.preventDefault();
    setIsDragOver(false);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = Math.max(2, Math.min(80, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(2, Math.min(82, ((e.clientY - rect.top) / rect.height) * 100));
    onActivatePage?.();

    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0 && onDropImageFile) {
      onDropImageFile(files[0], xPct, yPct);
      return;
    }

    const payload = e.dataTransfer.getData('application/x-youmi-item');
    if (payload && onAddElementAt) {
      try {
        const parsed = JSON.parse(payload) as Partial<ScrapbookElement>;
        const maxZ = page.elements.reduce((m, el) => Math.max(m, el.zIndex), 1);
        onAddElementAt({
          id: makeId(parsed.type ?? 'el'),
          type: parsed.type ?? 'sticker',
          x: Number(Math.max(2, xPct - (parsed.width ?? 16) / 2).toFixed(1)),
          y: Number(Math.max(2, yPct - ((parsed.height ?? 10) / 2)).toFixed(1)),
          width: parsed.width ?? 16,
          height: parsed.height,
          rotation: parsed.rotation ?? Math.round((Math.random() - 0.5) * 12),
          zIndex: maxZ + 1,
          ...parsed,
        });
      } catch {
        // Ignore malformed drop payload
      }
    }
  };

  const sortedElements = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);

  const sideShadowClass =
    side === 'left'
      ? 'book-page-left rounded-s-[14px] rounded-e-[4px]'
      : side === 'right'
        ? 'book-page-right rounded-e-[14px] rounded-s-[4px]'
        : 'rounded-[16px] shadow-[0_14px_34px_-16px_rgba(68,52,84,0.28)]';

  const borderFrameStyle = () => {
    if (page.borderStyle === 'dashed') {
      return {
        border: `1.5px dashed ${isDarkPaper ? 'rgba(234,227,246,0.34)' : 'rgba(142,118,192,0.42)'}`,
      };
    }
    if (page.borderStyle === 'stitch') {
      return {
        border: `2px dashed ${isDarkPaper ? 'rgba(241,197,208,0.42)' : 'rgba(219,153,172,0.58)'}`,
        boxShadow: `inset 0 0 0 4px ${tint.bg}`,
      };
    }
    if (page.borderStyle === 'double') {
      return {
        border: `4px double ${isDarkPaper ? 'rgba(214,200,232,0.36)' : 'rgba(130,112,158,0.34)'}`,
      };
    }
    return {};
  };

  const noop = () => {};

  return (
    <div
      ref={canvasRef}
      onClick={handlePaperClick}
      onDoubleClick={handlePaperDoubleClick}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      style={{
        backgroundColor: tint.bg,
        color: tint.ink,
        ...patternStyle,
      }}
      className={`paper-grain relative aspect-[3/4] w-full select-none overflow-hidden transition-shadow ${sideShadowClass} ${
        !readOnly && isActivePage ? 'ring-2 ring-[var(--accent-lavender)]/40' : ''
      } ${isDragOver ? 'ring-2 ring-[var(--accent-lavender)]' : ''}`}
      data-paper-layer="true"
    >
      {/* Decorative border overlay */}
      {page.borderStyle === 'botanical' && (
        <BotanicalCorners color={isDarkPaper ? '#B8CEB2' : '#8BAE83'} />
      )}
      {(page.borderStyle === 'dashed' || page.borderStyle === 'stitch' || page.borderStyle === 'double') && (
        <div
          className="pointer-events-none absolute inset-3 z-[1] rounded-[10px]"
          style={borderFrameStyle()}
          data-paper-layer="true"
        />
      )}

      {/* Subtle page header strip (date & mood indicator) */}
      {!compact && (
        <div
          className="pointer-events-none absolute top-2.5 inset-x-4 z-[2] flex items-center justify-between text-[10px] opacity-55"
          data-paper-layer="true"
        >
          <span className="truncate font-medium">{mode === 'ar' ? formatDate(page.date) : page.date}</span>
          <span className={`${mode === 'en' ? 'font-hand text-sm' : 'font-arabic text-xs'}`}>
            {translateLookup(JOURNAL_MOODS, page.mood, mode)}
          </span>
        </div>
      )}

      {/* Empty hint for fresh blank pages */}
      {!readOnly && !compact && page.elements.length === 0 && (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center opacity-45"
          data-paper-layer="true"
        >
          <p className={`${mode === 'en' ? 'font-hand text-2xl' : 'font-arabic text-xl'}`}>
            {t('Double-click anywhere to write', 'انقري مرتين في أي مكان للكتابة')}
          </p>
          <p className="mt-1 text-xs">
            {t('Or drag stickers, washi tape, and photos onto this page.', 'أو اسحبي الملصقات والأشرطة والصور إلى هذه الصفحة.')}
          </p>
        </div>
      )}

      {/* Render Elements */}
      {sortedElements.map((item) => {
        const isSelected = !readOnly && selectedElementId === item.id;
        const isEditing = !readOnly && editingId === item.id;
        const washi = item.patternId ? WASHI_PATTERNS.find((w) => w.id === item.patternId) ?? WASHI_PATTERNS[0] : null;

        const baseStyle: React.CSSProperties = {
          left: `${item.x}%`,
          top: `${item.y}%`,
          width: `${item.width}%`,
          ...(item.height ? {height: `${item.height}%`} : {}),
          transform: `rotate(${item.rotation}deg)`,
          zIndex: item.zIndex + 5,
          opacity: item.opacity ?? 1,
        };

        return (
          <div
            key={item.id}
            style={baseStyle}
            onPointerDown={(e) => startMove(e, item)}
            onClick={(e) => {
              if (readOnly) return;
              e.stopPropagation();
              onActivatePage?.();
              onSelectElement?.(item.id);
            }}
            onDoubleClick={(e) => {
              if (readOnly) return;
              e.stopPropagation();
              if (item.type === 'text' || item.type === 'heading' || item.type === 'sticky' || item.type === 'scrap') {
                setEditingId(item.id);
              }
            }}
            className={`group absolute ${
              readOnly ? 'pointer-events-none' : isEditing ? 'cursor-text' : 'cursor-grab active:cursor-grabbing'
            } ${
              isSelected
                ? 'rounded-lg ring-2 ring-[var(--accent-lavender)]/80 ring-offset-1 ring-offset-transparent'
                : ''
            }`}
          >
            {/* Floating quick actions when selected */}
            {isSelected && !compact && (
              <div
                className="absolute -top-9 left-1/2 z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 shadow-md"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onMoveLayer?.(item.id, 'up')}
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)] hover:text-[var(--text-primary)]"
                  title={t('Bring forward', 'تقديم للأمام')}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveLayer?.(item.id, 'down')}
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)] hover:text-[var(--text-primary)]"
                  title={t('Send backward', 'إرسال للخلف')}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteElement?.(item.id)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-[#C45F7A] hover:bg-[#FAE7EC]"
                  title={t('Remove item', 'حذف العنصر')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Text & Heading */}
            {(item.type === 'text' || item.type === 'heading') && (
              <RichTextEditableBlock
                item={item}
                isEditing={isEditing}
                readOnly={readOnly}
                compact={compact}
                fallbackFont={item.type === 'heading' ? 'caveat' : 'quicksand'}
                fallbackSize={item.type === 'heading' ? 28 : 14}
                fallbackColor={tint.ink}
                fallbackAlign={isArabicText(item.content) ? 'right' : 'left'}
                fallbackWeight={item.type === 'heading' ? 600 : 400}
                placeholder={t('Double-click to write', 'انقري مرتين للكتابة')}
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={onUndo ?? noop}
                onRedo={onRedo ?? noop}
                onChange={(patch, commit) => onUpdateElement?.(item.id, patch, commit ?? false)}
                onCommitSnapshot={() => onCommitSnapshot?.()}
                onExitEdit={() => setEditingId(null)}
              />
            )}

            {/* Sticky Note */}
            {item.type === 'sticky' && (
              <div
                style={{backgroundColor: item.bgColor ?? '#FDF3D7', color: item.color ?? '#5A4A36'}}
                className="relative flex h-full w-full flex-col rounded-[6px] p-2.5 shadow-[0_6px_14px_-8px_rgba(81,68,95,0.35)]"
              >
                <div className="pointer-events-none mx-auto -mt-4 mb-1 h-2.5 w-12 rounded-[2px] bg-[#EAE3F6]/75 shadow-xs" />
                <RichTextEditableBlock
                  item={item}
                  isEditing={isEditing}
                  readOnly={readOnly}
                  compact={compact}
                  fallbackFont="caveat"
                  fallbackSize={16}
                  fallbackColor="#5A4A36"
                  fallbackAlign={isArabicText(item.content) ? 'right' : 'left'}
                  fallbackWeight={400}
                  placeholder={t('Sticky note', 'ملاحظة لاصقة')}
                  className={isEditing ? 'h-full bg-transparent ring-0' : 'h-full overflow-hidden'}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={onUndo ?? noop}
                  onRedo={onRedo ?? noop}
                  onChange={(patch, commit) => onUpdateElement?.(item.id, patch, commit ?? false)}
                  onCommitSnapshot={() => onCommitSnapshot?.()}
                  onExitEdit={() => setEditingId(null)}
                />
              </div>
            )}

            {/* Torn Paper Scrap */}
            {item.type === 'scrap' && (
              <div
                style={{backgroundColor: item.bgColor ?? '#FFFDF7', color: item.color ?? '#51445F'}}
                className="torn-paper-clip flex h-full w-full items-center justify-center p-3 shadow-[0_6px_12px_-6px_rgba(81,68,95,0.28)]"
              >
                <RichTextEditableBlock
                  item={item}
                  isEditing={isEditing}
                  readOnly={readOnly}
                  compact={compact}
                  fallbackFont="caveat"
                  fallbackSize={18}
                  fallbackColor="#51445F"
                  fallbackAlign="center"
                  fallbackWeight={400}
                  placeholder={t('Double-click to write', 'انقري مرتين للكتابة')}
                  className={isEditing ? 'h-full w-full bg-transparent ring-0' : 'w-full'}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={onUndo ?? noop}
                  onRedo={onRedo ?? noop}
                  onChange={(patch, commit) => onUpdateElement?.(item.id, patch, commit ?? false)}
                  onCommitSnapshot={() => onCommitSnapshot?.()}
                  onExitEdit={() => setEditingId(null)}
                />
              </div>
            )}

            {/* Washi Tape */}
            {item.type === 'washi' && washi && (
              <div
                className="washi-tape-edge h-full w-full opacity-90 shadow-[0_2px_6px_-2px_rgba(81,68,95,0.22)]"
                style={{
                  background: washi.cssBackground,
                  borderTop: `1px solid ${washi.borderColor}`,
                  borderBottom: `1px solid ${washi.borderColor}`,
                }}
              />
            )}

            {/* Sticker & Label */}
            {(item.type === 'sticker' || item.type === 'label') && item.stickerId && (
              <div className="h-full w-full">
                <GouacheSticker id={item.stickerId} />
              </div>
            )}

            {/* Photo Memory */}
            {item.type === 'photo' && (
              <div
                className={`relative flex h-full w-full flex-col ${
                  item.frameStyle === 'polaroid'
                    ? 'rounded-[4px] bg-white p-[5%] pb-[13%] shadow-[0_10px_22px_-10px_rgba(68,52,84,0.34)]'
                    : item.frameStyle === 'white'
                      ? 'rounded-[4px] bg-white p-[3.5%] shadow-[0_8px_18px_-10px_rgba(68,52,84,0.3)]'
                      : item.frameStyle === 'rounded'
                        ? 'overflow-hidden rounded-[22px] border-4 border-white shadow-[0_8px_18px_-10px_rgba(68,52,84,0.3)]'
                        : item.frameStyle === 'scallop'
                          ? 'rounded-[18px] border-[3px] border-dashed border-[#DFABB9] bg-[#FFFDF8] p-[3.5%] shadow-[0_8px_18px_-10px_rgba(68,52,84,0.25)]'
                          : item.frameStyle === 'tape'
                            ? 'bg-white p-[3%] shadow-[0_8px_18px_-10px_rgba(68,52,84,0.3)]'
                            : 'overflow-hidden rounded-[6px] shadow-[0_6px_14px_-8px_rgba(68,52,84,0.28)]'
                }`}
              >
                {item.frameStyle === 'tape' && (
                  <>
                    <div
                      className="washi-tape-edge pointer-events-none absolute -top-2.5 -left-3 z-10 h-4 w-14 -rotate-35 opacity-85"
                      style={{background: WASHI_PATTERNS[0].cssBackground}}
                    />
                    <div
                      className="washi-tape-edge pointer-events-none absolute -top-2.5 -right-3 z-10 h-4 w-14 rotate-35 opacity-85"
                      style={{background: WASHI_PATTERNS[1].cssBackground}}
                    />
                  </>
                )}
                <div className="relative h-full w-full flex-1 overflow-hidden rounded-[2px] bg-[#F1ECE6]">
                  {sanitizeImageUrl(item.src) ? (
                    <img
                      src={sanitizeImageUrl(item.src)}
                      alt={item.caption || 'Journal memory photo'}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="h-full w-full object-cover"
                      style={{
                        objectPosition: `${item.cropX ?? 50}% ${item.cropY ?? 50}%`,
                        transform: `scale(${item.cropZoom ?? 1})`,
                        transformOrigin: `${item.cropX ?? 50}% ${item.cropY ?? 50}%`,
                      }}
                    />
                  ) : null}
                </div>
                {item.frameStyle === 'polaroid' && !compact && (
                  <p dir="auto" className={`${mode === 'en' ? 'font-hand text-[0.95rem]' : 'font-arabic text-xs'} mt-1.5 truncate text-center leading-none text-[#5B4F68]`}>
                    {item.caption || t('Add a caption', 'أضيفي تعليقًا')}
                  </p>
                )}
              </div>
            )}

            {/* Resize & Rotate Handles (selected element only) */}
            {isSelected && !compact && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => startRotate(e, item)}
                  aria-label={t('Rotate element', 'تدوير العنصر')}
                  className="absolute -bottom-7 left-1/2 flex h-5 w-5 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border border-[var(--accent-lavender)] bg-white text-[var(--accent-lavender)] shadow-sm active:cursor-grabbing"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                <div
                  onPointerDown={(e) => startResize(e, item)}
                  aria-label={t('Resize element', 'تغيير حجم العنصر')}
                  className="absolute -end-1.5 -bottom-1.5 h-3.5 w-3.5 cursor-nwse-resize rtl:cursor-nesw-resize rounded-full border-2 border-white bg-[var(--accent-lavender)] shadow-sm"
                />
              </>
            )}
          </div>
        );
      })}

      {/* Page Number Footer */}
      {!compact && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-2.5 z-[2] text-center text-[11px] font-medium opacity-50 tabular-nums ${
            side === 'left' ? 'pe-3 text-start ps-4' : side === 'right' ? 'ps-3 text-end pe-4' : 'text-center'
          }`}
          data-paper-layer="true"
        >
          {formatNumber(pageNumber)}
        </div>
      )}
    </div>
  );
}
