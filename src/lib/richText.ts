import type {ScrapbookElement} from '../types/planner.ts';
import {isArabicText, normalizeFontKey} from './journalFonts.ts';

export type TextAlignValue = 'left' | 'center' | 'right' | 'justify';
export type FontWeightValue = 400 | 500 | 600 | 700;

export const JOURNAL_FONT_SIZES = [11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48] as const;

export interface PastelColorOption {
  hex: string;
  en: string;
  ar: string;
}

export const YOUMI_TEXT_PALETTE: PastelColorOption[] = [
  {hex: '#51445F', en: 'Plum Ink', ar: 'حبر برقوقي'},
  {hex: '#3F4E3C', en: 'Forest Sage', ar: 'مريمي داكن'},
  {hex: '#6B4854', en: 'Berry Rose', ar: 'وردي توتي'},
  {hex: '#3D485E', en: 'Dusk Blue', ar: 'أزرق غسق'},
  {hex: '#5A4A36', en: 'Warm Cocoa', ar: 'كاكاو دافئ'},
  {hex: '#8E76C0', en: 'Lavender', ar: 'لافندر'},
  {hex: '#C45F7A', en: 'Dusty Rose', ar: 'وردي هادئ'},
  {hex: '#6E9467', en: 'Meadow Sage', ar: 'أخضر عشبي'},
  {hex: '#5B84AA', en: 'Powder Blue', ar: 'أزرق سماوي'},
  {hex: '#B88746', en: 'Honey Gold', ar: 'ذهبي عسلي'},
  {hex: '#C2826E', en: 'Soft Peach', ar: 'خوخي ناعم'},
  {hex: '#FFF8F0', en: 'Warm Cream', ar: 'كريمي دافئ'},
];

/** Exact font weights loaded in index.html for each journal font family. */
export const FONT_SUPPORTED_WEIGHTS: Record<string, FontWeightValue[]> = {
  marhey: [400, 500, 600, 700],
  noto_arabic: [400, 500, 600, 700],
  tajawal: [400, 500, 700],
  cairo: [400, 500, 600, 700],
  amiri: [400, 700],
  aref_ruqaa: [400, 700],
  thmanyah: [400, 500, 600, 700],
  quicksand: [400, 500, 600, 700],
  caveat: [400, 500, 600, 700],
  playfair: [400, 600, 700],
  lora: [400, 600],
  nunito: [400, 600, 700],
  kalam: [400, 700],
};

export function getSupportedWeights(fontFamily?: string): FontWeightValue[] {
  const key = normalizeFontKey(fontFamily);
  return FONT_SUPPORTED_WEIGHTS[key] ?? [400, 700];
}

export function snapFontWeight(weight: number, supported?: FontWeightValue[]): FontWeightValue {
  const list = supported && supported.length > 0 ? supported : ([400, 500, 600, 700] as FontWeightValue[]);
  let best = list[0];
  let bestDiff = Math.abs(weight - best);
  for (const w of list) {
    const diff = Math.abs(weight - w);
    if (diff < bestDiff) {
      best = w;
      bestDiff = diff;
    }
  }
  return best;
}

const ALLOWED_TAGS = new Set(['DIV', 'P', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI']);
const ALLOWED_STYLES = new Set([
  'font-size',
  'color',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-decoration-line',
  'text-align',
  'direction',
  'unicode-bidi',
]);
const ALLOWED_DIRS = new Set(['auto', 'rtl', 'ltr']);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeStyleValue(prop: string, rawVal: string): boolean {
  const val = rawVal.trim();
  if (!val || /url\(|expression\(|javascript:|@import|;/i.test(val)) return false;
  if (prop === 'font-size') {
    const pxMatch = val.match(/^(\d{1,3})(?:\.\d{1,2})?px$/i);
    if (pxMatch) {
      const px = Number(pxMatch[1]);
      return px >= 8 && px <= 72;
    }
    return /^\d{1,3}(\.\d{1,2})?(em|rem|%)$/.test(val);
  }
  if (prop === 'color') {
    return (
      /^#[0-9a-fA-F]{3,8}$/.test(val) ||
      /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(val)
    );
  }
  if (prop === 'font-weight') return /^(normal|bold|bolder|lighter|[1-9]00)$/.test(val);
  if (prop === 'font-style') return /^(normal|italic|oblique)$/.test(val);
  if (prop === 'text-decoration' || prop === 'text-decoration-line') {
    return /^(none|underline|line-through|underline line-through)$/.test(val);
  }
  if (prop === 'text-align') return /^(left|right|center|justify|start|end)$/.test(val);
  if (prop === 'direction') return /^(ltr|rtl)$/.test(val);
  if (prop === 'unicode-bidi') return /^(normal|embed|isolate|plaintext|bidi-override)$/.test(val);
  return false;
}

const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

/** Validates image src/URLs strictly to block javascript:, data:text/html, and SVG payloads. */
export function sanitizeImageUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const val = raw.trim();
  if (!val) return '';
  if (val.startsWith('/src/assets/') || val.startsWith('/images/')) {
    return !val.includes('..') && !val.startsWith('//') && !/[<>"']/.test(val) ? val : '';
  }
  if (SAFE_DATA_IMAGE_RE.test(val)) return val;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.toString() : '';
  } catch {
    return '';
  }
}

/** Sanitizes rich-text HTML strictly via DOM allowlist so no scripts or unsafe attributes survive. */
export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(rawHtml.replace(/<[^>]*>/g, ''));
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const container = doc.body.firstElementChild;
  if (!container) return '';

  const sanitizeNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent ?? '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
      return null;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleanChild = sanitizeNode(child);
        if (cleanChild) frag.appendChild(cleanChild);
      });
      return frag;
    }

    // Normalize semantic tags safely
    const normalizedTag = tag === 'B' ? 'span' : tag === 'STRONG' ? 'span' : tag === 'I' ? 'span' : tag === 'EM' ? 'span' : tag.toLowerCase();
    const out = document.createElement(normalizedTag);

    if (tag === 'B' || tag === 'STRONG') {
      out.style.fontWeight = '700';
    }
    if (tag === 'I' || tag === 'EM') {
      out.style.fontStyle = 'italic';
    }

    const dirAttr = el.getAttribute('dir');
    if (dirAttr && ALLOWED_DIRS.has(dirAttr.toLowerCase())) {
      out.setAttribute('dir', dirAttr.toLowerCase());
    }

    const styleAttr = el.getAttribute('style');
    if (styleAttr) {
      styleAttr.split(';').forEach((decl) => {
        const idx = decl.indexOf(':');
        if (idx === -1) return;
        const prop = decl.slice(0, idx).trim().toLowerCase();
        const val = decl.slice(idx + 1).trim();
        if (ALLOWED_STYLES.has(prop) && isSafeStyleValue(prop, val)) {
          out.style.setProperty(prop, val);
        }
      });
    }

    if (tag === 'FONT') {
      const color = el.getAttribute('color');
      if (color && isSafeStyleValue('color', color)) {
        out.style.color = color;
      }
    }

    if (tag === 'BR') return out;

    el.childNodes.forEach((child) => {
      const cleanChild = sanitizeNode(child);
      if (cleanChild) out.appendChild(cleanChild);
    });

    return out;
  };

  const outWrap = document.createElement('div');
  container.childNodes.forEach((child) => {
    const clean = sanitizeNode(child);
    if (clean) outWrap.appendChild(clean);
  });

  return outWrap.innerHTML;
}

/** Converts legacy plain text (with newlines) into clean per-paragraph HTML preserving RTL/LTR direction. */
export function plainTextToHtml(text: string, defaultDir: 'auto' | 'rtl' | 'ltr' = 'auto'): string {
  const safeText = text ?? '';
  if (!safeText) {
    return `<div dir="${defaultDir}"><br></div>`;
  }
  const lines = safeText.split('\n');
  return lines
    .map((line) => {
      const dir = defaultDir === 'auto' ? (isArabicText(line) ? 'rtl' : 'auto') : defaultDir;
      const body = line ? escapeHtml(line) : '<br>';
      return `<div dir="${dir}" style="unicode-bidi: plaintext">${body}</div>`;
    })
    .join('');
}

/** Extracts plain text from rich HTML, keeping paragraph breaks as newlines for search and previews. */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|li)>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/\u200B/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trimEnd();
  }
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const blockTags = new Set(['DIV', 'P', 'LI']);
  const lines: string[] = [];
  let current = '';

  const flush = () => {
    lines.push(current.replace(/\u200B/g, ''));
    current = '';
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      current += node.textContent ?? '';
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (tag === 'BR') {
      flush();
      return;
    }
    const isBlock = blockTags.has(tag);
    if (isBlock && current.length > 0) {
      flush();
    }
    // Avoid double-newline when a block contains only a single <br>
    if (isBlock && el.childNodes.length === 1 && (el.firstChild as HTMLElement)?.tagName === 'BR') {
      flush();
      return;
    }
    el.childNodes.forEach(walk);
    if (isBlock) {
      flush();
    }
  };

  root.childNodes.forEach(walk);
  if (current.length > 0) flush();
  // Trim single trailing empty line if it came from a block wrapper
  while (lines.length > 1 && lines[lines.length - 1] === '' && !html.endsWith('<br></div>')) {
    lines.pop();
  }
  return lines.join('\n').replace(/\u200B/g, '');
}

export function getEffectiveHtml(el: ScrapbookElement): string {
  if (el.contentHtml && el.contentHtml.trim()) {
    return sanitizeRichHtml(el.contentHtml);
  }
  return plainTextToHtml(el.content ?? '', el.textDir ?? 'auto');
}

export function cssColorToHex(raw: string | undefined, fallback = '#51445F'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const m = trimmed.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (m) {
    const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`.toUpperCase();
  }
  return fallback;
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI']);

function isBlockElement(node: Node): node is HTMLElement {
  return node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as HTMLElement).tagName.toUpperCase());
}

/** Ensures direct inline/text children of root are wrapped inside paragraph <div> blocks for safe per-paragraph alignment. */
export function ensureParagraphBlocks(root: HTMLElement, defaultDir: 'auto' | 'rtl' | 'ltr' = 'auto'): void {
  const children = Array.from(root.childNodes);
  if (children.length === 0) {
    const div = document.createElement('div');
    div.setAttribute('dir', defaultDir);
    div.style.unicodeBidi = 'plaintext';
    div.appendChild(document.createElement('br'));
    root.appendChild(div);
    return;
  }

  let inlineRun: Node[] = [];
  const wrapRun = (beforeNode: Node | null) => {
    if (inlineRun.length === 0) return;
    // Ignore pure whitespace text nodes between existing blocks
    const meaningful = inlineRun.some(
      (n) => n.nodeType !== Node.TEXT_NODE || (n.textContent ?? '').length > 0,
    );
    if (meaningful) {
      const div = document.createElement('div');
      const sampleText = inlineRun.map((n) => n.textContent ?? '').join('');
      div.setAttribute('dir', defaultDir === 'auto' ? (isArabicText(sampleText) ? 'rtl' : 'auto') : defaultDir);
      div.style.unicodeBidi = 'plaintext';
      inlineRun.forEach((n) => div.appendChild(n));
      root.insertBefore(div, beforeNode);
    }
    inlineRun = [];
  };

  for (const child of children) {
    if (isBlockElement(child)) {
      wrapRun(child);
    } else if (child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).tagName === 'BR') {
      inlineRun.push(child);
      wrapRun(child.nextSibling);
    } else {
      inlineRun.push(child);
    }
  }
  wrapRun(null);

  // Ensure every block has plaintext bidi and dir attribute
  Array.from(root.children).forEach((child) => {
    if (isBlockElement(child)) {
      if (!child.getAttribute('dir')) {
        child.setAttribute('dir', defaultDir);
      }
      if (!child.style.unicodeBidi) {
        child.style.unicodeBidi = 'plaintext';
      }
    }
  });
}

function getClosestBlock(node: Node, root: HTMLElement): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== root) {
    if (isBlockElement(curr)) return curr;
    curr = curr.parentNode;
  }
  return null;
}

/** Collects text nodes overlapping a Range inside root. */
function getTextNodesInRange(root: HTMLElement, range: Range): Text[] {
  const result: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (range.intersectsNode(node) && (node.textContent?.length ?? 0) > 0) {
      result.push(node as Text);
    }
  }
  return result;
}

/** Removes conflicting inline style props from descendant spans so the newly applied style always wins. */
function stripConflictingDescendantStyles(el: HTMLElement, props: string[]) {
  const descendants = el.querySelectorAll('span, b, strong, i, em');
  descendants.forEach((d) => {
    const htmlEl = d as HTMLElement;
    props.forEach((prop) => {
      htmlEl.style.removeProperty(prop);
    });
    if (!htmlEl.getAttribute('style')?.trim() && htmlEl.tagName === 'SPAN' && htmlEl.attributes.length <= 1) {
      // Unwrap empty span
      const parent = htmlEl.parentNode;
      if (parent) {
        while (htmlEl.firstChild) parent.insertBefore(htmlEl.firstChild, htmlEl);
        parent.removeChild(htmlEl);
      }
    }
  });
}

/** Unwraps redundant nested spans with no attributes/styles left. */
function cleanupEmptySpans(root: HTMLElement) {
  const spans = Array.from(root.querySelectorAll('span'));
  for (let i = spans.length - 1; i >= 0; i--) {
    const sp = spans[i];
    const hasStyle = Boolean(sp.getAttribute('style')?.trim());
    const hasDir = Boolean(sp.getAttribute('dir'));
    if (!hasStyle && !hasDir && sp.parentNode) {
      while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp);
      sp.parentNode.removeChild(sp);
    }
  }
}

export interface InlineStylePatch {
  fontSize?: string; // e.g. '20px'
  color?: string; // e.g. '#C45F7A'
  fontWeight?: string; // '400' | '500' | '600' | '700'
}

/**
 * Applies inline CSS styles purely to the highlighted Range (splitting boundary text nodes),
 * or inserts a styled typing carrier span when the cursor is collapsed so newly typed text
 * inherits the chosen formatting immediately.
 */
export function applyInlineStyleToRange(
  root: HTMLElement,
  range: Range,
  patch: InlineStylePatch,
): Range {
  const propsToApply = Object.entries(patch).filter(([, v]) => v !== undefined) as Array<[string, string]>;
  if (propsToApply.length === 0) return range;

  const cssPropNames = propsToApply.map(([k]) =>
    k === 'fontSize' ? 'font-size' : k === 'fontWeight' ? 'font-weight' : k,
  );

  // Case 1: Collapsed cursor — create a typing carrier span with zero-width space
  if (range.collapsed) {
    // Check if cursor is already inside an empty carrier span containing only \u200B
    let node: Node | null = range.startContainer;
    if (node.nodeType === Node.TEXT_NODE && node.textContent === '\u200B' && node.parentElement?.tagName === 'SPAN' && node.parentElement !== root) {
      const existingSpan = node.parentElement;
      propsToApply.forEach(([k, v]) => {
        if (k === 'fontSize') existingSpan.style.fontSize = v;
        if (k === 'color') existingSpan.style.color = v;
        if (k === 'fontWeight') existingSpan.style.fontWeight = v;
      });
      const next = document.createRange();
      next.setStart(node, 1);
      next.collapse(true);
      return next;
    }

    const span = document.createElement('span');
    propsToApply.forEach(([k, v]) => {
      if (k === 'fontSize') span.style.fontSize = v;
      if (k === 'color') span.style.color = v;
      if (k === 'fontWeight') span.style.fontWeight = v;
    });
    const zwsp = document.createTextNode('\u200B');
    span.appendChild(zwsp);
    range.insertNode(span);
    const next = document.createRange();
    next.setStart(zwsp, 1);
    next.collapse(true);
    return next;
  }

  // Case 2: Non-collapsed selection — wrap each overlapping text-node slice independently
  const textNodes = getTextNodesInRange(root, range);
  if (textNodes.length === 0) return range;

  // Capture endpoints before splitting
  const startContainer = range.startContainer;
  const startOffset = range.startOffset;
  const endContainer = range.endContainer;
  const endOffset = range.endOffset;

  const createdSpans: HTMLElement[] = [];

  for (const textNode of textNodes) {
    const len = textNode.textContent?.length ?? 0;
    let sliceStart = 0;
    let sliceEnd = len;

    if (textNode === startContainer) {
      sliceStart = Math.max(0, Math.min(len, startOffset));
    }
    if (textNode === endContainer) {
      sliceEnd = Math.max(0, Math.min(len, endOffset));
    }

    if (sliceEnd <= sliceStart) continue;

    // Split text node so we only wrap [sliceStart, sliceEnd)
    let targetNode: Text = textNode;
    if (sliceStart > 0) {
      targetNode = targetNode.splitText(sliceStart);
      sliceEnd -= sliceStart;
    }
    if (sliceEnd < (targetNode.textContent?.length ?? 0)) {
      targetNode.splitText(sliceEnd);
    }

    const parent = targetNode.parentElement;
    // Fast path: if parent is already a SPAN wrapping ONLY this text node, just update its styles directly!
    if (
      parent &&
      parent !== root &&
      parent.tagName === 'SPAN' &&
      parent.childNodes.length === 1
    ) {
      propsToApply.forEach(([k, v]) => {
        if (k === 'fontSize') parent.style.fontSize = v;
        if (k === 'color') parent.style.color = v;
        if (k === 'fontWeight') parent.style.fontWeight = v;
      });
      createdSpans.push(parent);
    } else {
      const span = document.createElement('span');
      propsToApply.forEach(([k, v]) => {
        if (k === 'fontSize') span.style.fontSize = v;
        if (k === 'color') span.style.color = v;
        if (k === 'fontWeight') span.style.fontWeight = v;
      });
      targetNode.parentNode?.insertBefore(span, targetNode);
      span.appendChild(targetNode);
      stripConflictingDescendantStyles(span, cssPropNames);
      createdSpans.push(span);
    }
  }

  cleanupEmptySpans(root);

  if (createdSpans.length === 0) return range;
  const nextRange = document.createRange();
  nextRange.setStartBefore(createdSpans[0]);
  nextRange.setEndAfter(createdSpans[createdSpans.length - 1]);
  return nextRange;
}

/**
 * Sets text-align ONLY on paragraphs overlapping the active Range (or the caret's paragraph).
 * Preserves all inline formatting and unrelated paragraphs.
 */
export function applyParagraphAlignToRange(
  root: HTMLElement,
  range: Range,
  align: TextAlignValue,
  defaultDir: 'auto' | 'rtl' | 'ltr' = 'auto',
): void {
  // Save relative selection anchor nodes (ensureParagraphBlocks mutates direct inline children)
  ensureParagraphBlocks(root, defaultDir);

  const blocks = Array.from(root.children).filter(isBlockElement);
  if (blocks.length === 0) return;

  const targetBlocks = new Set<HTMLElement>();

  if (range.collapsed) {
    const b = getClosestBlock(range.startContainer, root);
    if (b) {
      targetBlocks.add(b);
    } else if (blocks[0]) {
      targetBlocks.add(blocks[0]);
    }
  } else {
    for (const block of blocks) {
      if (range.intersectsNode(block)) {
        targetBlocks.add(block);
      }
    }
    if (targetBlocks.size === 0) {
      const b = getClosestBlock(range.startContainer, root);
      if (b) targetBlocks.add(b);
    }
  }

  targetBlocks.forEach((b) => {
    b.style.textAlign = align;
  });
}

export interface SelectionFormatState {
  fontSize: number;
  color: string;
  fontWeight: FontWeightValue;
  align: TextAlignValue;
}

/** Reads the computed formatting at the active selection/caret inside the editor root. */
export function readSelectionFormatting(
  root: HTMLElement,
  range: Range | null,
  fallback: SelectionFormatState,
  supportedWeights?: FontWeightValue[],
): SelectionFormatState {
  if (!range || !root.contains(range.startContainer)) {
    return fallback;
  }

  const node = range.startContainer;
  const el =
    node.nodeType === Node.ELEMENT_NODE
      ? (node as HTMLElement)
      : (node.parentElement ?? root);

  const computed = window.getComputedStyle(el);
  const block = getClosestBlock(node, root);
  const blockComputed = block ? window.getComputedStyle(block) : computed;

  const rawSize = parseFloat(computed.fontSize);
  const fontSize = Number.isFinite(rawSize) ? Math.round(rawSize) : fallback.fontSize;
  const color = cssColorToHex(computed.color, fallback.color);
  const rawWeight = parseInt(computed.fontWeight, 10);
  const fontWeight = Number.isFinite(rawWeight)
    ? snapFontWeight(rawWeight, supportedWeights)
    : fallback.fontWeight;

  const rawAlign = (block?.style.textAlign || blockComputed.textAlign || fallback.align).toLowerCase();
  let align: TextAlignValue = fallback.align;
  if (rawAlign === 'left' || rawAlign === 'center' || rawAlign === 'right' || rawAlign === 'justify') {
    align = rawAlign;
  } else if (rawAlign === 'start') {
    align = blockComputed.direction === 'rtl' ? 'right' : 'left';
  } else if (rawAlign === 'end') {
    align = blockComputed.direction === 'rtl' ? 'left' : 'right';
  }

  return {fontSize, color, fontWeight, align};
}
