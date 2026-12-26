import {Copy, RotateCw, Trash2} from 'lucide-react';
import {useRef, useState, type PointerEvent as ReactPointerEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {resolveFontFamilyCss} from '../../lib/journalFonts.ts';
import type {CoverDesign, ScrapbookElement} from '../../types/planner.ts';
import {getCoverPatternCss} from './coverPresets.ts';
import {GouacheSticker, WASHI_PATTERNS} from './GouacheStickers.tsx';

interface JournalCoverSurfaceProps {
  design: CoverDesign;
  side: 'front' | 'back';
  ribbonColor?: string;
  showRibbon?: boolean;
  showSpine?: boolean;
  className?: string;
  interactive?: boolean;
  selectedId?: string | null;
  onSelectElement?: (id: string | null) => void;
  onUpdateElement?: (id: string, patch: Partial<ScrapbookElement>) => void;
  onCommitElement?: () => void;
  onDuplicateElement?: (id: string) => void;
  onDeleteElement?: (id: string) => void;
  zoom?: number;
}

type DragState =
  | {
      kind: 'move';
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      wPct: number;
      hPct: number;
    }
  | {
      kind: 'resize';
      id: string;
      startX: number;
      origW: number;
      origX: number;
    }
  | {
      kind: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      origRot: number;
    };

function isColorDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 135;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function JournalCoverSurface({
  design,
  side,
  ribbonColor = '#F1C5D0',
  showRibbon = true,
  showSpine = true,
  className = '',
  interactive = false,
  selectedId = null,
  onSelectElement,
  onUpdateElement,
  onCommitElement,
  onDuplicateElement,
  onDeleteElement,
  zoom = 1,
}: JournalCoverSurfaceProps) {
  const {isRtl, t} = useLanguage();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [dragging, setDragging] = useState(false);

  const isDarkBg =
    isColorDark(design.backgroundColor || '#FFF8F0') ||
    Boolean(design.gradient?.includes('#4E4062'));
  const patternCss = getCoverPatternCss(design.pattern, isDarkBg);
  const borderCol = design.borderColor || (isDarkBg ? 'rgba(255,255,255,0.34)' : 'rgba(130,115,150,0.28)');
  const spineCol = design.spineColor || 'rgba(120,100,145,0.36)';

  const sortedElements = [...(design.elements ?? [])].sort(
    (a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1),
  );

  // Spine always sits on the binding edge: start for front cover, end for back cover
  const spineOnStart = side === 'front';

  const startMove = (e: ReactPointerEvent, el: ScrapbookElement) => {
    if (!interactive || !surfaceRef.current) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    onSelectElement?.(el.id);
    dragRef.current = {
      kind: 'move',
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      wPct: el.width,
      hPct: el.height ?? 14,
    };
    setDragging(true);
  };

  const startResize = (e: ReactPointerEvent, el: ScrapbookElement) => {
    if (!interactive || !surfaceRef.current) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      kind: 'resize',
      id: el.id,
      startX: e.clientX,
      origW: el.width,
      origX: el.x,
    };
    setDragging(true);
  };

  const startRotate = (e: ReactPointerEvent, el: ScrapbookElement) => {
    if (!interactive || !surfaceRef.current) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const box = surfaceRef.current.getBoundingClientRect();
    const cx = box.left + (box.width * (el.x + el.width / 2)) / 100;
    const cy = box.top + (box.height * (el.y + (el.height ?? 12) / 2)) / 100;
    const startAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    dragRef.current = {
      kind: 'rotate',
      id: el.id,
      centerX: cx,
      centerY: cy,
      startAngle,
      origRot: el.rotation ?? 0,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !surfaceRef.current || !onUpdateElement) return;
    const rect = surfaceRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (drag.kind === 'move') {
      const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
      const maxX = Math.max(0, 100 - drag.wPct);
      const maxY = Math.max(0, 92 - Math.min(35, drag.hPct / 2));
      onUpdateElement(drag.id, {
        x: Math.round(clamp(drag.origX + dxPct, 0, maxX) * 10) / 10,
        y: Math.round(clamp(drag.origY + dyPct, 0, maxY) * 10) / 10,
      });
    } else if (drag.kind === 'resize') {
      const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
      const maxAllowed = Math.min(92, 100 - drag.origX);
      onUpdateElement(drag.id, {
        width: Math.round(clamp(drag.origW + dxPct, 10, maxAllowed) * 10) / 10,
      });
    } else if (drag.kind === 'rotate') {
      const angle = (Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX) * 180) / Math.PI;
      const rawRot = drag.origRot + (angle - drag.startAngle);
      onUpdateElement(drag.id, {
        rotation: Math.round(clamp(rawRot, -180, 180)),
      });
    }
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    onCommitElement?.();
  };

  const renderElementBody = (el: ScrapbookElement) => {
    if (el.type === 'sticker' && el.stickerId) {
      return (
        <div className="pointer-events-none aspect-square w-full select-none drop-shadow-[0_3px_5px_rgba(65,50,82,0.16)]">
          <GouacheSticker id={el.stickerId} className="h-full w-full" />
        </div>
      );
    }

    if (el.type === 'washi') {
      const pat = WASHI_PATTERNS.find((w) => w.id === el.patternId) ?? WASHI_PATTERNS[0];
      return (
        <div
          className="washi-tape-edge pointer-events-none h-full min-h-[16px] w-full rounded-[2px] opacity-92 shadow-xs"
          style={{
            background: pat.cssBackground,
            border: `1px solid ${pat.borderColor}`,
          }}
        />
      );
    }

    if (el.type === 'photo' && el.src) {
      const frame = el.frameStyle ?? 'polaroid';
      const frameClass =
        frame === 'polaroid'
          ? 'bg-[#FFFDF9] p-1.5 pb-5 shadow-[0_8px_18px_-8px_rgba(55,40,70,0.34)]'
          : frame === 'white'
            ? 'bg-white p-1.5 shadow-md'
            : frame === 'rounded'
              ? 'overflow-hidden rounded-2xl bg-white p-1 shadow-md'
              : frame === 'scallop'
                ? 'border-2 border-dashed border-[#D7C6DC] bg-[#FFFDF9] p-1.5 shadow-sm'
                : frame === 'tape'
                  ? 'bg-[#FFFDF9] p-1.5 shadow-md'
                  : 'overflow-hidden rounded-lg shadow-sm';
      const zoomVal = el.cropZoom ?? 1;
      return (
        <div className={`pointer-events-none relative w-full select-none ${frameClass}`}>
          {frame === 'tape' && (
            <div
              className="washi-tape-edge absolute -top-2.5 inset-x-0 mx-auto h-4 w-[48%] opacity-85"
              style={{background: WASHI_PATTERNS[0].cssBackground}}
            />
          )}
          <div
            className={`aspect-[4/3] w-full overflow-hidden ${
              frame === 'rounded' ? 'rounded-xl' : 'rounded-[3px]'
            }`}
          >
            <img
              src={el.src}
              alt={el.caption || ''}
              draggable={false}
              className="h-full w-full object-cover"
              style={{
                objectPosition: `${el.cropX ?? 50}% ${el.cropY ?? 50}%`,
                transform: zoomVal > 1 ? `scale(${zoomVal})` : undefined,
              }}
            />
          </div>
          {frame === 'polaroid' && el.caption && (
            <p
              dir="auto"
              className="font-hand mt-1 truncate px-1 text-center text-[11px] leading-tight text-[#5F526D]"
            >
              {el.caption}
            </p>
          )}
        </div>
      );
    }

    // Text, heading, sticky, label
    const fontCss = resolveFontFamilyCss(el.fontFamily);
    const hasCardBg = Boolean(el.bgColor && el.bgColor !== 'transparent');
    const isSticky = el.type === 'sticky';
    const textDir = el.textDir ?? 'auto';
    const alignVal = el.align ?? 'center';
    const textAlignStyle =
      alignVal === 'center'
        ? 'center'
        : alignVal === 'justify'
          ? 'justify'
          : alignVal === 'right'
            ? 'right'
            : 'left';

    return (
      <div
        dir={textDir}
        className={`pointer-events-none w-full select-none break-words whitespace-pre-wrap ${
          isSticky
            ? 'rounded-xl border border-black/8 px-3 py-3.5 shadow-[0_8px_18px_-10px_rgba(65,50,82,0.32)]'
            : hasCardBg
              ? 'rounded-xl border border-[#DFD4C4]/80 px-3 py-2 shadow-[0_6px_16px_-10px_rgba(65,50,82,0.28)] backdrop-blur-[2px]'
              : 'px-1 py-0.5'
        }`}
        style={{
          fontFamily: fontCss,
          fontSize: `${Math.max(10, el.fontSize ?? (el.type === 'heading' ? 21 : 14))}px`,
          fontWeight: el.bold ? 700 : el.fontWeight ?? (el.type === 'heading' ? 700 : 500),
          fontStyle: el.italic ? 'italic' : 'normal',
          textDecoration: el.underline ? 'underline' : 'none',
          color: el.color || '#51445F',
          textAlign: textAlignStyle,
          lineHeight: el.lineHeight ?? 1.38,
          backgroundColor: hasCardBg ? el.bgColor : isSticky ? '#FFF7DF' : undefined,
        }}
      >
        {el.content || ''}
      </div>
    );
  };

  return (
    <div
      ref={surfaceRef}
      dir={isRtl ? 'rtl' : 'ltr'}
      onPointerDown={() => {
        if (interactive) onSelectElement?.(null);
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative aspect-[3/4] w-full overflow-hidden select-none ${
        spineOnStart ? 'rounded-s-[10px] rounded-e-[20px]' : 'rounded-s-[20px] rounded-e-[10px]'
      } ${interactive ? 'touch-none' : ''} ${dragging ? 'cursor-grabbing' : ''} ${className}`}
      style={{
        backgroundColor: design.backgroundColor || '#FFF8F0',
        backgroundImage: design.gradient || undefined,
        transform: zoom !== 1 ? `scale(${zoom})` : undefined,
        transformOrigin: 'center center',
      }}
    >
      {/* Background Photo / Illustration */}
      {design.textureImage && (
        <img
          src={design.textureImage}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{
            objectFit: design.photoFit ?? 'cover',
            objectPosition: `${design.photoCropX ?? 50}% ${design.photoCropY ?? 50}%`,
            opacity: design.photoOpacity ?? 0.94,
            transform:
              (design.photoZoom ?? 1) > 1 ? `scale(${design.photoZoom})` : undefined,
          }}
        />
      )}

      {/* Pattern / Texture Overlay */}
      {patternCss && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{background: patternCss}}
        />
      )}

      {/* Hardcover Spine Crease Shading */}
      {showSpine && (
        <>
          <div
            className={`pointer-events-none absolute inset-y-0 w-7 ${
              spineOnStart ? 'start-0' : 'end-0'
            }`}
            style={{
              background: `linear-gradient(to ${
                spineOnStart
                  ? isRtl
                    ? 'left'
                    : 'right'
                  : isRtl
                    ? 'right'
                    : 'left'
              }, ${spineCol}, rgba(65,50,82,0.22) 66%, transparent)`,
            }}
          />
          <div
            className={`pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/30 ${
              spineOnStart ? 'start-[22px]' : 'end-[22px]'
            }`}
          />
        </>
      )}

      {/* Decorative Cover Border */}
      {design.borderStyle === 'thin' && (
        <div
          className="pointer-events-none absolute inset-4 rounded-xl border"
          style={{borderColor: borderCol}}
        />
      )}
      {design.borderStyle === 'double' && (
        <>
          <div
            className="pointer-events-none absolute inset-3.5 rounded-xl border"
            style={{borderColor: borderCol}}
          />
          <div
            className="pointer-events-none absolute inset-[20px] rounded-lg border"
            style={{borderColor: borderCol}}
          />
        </>
      )}
      {design.borderStyle === 'stitch' && (
        <div
          className="pointer-events-none absolute inset-4 rounded-xl border-2 border-dashed"
          style={{borderColor: borderCol}}
        />
      )}
      {design.borderStyle === 'scallop' && (
        <div
          className="pointer-events-none absolute inset-4 rounded-2xl border-2 border-dotted"
          style={{borderColor: borderCol}}
        />
      )}
      {design.borderStyle === 'botanical' && (
        <div className="pointer-events-none absolute inset-3.5">
          <div
            className="h-full w-full rounded-xl border"
            style={{borderColor: borderCol}}
          />
          <span
            className="absolute -top-1.5 start-3 h-3 w-3 rounded-full border-2 bg-[#FFFDF8]"
            style={{borderColor: borderCol}}
          />
          <span
            className="absolute -top-1.5 end-3 h-3 w-3 rounded-full border-2 bg-[#FFFDF8]"
            style={{borderColor: borderCol}}
          />
          <span
            className="absolute -bottom-1.5 start-3 h-3 w-3 rounded-full border-2 bg-[#FFFDF8]"
            style={{borderColor: borderCol}}
          />
          <span
            className="absolute -bottom-1.5 end-3 h-3 w-3 rounded-full border-2 bg-[#FFFDF8]"
            style={{borderColor: borderCol}}
          />
        </div>
      )}

      {/* Subtle Gloss Highlight */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, transparent 32%, transparent 74%, rgba(50,36,64,0.08) 100%)',
        }}
      />

      {/* Bookmark Ribbon Peeking Out Bottom */}
      {showRibbon && (
        <div
          className={`pointer-events-none absolute bottom-0 h-8 w-4.5 shadow-sm ${
            spineOnStart ? 'start-11' : 'end-11'
          }`}
          style={{
            backgroundColor: ribbonColor,
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)',
          }}
        />
      )}

      {/* Editable Cover Elements Layer */}
      {sortedElements.map((el) => {
        const isSelected = interactive && selectedId === el.id;
        return (
          <div
            key={el.id}
            onPointerDown={(e) => startMove(e, el)}
            style={{
              position: 'absolute',
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.width}%`,
              height: el.type === 'washi' ? `${el.height ?? 6}%` : undefined,
              zIndex: el.zIndex ?? 1,
              transform: `rotate(${el.rotation ?? 0}deg)`,
              transformOrigin: 'center center',
            }}
            className={`${interactive ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'} ${
              isSelected
                ? 'rounded-lg ring-2 ring-[var(--accent-lavender)] ring-offset-1 ring-offset-transparent'
                : ''
            }`}
          >
            {renderElementBody(el)}

            {isSelected && (
              <>
                {/* Mini Quick Action Bar */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute -top-9 inset-x-0 mx-auto z-50 flex w-fit items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onDuplicateElement?.(el.id)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]"
                    aria-label={t('Duplicate', 'تكرار')}
                    title={t('Duplicate', 'تكرار')}
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteElement?.(el.id)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-[#C45F7A] hover:bg-[#FAE7EC]"
                    aria-label={t('Delete', 'حذف')}
                    title={t('Delete', 'حذف')}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                {/* Resize Handle */}
                <button
                  type="button"
                  onPointerDown={(e) => startResize(e, el)}
                  aria-label={t('Resize', 'تغيير الحجم')}
                  className="absolute -bottom-2.5 end-[-8px] z-50 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-[var(--accent-lavender)] shadow-md"
                />

                {/* Rotate Handle */}
                <button
                  type="button"
                  onPointerDown={(e) => startRotate(e, el)}
                  aria-label={t('Rotate', 'تدوير')}
                  className="absolute -bottom-7 inset-x-0 mx-auto z-50 flex h-5.5 w-5.5 cursor-grab items-center justify-center rounded-full border border-[var(--accent-lavender)] bg-white text-[var(--accent-lavender)] shadow-md active:cursor-grabbing"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
