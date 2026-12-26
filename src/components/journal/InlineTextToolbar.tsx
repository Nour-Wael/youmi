import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Minus,
  Palette,
  Plus,
  Redo2,
  Undo2,
} from 'lucide-react';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useLanguage} from '../../lib/i18n.tsx';
import {
  JOURNAL_FONT_SIZES,
  YOUMI_TEXT_PALETTE,
  getSupportedWeights,
  type FontWeightValue,
  type SelectionFormatState,
  type TextAlignValue,
} from '../../lib/richText.ts';

interface InlineTextToolbarProps {
  visible: boolean;
  anchorRect: DOMRect | null;
  fontFamily?: string;
  format: SelectionFormatState;
  canUndo: boolean;
  canRedo: boolean;
  onChangeSize: (nextPx: number) => void;
  onChangeColor: (hex: string) => void;
  onChangeWeight: (weight: FontWeightValue) => void;
  onChangeAlign: (align: TextAlignValue) => void;
  onUndo: () => void;
  onRedo: () => void;
  /** Called right before opening a native dropdown/color input that moves focus so the active Range is saved. */
  onSaveSelection: () => void;
}

const WEIGHT_LABELS: Record<FontWeightValue, {en: string; ar: string}> = {
  400: {en: 'Regular', ar: 'عادي'},
  500: {en: 'Medium', ar: 'متوسط'},
  600: {en: 'Semi-Bold', ar: 'شبه عريض'},
  700: {en: 'Bold', ar: 'عريض'},
};

export function InlineTextToolbar({
  visible,
  anchorRect,
  fontFamily,
  format,
  canUndo,
  canRedo,
  onChangeSize,
  onChangeColor,
  onChangeWeight,
  onChangeAlign,
  onUndo,
  onRedo,
  onSaveSelection,
}: InlineTextToolbarProps) {
  const {mode, t, formatNumber} = useLanguage();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [colorOpen, setColorOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [desktopPos, setDesktopPos] = useState<{top: number; left: number}>({top: 16, left: 16});

  const supportedWeights = getSupportedWeights(fontFamily);
  const isBoldActive = format.fontWeight >= 600;
  const closestSizeOption = JOURNAL_FONT_SIZES.reduce((prev, curr) =>
    Math.abs(curr - format.fontSize) < Math.abs(prev - format.fontSize) ? curr : prev,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track mobile virtual keyboard height so compact bar stays comfortably above it
  useEffect(() => {
    if (!isMobile || !visible || !window.visualViewport) {
      setKeyboardOffset(0);
      return;
    }
    const vv = window.visualViewport;
    const updateOffset = () => {
      const offset = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      setKeyboardOffset(offset);
    };
    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
    };
  }, [isMobile, visible]);

  // Close color popover when toolbar hides
  useEffect(() => {
    if (!visible) setColorOpen(false);
  }, [visible]);

  // Close color popover when clicking outside toolbar
  useEffect(() => {
    if (!colorOpen) return;
    const onDown = (e: PointerEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setColorOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [colorOpen]);

  // Compute smart clamped floating coordinates on desktop
  useLayoutEffect(() => {
    if (!visible || isMobile || !anchorRect) return;
    const tb = toolbarRef.current;
    const tbW = tb?.offsetWidth || 460;
    const tbH = tb?.offsetHeight || 48;
    const margin = 12;

    let top = anchorRect.top - tbH - 12;
    if (top < margin) {
      top = anchorRect.bottom + 12;
    }
    if (top + tbH > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - tbH - margin);
    }

    const centeredLeft = anchorRect.left + anchorRect.width / 2 - tbW / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - tbW - margin, centeredLeft));

    setDesktopPos({top, left});
  }, [visible, isMobile, anchorRect, colorOpen, mode]);

  if (!visible || typeof document === 'undefined') return null;

  const stepSize = (delta: -1 | 1) => {
    const idx = JOURNAL_FONT_SIZES.indexOf(closestSizeOption);
    const nextIdx = Math.max(0, Math.min(JOURNAL_FONT_SIZES.length - 1, idx + delta));
    const next = JOURNAL_FONT_SIZES[nextIdx];
    onChangeSize(next);
  };

  const toggleBold = () => {
    const nextWeight: FontWeightValue = isBoldActive ? 400 : 700;
    onChangeWeight(nextWeight);
  };

  const toolbarBody = (
    <div
      ref={toolbarRef}
      data-inline-toolbar="true"
      dir={mode === 'ar' ? 'rtl' : 'ltr'}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        // Keep text selection alive when clicking toolbar buttons; allow native controls to open normally
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'SELECT' && tag !== 'OPTION' && tag !== 'INPUT') {
          e.preventDefault();
        }
      }}
      style={
        isMobile
          ? {bottom: `${keyboardOffset + 10}px`}
          : {top: `${desktopPos.top}px`, left: `${desktopPos.left}px`}
      }
      className={`animate-fade-rise fixed z-[70] border border-[var(--accent-lavender)]/35 bg-[#FFFDF9]/96 shadow-[0_14px_34px_-12px_rgba(68,52,84,0.34)] backdrop-blur-md dark:bg-[#2A2334]/96 ${
        isMobile
          ? 'inset-x-2.5 mx-auto max-w-[540px] rounded-2xl px-2 py-1.5'
          : 'max-w-[96vw] rounded-2xl px-2.5 py-1.5'
      } ${mode === 'ar' ? 'font-arabic tracking-normal' : ''}`}
      role="toolbar"
      aria-label={t('Text formatting toolbar', 'شريط تنسيق النص')}
    >
      <div className={`flex items-center gap-1 ${isMobile ? 'overflow-x-auto no-scrollbar' : 'flex-wrap'}`}>
        {/* 1. Font Size: decrease / dropdown / increase */}
        <div
          className="flex shrink-0 items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/90 p-0.5"
          title={t('Font size', 'حجم الخط')}
        >
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSaveSelection();
            }}
            onClick={() => stepSize(-1)}
            disabled={closestSizeOption <= JOURNAL_FONT_SIZES[0]}
            className="flex h-7 w-6 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-tint-lavender)] hover:text-[var(--text-primary)] disabled:opacity-30"
            title={t('Decrease size', 'تصغير الخط')}
            aria-label={t('Decrease font size', 'تصغير حجم الخط')}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <select
            aria-label={t('Font size', 'حجم الخط')}
            value={closestSizeOption}
            onPointerDown={onSaveSelection}
            onFocus={onSaveSelection}
            onChange={(e) => onChangeSize(Number(e.target.value))}
            className="h-7 cursor-pointer bg-transparent px-1 text-center text-xs font-semibold text-[var(--text-primary)] outline-none tabular-nums"
          >
            {JOURNAL_FONT_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {formatNumber(sz)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSaveSelection();
            }}
            onClick={() => stepSize(1)}
            disabled={closestSizeOption >= JOURNAL_FONT_SIZES[JOURNAL_FONT_SIZES.length - 1]}
            className="flex h-7 w-6 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-tint-lavender)] hover:text-[var(--text-primary)] disabled:opacity-30"
            title={t('Increase size', 'تكبير الخط')}
            aria-label={t('Increase font size', 'تكبير حجم الخط')}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--border-subtle)]" />

        {/* 2. Text Color Picker (Pastel Swatches + Custom Color) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSaveSelection();
            }}
            onClick={() => setColorOpen((o) => !o)}
            className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition-colors ${
              colorOpen
                ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]/70'
            }`}
            title={t('Text color', 'لون النص')}
            aria-label={t('Text color', 'لون النص')}
            aria-expanded={colorOpen}
          >
            <Palette className="h-3.5 w-3.5" />
            <span
              className="h-3.5 w-3.5 rounded-full border border-black/20 shadow-xs"
              style={{backgroundColor: format.color}}
            />
          </button>

          {colorOpen && (
            <div
              data-inline-toolbar="true"
              onMouseDown={(e) => {
                const tag = (e.target as HTMLElement).tagName;
                if (tag !== 'INPUT') e.preventDefault();
              }}
              className={`animate-fade-rise absolute z-[80] w-56 rounded-2xl border border-[var(--border-subtle)] bg-[#FFFDF9] p-2.5 shadow-[0_14px_30px_-10px_rgba(68,52,84,0.34)] dark:bg-[#2A2334] ${
                isMobile ? 'bottom-10 start-0' : 'top-10 start-0'
              }`}
            >
              <p className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
                {t('Pastel text colors', 'ألوان يومي الهادئة')}
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {YOUMI_TEXT_PALETTE.map((swatch) => {
                  const active = format.color.toUpperCase() === swatch.hex.toUpperCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onChangeColor(swatch.hex);
                        setColorOpen(false);
                      }}
                      style={{backgroundColor: swatch.hex}}
                      title={t(swatch.en, swatch.ar)}
                      aria-label={t(swatch.en, swatch.ar)}
                      className={`h-7 w-7 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                        active
                          ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/45'
                          : 'border-black/15'
                      }`}
                    />
                  );
                })}
              </div>

              <label className="mt-2.5 flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]/50">
                <span>{t('Custom color', 'لون مخصص')}</span>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(format.color) ? format.color : '#51445F'}
                  onPointerDown={onSaveSelection}
                  onFocus={onSaveSelection}
                  onChange={(e) => onChangeColor(e.target.value)}
                  className="h-5 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                  aria-label={t('Choose custom color', 'اختيار لون مخصص')}
                />
              </label>
            </div>
          )}
        </div>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--border-subtle)]" />

        {/* 3. Font Weight selector + Bold toggle */}
        <div className="flex shrink-0 items-center gap-1">
          <select
            aria-label={t('Font weight', 'سُمك الخط')}
            title={t('Font weight', 'سُمك الخط')}
            value={supportedWeights.includes(format.fontWeight) ? format.fontWeight : supportedWeights[0]}
            onPointerDown={onSaveSelection}
            onFocus={onSaveSelection}
            onChange={(e) => onChangeWeight(Number(e.target.value) as FontWeightValue)}
            className="h-8 cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 text-xs font-semibold text-[var(--text-primary)] outline-none hover:bg-[var(--bg-tint-lavender)]/50"
          >
            {supportedWeights.map((w) => (
              <option key={w} value={w}>
                {mode === 'ar' ? WEIGHT_LABELS[w].ar : WEIGHT_LABELS[w].en}
              </option>
            ))}
          </select>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSaveSelection();
            }}
            onClick={toggleBold}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
              isBoldActive
                ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]/70'
            }`}
            title={t('Bold', 'عريض')}
            aria-label={t('Bold', 'عريض')}
            aria-pressed={isBoldActive}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--border-subtle)]" />

        {/* 4. Paragraph Alignment */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/90 p-0.5">
          {([
            {id: 'left', icon: AlignLeft, label: t('Align left', 'محاذاة لليسار')},
            {id: 'center', icon: AlignCenter, label: t('Align center', 'توسيط')},
            {id: 'right', icon: AlignRight, label: t('Align right', 'محاذاة لليمين')},
            {id: 'justify', icon: AlignJustify, label: t('Justify', 'ضبط السطور')},
          ] as const).map((al) => {
            const Icon = al.icon;
            const active = format.align === al.id;
            return (
              <button
                key={al.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSaveSelection();
                }}
                onClick={() => onChangeAlign(al.id)}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-lavender)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tint-lavender)]/70 hover:text-[var(--text-primary)]'
                }`}
                title={al.label}
                aria-label={al.label}
                aria-pressed={active}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--border-subtle)]" />

        {/* 5. Undo / Redo */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onUndo}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-tint-lavender)]/70 hover:text-[var(--text-primary)] disabled:opacity-30"
            title={t('Undo', 'تراجع')}
            aria-label={t('Undo', 'تراجع')}
          >
            <Undo2 className="h-3.5 w-3.5 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRedo}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-tint-lavender)]/70 hover:text-[var(--text-primary)] disabled:opacity-30"
            title={t('Redo', 'إعادة')}
            aria-label={t('Redo', 'إعادة')}
          >
            <Redo2 className="h-3.5 w-3.5 rtl:-scale-x-100" />
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(toolbarBody, document.body);
}
