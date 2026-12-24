import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {isArabicText, resolveFontFamilyCss} from '../../lib/journalFonts.ts';
import {
  applyInlineStyleToRange,
  applyParagraphAlignToRange,
  cssColorToHex,
  ensureParagraphBlocks,
  getEffectiveHtml,
  getSupportedWeights,
  htmlToPlainText,
  readSelectionFormatting,
  sanitizeRichHtml,
  snapFontWeight,
  type FontWeightValue,
  type SelectionFormatState,
  type TextAlignValue,
} from '../../lib/richText.ts';
import type {ScrapbookElement} from '../../types/planner.ts';
import {InlineTextToolbar} from './InlineTextToolbar.tsx';

interface RichTextEditableBlockProps {
  item: ScrapbookElement;
  isEditing: boolean;
  readOnly: boolean;
  compact: boolean;
  fallbackFont: string;
  fallbackSize: number;
  fallbackColor: string;
  fallbackAlign: TextAlignValue;
  fallbackWeight: FontWeightValue;
  placeholder: string;
  className?: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onChange: (patch: Partial<ScrapbookElement>, commitHistory?: boolean) => void;
  onCommitSnapshot: () => void;
  onExitEdit: () => void;
}

export function RichTextEditableBlock({
  item,
  isEditing,
  readOnly,
  compact,
  fallbackFont,
  fallbackSize,
  fallbackColor,
  fallbackAlign,
  fallbackWeight,
  placeholder,
  className = '',
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onChange,
  onCommitSnapshot,
  onExitEdit,
}: RichTextEditableBlockProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedHtmlRef = useRef<string>('');
  const isComposingRef = useRef(false);
  const hasTypedSinceCommitRef = useRef(false);

  const supportedWeights = useMemo(() => getSupportedWeights(item.fontFamily ?? fallbackFont), [item.fontFamily, fallbackFont]);

  const baseWeight = snapFontWeight(
    item.fontWeight ?? (item.bold ? 700 : fallbackWeight),
    supportedWeights,
  );
  const baseFontSize = Math.round(item.fontSize ?? fallbackSize);
  const baseColor = cssColorToHex(item.color ?? fallbackColor, '#51445F');
  const baseAlign: TextAlignValue =
    item.align ?? fallbackAlign ?? (isArabicText(item.content) ? 'right' : 'left');
  const resolvedDir = item.textDir ?? 'auto';

  const fallbackFormat = useMemo<SelectionFormatState>(
    () => ({
      fontSize: baseFontSize,
      color: baseColor,
      fontWeight: baseWeight,
      align: baseAlign,
    }),
    [baseFontSize, baseColor, baseWeight, baseAlign],
  );

  const [formatState, setFormatState] = useState<SelectionFormatState>(fallbackFormat);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  const effectiveExternalHtml = useMemo(() => getEffectiveHtml(item), [item.contentHtml, item.content, item.textDir]);

  const updateToolbarPositionAndFormat = useCallback(
    (rangeOverride?: Range | null) => {
      const root = editorRef.current;
      if (!root) return;
      const range = rangeOverride ?? savedRangeRef.current;
      if (range && root.contains(range.startContainer)) {
        const nextFormat = readSelectionFormatting(root, range, fallbackFormat, supportedWeights);
        setFormatState(nextFormat);
        const rect = range.getBoundingClientRect();
        if (rect && (rect.width > 0 || rect.height > 0)) {
          setAnchorRect(rect);
          return;
        }
      } else {
        setFormatState(fallbackFormat);
      }
      setAnchorRect(root.getBoundingClientRect());
    },
    [fallbackFormat, supportedWeights],
  );

  const captureSelection = useCallback(() => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return null;
    const r = sel.getRangeAt(0);
    if (root.contains(r.commonAncestorContainer)) {
      const cloned = r.cloneRange();
      savedRangeRef.current = cloned;
      updateToolbarPositionAndFormat(cloned);
      return cloned;
    }
    return null;
  }, [updateToolbarPositionAndFormat]);

  // Populate editor DOM cleanly when entering edit mode
  useEffect(() => {
    if (!isEditing) {
      savedRangeRef.current = null;
      hasTypedSinceCommitRef.current = false;
      return;
    }
    const root = editorRef.current;
    if (!root) return;

    const initialHtml = sanitizeRichHtml(getEffectiveHtml(item));
    root.innerHTML = initialHtml;
    ensureParagraphBlocks(root, resolvedDir);
    lastEmittedHtmlRef.current = root.innerHTML;

    // Focus & place caret at end of content
    root.focus({preventScroll: true});
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(root);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
      savedRangeRef.current = range.cloneRange();
    } catch {
      // Ignore selection init failure on restricted contexts
    }
    setFormatState(fallbackFormat);
    setAnchorRect(root.getBoundingClientRect());
  }, [isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync external DOM updates (e.g. Undo / Redo / Typography Preset) while staying in edit mode
  useEffect(() => {
    if (!isEditing) return;
    const root = editorRef.current;
    if (!root) return;
    if (effectiveExternalHtml && effectiveExternalHtml !== lastEmittedHtmlRef.current) {
      root.innerHTML = sanitizeRichHtml(effectiveExternalHtml);
      ensureParagraphBlocks(root, resolvedDir);
      lastEmittedHtmlRef.current = root.innerHTML;
      updateToolbarPositionAndFormat(null);
    }
  }, [isEditing, effectiveExternalHtml, resolvedDir, updateToolbarPositionAndFormat]);

  // Listen to selection changes and scroll/resize to keep toolbar synced and properly positioned
  useEffect(() => {
    if (!isEditing) return;

    const onSelectionChange = () => {
      captureSelection();
    };
    const onViewportChange = () => {
      updateToolbarPositionAndFormat();
    };
    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (editorRef.current?.contains(target)) return;
      if (target.closest('[data-inline-toolbar="true"]')) return;
      if (hasTypedSinceCommitRef.current) {
        onCommitSnapshot();
        hasTypedSinceCommitRef.current = false;
      }
      onExitEdit();
    };

    document.addEventListener('selectionchange', onSelectionChange);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    document.addEventListener('pointerdown', onDocPointerDown);

    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
      document.removeEventListener('pointerdown', onDocPointerDown);
    };
  }, [isEditing, captureSelection, updateToolbarPositionAndFormat, onCommitSnapshot, onExitEdit]);

  const emitHtml = useCallback(
    (recordHistory: boolean) => {
      const root = editorRef.current;
      if (!root) return;
      const clean = sanitizeRichHtml(root.innerHTML);
      const plain = htmlToPlainText(clean);
      lastEmittedHtmlRef.current = root.innerHTML;
      onChange({contentHtml: clean, content: plain}, recordHistory);
    },
    [onChange],
  );

  const restoreRange = useCallback((): Range | null => {
    const root = editorRef.current;
    if (!root) return null;
    root.focus({preventScroll: true});
    const sel = window.getSelection();
    if (savedRangeRef.current && root.contains(savedRangeRef.current.startContainer)) {
      const cloned = savedRangeRef.current.cloneRange();
      sel?.removeAllRanges();
      sel?.addRange(cloned);
      return cloned;
    }
    if (sel && sel.rangeCount > 0) {
      const current = sel.getRangeAt(0);
      if (root.contains(current.commonAncestorContainer)) {
        return current.cloneRange();
      }
    }
    const fallback = document.createRange();
    fallback.selectNodeContents(root);
    fallback.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(fallback);
    return fallback;
  }, []);

  const applyInlinePatch = useCallback(
    (patch: {fontSize?: string; color?: string; fontWeight?: string}) => {
      const root = editorRef.current;
      if (!root) return;

      if (hasTypedSinceCommitRef.current) {
        onCommitSnapshot();
        hasTypedSinceCommitRef.current = false;
      }

      const range = restoreRange();
      if (!range) return;

      const updatedRange = applyInlineStyleToRange(root, range, patch);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(updatedRange);
      savedRangeRef.current = updatedRange.cloneRange();

      // Emit with commitHistory=true so the state right before this format change is recorded for Undo
      emitHtml(true);
      updateToolbarPositionAndFormat(updatedRange);
    },
    [restoreRange, emitHtml, onCommitSnapshot, updateToolbarPositionAndFormat],
  );

  const handleSizeChange = useCallback(
    (nextPx: number) => {
      applyInlinePatch({fontSize: `${nextPx}px`});
    },
    [applyInlinePatch],
  );

  const handleColorChange = useCallback(
    (hex: string) => {
      applyInlinePatch({color: hex});
    },
    [applyInlinePatch],
  );

  const handleWeightChange = useCallback(
    (weight: FontWeightValue) => {
      const snapped = snapFontWeight(weight, supportedWeights);
      applyInlinePatch({fontWeight: String(snapped)});
    },
    [applyInlinePatch, supportedWeights],
  );

  const handleAlignChange = useCallback(
    (align: TextAlignValue) => {
      const root = editorRef.current;
      if (!root) return;

      if (hasTypedSinceCommitRef.current) {
        onCommitSnapshot();
        hasTypedSinceCommitRef.current = false;
      }

      const range = restoreRange();
      if (!range) return;

      applyParagraphAlignToRange(root, range, align, resolvedDir);
      // Restore selection visually after paragraph alignment
      const sel = window.getSelection();
      if (savedRangeRef.current && root.contains(savedRangeRef.current.startContainer)) {
        sel?.removeAllRanges();
        sel?.addRange(savedRangeRef.current);
      }

      emitHtml(true);
      updateToolbarPositionAndFormat(savedRangeRef.current);
    },
    [restoreRange, resolvedDir, emitHtml, onCommitSnapshot, updateToolbarPositionAndFormat],
  );

  const handleInput = () => {
    if (isComposingRef.current) return;
    const root = editorRef.current;
    if (!root) return;
    // Ensure newly created paragraphs stay bidi-safe
    Array.from(root.children).forEach((child) => {
      if (child.tagName === 'DIV' || child.tagName === 'P') {
        const htmlChild = child as HTMLElement;
        if (!htmlChild.getAttribute('dir')) htmlChild.setAttribute('dir', resolvedDir);
        if (!htmlChild.style.unicodeBidi) htmlChild.style.unicodeBidi = 'plaintext';
      }
    });
    hasTypedSinceCommitRef.current = true;
    emitHtml(false);
    captureSelection();
  };

  const handlePaste = (e: ReactClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    document.execCommand('insertText', false, text);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (hasTypedSinceCommitRef.current) {
        onCommitSnapshot();
        hasTypedSinceCommitRef.current = false;
      }
      onExitEdit();
      return;
    }
    if (mod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      e.stopPropagation();
      const next: FontWeightValue = formatState.fontWeight >= 600 ? 400 : 700;
      handleWeightChange(next);
      return;
    }
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.stopPropagation();
      if (hasTypedSinceCommitRef.current) {
        onCommitSnapshot();
        hasTypedSinceCommitRef.current = false;
      }
      if (e.shiftKey) onRedo();
      else onUndo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      e.stopPropagation();
      if (hasTypedSinceCommitRef.current) {
        onCommitSnapshot();
        hasTypedSinceCommitRef.current = false;
      }
      onRedo();
      return;
    }
    // Never let Backspace/Delete bubble up to ScrapbookEditor's delete-element shortcut
    e.stopPropagation();
  };

  const baseStyle: CSSProperties = {
    fontFamily: resolveFontFamilyCss(item.fontFamily ?? fallbackFont),
    fontSize: `${baseFontSize * (compact ? 0.34 : 1)}px`,
    lineHeight: item.lineHeight ?? (item.type === 'heading' ? 1.25 : 1.55),
    letterSpacing: item.letterSpacing ? `${item.letterSpacing}px` : undefined,
    color: item.color ?? fallbackColor,
    textAlign: baseAlign,
    fontWeight: baseWeight,
    fontStyle: item.italic ? 'italic' : 'normal',
    textDecoration: item.underline ? 'underline' : 'none',
    unicodeBidi: 'plaintext',
  };

  if (isEditing) {
    return (
      <>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          data-rich-editor="true"
          dir={resolvedDir}
          style={baseStyle}
          onInput={handleInput}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            handleInput();
          }}
          onKeyUp={captureSelection}
          onPointerUp={captureSelection}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => e.stopPropagation()}
          className={`w-full select-text rounded-md bg-white/45 px-1 py-0.5 outline-none ring-1 ring-[var(--accent-lavender)]/40 break-words whitespace-pre-wrap ${className}`}
        />
        <InlineTextToolbar
          visible={isEditing}
          anchorRect={anchorRect}
          fontFamily={item.fontFamily ?? fallbackFont}
          format={formatState}
          canUndo={canUndo}
          canRedo={canRedo}
          onChangeSize={handleSizeChange}
          onChangeColor={handleColorChange}
          onChangeWeight={handleWeightChange}
          onChangeAlign={handleAlignChange}
          onUndo={() => {
            if (hasTypedSinceCommitRef.current) {
              onCommitSnapshot();
              hasTypedSinceCommitRef.current = false;
            }
            onUndo();
          }}
          onRedo={() => {
            if (hasTypedSinceCommitRef.current) {
              onCommitSnapshot();
              hasTypedSinceCommitRef.current = false;
            }
            onRedo();
          }}
          onSaveSelection={captureSelection}
        />
      </>
    );
  }

  // Read mode: render sanitized rich HTML if present, otherwise legacy plain text
  const sanitizedHtml = !compact && item.contentHtml ? sanitizeRichHtml(item.contentHtml) : '';

  if (sanitizedHtml && (item.content || '').trim().length > 0) {
    return (
      <div
        dir={resolvedDir}
        style={baseStyle}
        data-rich-content="true"
        className={`break-words whitespace-pre-wrap px-0.5 ${className}`}
        dangerouslySetInnerHTML={{__html: sanitizedHtml}}
      />
    );
  }

  return (
    <div
      dir={resolvedDir}
      style={baseStyle}
      className={`break-words whitespace-pre-wrap px-0.5 ${className}`}
    >
      {item.content || (readOnly ? '' : placeholder)}
    </div>
  );
}
