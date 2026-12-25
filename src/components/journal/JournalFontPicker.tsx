import {AlignCenter, AlignLeft, AlignRight, Bold, Italic, List, Sparkles, Underline} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {FONT_STYLE_TAGS, translateLookup} from '../../lib/translations.ts';
import {
  ARABIC_PREVIEW_SAMPLE,
  ENGLISH_PREVIEW_SAMPLE,
  JOURNAL_FONTS,
  TYPOGRAPHY_PRESETS,
  isThmanyahLoaded,
  normalizeFontKey,
  type TypographyPreset,
} from '../../lib/journalFonts.ts';
import type {ScrapbookElement} from '../../types/planner.ts';

const TEXT_COLORS = ['#51445F', '#3F4E3C', '#593F4A', '#3D485E', '#8E76C0', '#C45F7A', '#85818D', '#FFF8F0'];

interface JournalFontPickerProps {
  selectedElement: ScrapbookElement | null;
  onUpdateElement: (patch: Partial<ScrapbookElement>, commitHistory?: boolean) => void;
  onApplyPresetToPage: (preset: TypographyPreset) => void;
}

export function JournalFontPicker({
  selectedElement,
  onUpdateElement,
  onApplyPresetToPage,
}: JournalFontPickerProps) {
  const {mode, t} = useLanguage();
  const [fontTab, setFontTab] = useState<'arabic' | 'english'>('arabic');
  const [thmanyahReady, setThmanyahReady] = useState(false);

  useEffect(() => {
    let active = true;
    const check = () => {
      if (active) setThmanyahReady(isThmanyahLoaded());
    };
    check();
    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(check);
    }
    return () => {
      active = false;
    };
  }, []);

  const visibleFonts = JOURNAL_FONTS.filter(
    (f) => f.group === fontTab && (!f.optionalLocal || thmanyahReady),
  );
  const currentFontKey = normalizeFontKey(selectedElement?.fontFamily);
  const dirMode = selectedElement?.textDir ?? 'auto';

  const applyPresetToSelected = (preset: TypographyPreset) => {
    if (!selectedElement) return;
    const isHeading = selectedElement.type === 'heading';
    onUpdateElement(
      {
        fontFamily: isHeading ? preset.headingFont : preset.bodyFont,
        fontSize: isHeading ? preset.headingSize : preset.bodySize,
        lineHeight: preset.lineHeight,
        letterSpacing: preset.letterSpacing,
        color: preset.color,
        ...(preset.textDir ? {textDir: preset.textDir} : {}),
      },
      true,
    );
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
      {/* Formatting controls when text element is selected */}
      {selectedElement && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              {t('Typography', 'تنسيق الخط')}
            </p>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[10px] font-semibold">
              {([
                {id: 'auto', label: t('Auto', 'تلقائي'), title: t('Auto direction', 'اتجاه تلقائي')},
                {id: 'rtl', label: t('RTL', 'يمين'), title: t('Right to Left', 'من اليمين لليسار')},
                {id: 'ltr', label: t('LTR', 'يسار'), title: t('Left to Right', 'من اليسار لليمين')},
              ] as const).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onUpdateElement({textDir: d.id}, true)}
                  className={`cursor-pointer rounded-md px-1.5 py-0.5 transition-colors ${
                    dirMode === d.id
                      ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                  title={d.title}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Group Switcher */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-0.5 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setFontTab('arabic')}
              className={`cursor-pointer rounded-lg py-1.5 text-xs leading-relaxed font-semibold transition-colors ${
                fontTab === 'arabic'
                  ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('Arabic Fonts', 'خطوط عربية', 'Arabic | عربي')}
            </button>
            <button
              type="button"
              onClick={() => setFontTab('english')}
              className={`cursor-pointer rounded-lg py-1.5 text-xs leading-relaxed font-semibold transition-colors ${
                fontTab === 'english'
                  ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('English Fonts', 'خطوط إنجليزية', 'English | EN')}
            </button>
          </div>

          {/* Font Cards with Live Dual Previews */}
          <div className="max-h-52 space-y-1.5 overflow-y-auto pe-0.5 no-scrollbar">
            {visibleFonts.map((font) => {
              const active = currentFontKey === font.key;
              return (
                <button
                  key={font.key}
                  type="button"
                  onClick={() => onUpdateElement({fontFamily: font.key}, true)}
                  className={`w-full cursor-pointer rounded-xl border px-2.5 py-2 text-start transition-all ${
                    active
                      ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/75 shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-lavender)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate py-0.5 text-xs leading-snug font-semibold text-[var(--text-primary)]">
                      {mode === 'ar' && font.labelAr ? font.labelAr : `${font.label}${font.labelAr ? ` · ${font.labelAr}` : ''}`}
                    </span>
                    <span className="shrink-0 text-[11px] leading-snug text-[var(--text-muted)]">
                      {translateLookup(FONT_STYLE_TAGS, font.styleTag, mode)}
                    </span>
                  </div>
                  <p
                    dir="rtl"
                    style={{fontFamily: font.cssFamily}}
                    className="mt-1 truncate py-0.5 text-right text-sm leading-relaxed text-[var(--text-primary)]"
                  >
                    {ARABIC_PREVIEW_SAMPLE}
                  </p>
                  <p
                    dir="ltr"
                    style={{fontFamily: font.cssFamily}}
                    className="truncate text-[11px] leading-snug text-[var(--text-secondary)]"
                  >
                    {ENGLISH_PREVIEW_SAMPLE}
                  </p>
                </button>
              );
            })}

            {fontTab === 'arabic' && !thmanyahReady && (
              <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-2.5 py-2 text-[10px] leading-relaxed text-[var(--text-muted)]">
                {t(
                  'To enable Thmanyah, place your licensed font files in /public/fonts/thmanyah/ and enable the @font-face rule.',
                  'لتفعيل خط ثمانية، أضف ملفات الخط في المجلد ‎/public/fonts/thmanyah/‎ وفعّل قاعدة @font-face.',
                )}
              </p>
            )}
          </div>

          {/* Sliders: Size, Line Spacing, Letter Spacing */}
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="w-14 text-[11px] text-[var(--text-secondary)]">{t('Size', 'الحجم')}</span>
              <input
                type="range"
                min={10}
                max={48}
                value={selectedElement.fontSize ?? 14}
                onChange={(e) => onUpdateElement({fontSize: Number(e.target.value)})}
                className="flex-1 accent-[var(--accent-lavender)]"
              />
              <span className="w-8 text-end text-[11px] text-[var(--text-muted)] tabular-nums">
                {Math.round(selectedElement.fontSize ?? 14)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="w-14 text-[11px] text-[var(--text-secondary)]">{t('Lines', 'السطور')}</span>
              <input
                type="range"
                min={1.1}
                max={2.4}
                step={0.05}
                value={selectedElement.lineHeight ?? 1.5}
                onChange={(e) => onUpdateElement({lineHeight: Number(e.target.value)})}
                className="flex-1 accent-[var(--accent-lavender)]"
              />
              <span className="w-8 text-end text-[11px] text-[var(--text-muted)] tabular-nums">
                {(selectedElement.lineHeight ?? 1.5).toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="w-14 text-[11px] text-[var(--text-secondary)]">{t('Space', 'التباعد')}</span>
              <input
                type="range"
                min={-1}
                max={4}
                step={0.2}
                value={selectedElement.letterSpacing ?? 0}
                onChange={(e) => onUpdateElement({letterSpacing: Number(e.target.value)})}
                className="flex-1 accent-[var(--accent-lavender)]"
              />
              <span className="w-8 text-end text-[11px] text-[var(--text-muted)] tabular-nums">
                {(selectedElement.letterSpacing ?? 0).toFixed(1)}
              </span>
            </div>
          </div>

          {/* Style & Alignment row */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateElement({bold: !selectedElement.bold}, true)}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] ${
                selectedElement.bold ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]' : 'bg-[var(--bg-surface)]'
              }`}
              title={t('Bold', 'عريض')}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateElement({italic: !selectedElement.italic}, true)}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] ${
                selectedElement.italic ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]' : 'bg-[var(--bg-surface)]'
              }`}
              title={t('Italic', 'مائل')}
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateElement({underline: !selectedElement.underline}, true)}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] ${
                selectedElement.underline ? 'bg-[var(--bg-tint-lavender)] text-[var(--text-primary)]' : 'bg-[var(--bg-surface)]'
              }`}
              title={t('Underline', 'تسطير')}
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />
            {([
              {id: 'left', icon: AlignLeft, label: t('Align left', 'محاذاة لليسار')},
              {id: 'center', icon: AlignCenter, label: t('Align center', 'توسيط')},
              {id: 'right', icon: AlignRight, label: t('Align right', 'محاذاة لليمين')},
            ] as const).map((al) => {
              const Icon = al.icon;
              return (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => onUpdateElement({align: al.id}, true)}
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-subtle)] ${
                    selectedElement.align === al.id ? 'bg-[var(--bg-tint-lavender)]' : 'bg-[var(--bg-surface)]'
                  }`}
                  title={al.label}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          {/* Color swatches */}
          <div className="flex flex-wrap gap-1.5">
            {TEXT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdateElement({color: c}, true)}
                style={{backgroundColor: c}}
                className={`h-6 w-6 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                  selectedElement.color === c
                    ? 'border-[var(--accent-lavender)] ring-2 ring-[var(--accent-lavender)]/40'
                    : 'border-black/15'
                }`}
                aria-label={t('Select color', 'اختيار اللون')}
              />
            ))}
          </div>

          {selectedElement.type === 'text' && (
            <button
              type="button"
              onClick={() => {
                const lines = (selectedElement.content ?? '').split('\n');
                const next = selectedElement.isBulletList
                  ? lines.map((l) => l.replace(/^•\s*/, '')).join('\n')
                  : lines.map((l) => (l.startsWith('•') || !l.trim() ? l : `• ${l}`)).join('\n');
                onUpdateElement(
                  {content: next, isBulletList: !selectedElement.isBulletList},
                  true,
                );
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 text-xs font-medium hover:bg-[var(--bg-tint-lavender)]"
            >
              <List className="h-3.5 w-3.5" />
              {selectedElement.isBulletList
                ? t('Remove bullets', 'إزالة النقاط')
                : t('Bullet list', 'قائمة نقطية')}
            </button>
          )}
        </>
      )}

      {/* Typography Presets (always available for selected note or entire page!) */}
      <div className={selectedElement ? 'border-t border-[var(--border-subtle)] pt-3' : ''}>
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-lavender)]" />
          {t('Typography Presets', 'أنماط الخطوط')}
        </p>
        <div className="space-y-1.5">
          {TYPOGRAPHY_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate py-0.5 text-xs leading-snug font-semibold text-[var(--text-primary)]">
                  {t(preset.label, preset.labelAr, preset.label)}
                </p>
                {mode !== 'ar' && (
                  <p className="truncate py-0.5 text-[11px] leading-snug text-[var(--text-muted)]">{preset.labelAr}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {selectedElement && (
                  <button
                    type="button"
                    onClick={() => applyPresetToSelected(preset)}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1 text-[11px] leading-snug font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tint-lavender)]"
                  >
                    {t('Note', 'المحدد')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onApplyPresetToPage(preset)}
                  className="cursor-pointer rounded-lg bg-[var(--bg-tint-lavender)] px-2.5 py-1 text-[11px] leading-snug font-semibold text-[var(--text-primary)] hover:opacity-85"
                >
                  {t('Page', 'الصفحة')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
