import {ChevronLeft, ChevronRight, Edit2, Plus, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  CATEGORY_COLORS,
  addDays,
  fromIsoDate,
  getMonthGridDates,
  getWeekDates,
  toIsoDate,
} from '../../lib/dateUtils.ts';
import {useLanguage} from '../../lib/i18n.tsx';
import {CATEGORY_LABELS, translateLookup} from '../../lib/translations.ts';
import type {PlannerEvent} from '../../types/planner.ts';

interface CalendarViewProps {
  todayIso: string;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  events: PlannerEvent[];
  onAddEvent: () => void;
  onEditEvent: (event: PlannerEvent) => void;
  onDeleteEvent: (id: number) => void;
}

export function CalendarView({
  todayIso,
  selectedDate,
  onSelectDate,
  events,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const {t, mode, isRtl, formatDate, formatLongDate, formatShortDate, formatNumber, formatTime, weekdaysMonFirst} = useLanguage();
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
  const cursorDate = fromIsoDate(selectedDate);

  const monthGrid = useMemo(
    () => getMonthGridDates(cursorDate.getFullYear(), cursorDate.getMonth()),
    [cursorDate.getFullYear(), cursorDate.getMonth()],
  );

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, PlannerEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [events]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => e.date >= todayIso)
        .sort((a, b) => `${a.date}-${a.startTime}`.localeCompare(`${b.date}-${b.startTime}`))
        .slice(0, 6),
    [events, todayIso],
  );

  const stepPeriod = (dir: -1 | 1) => {
    if (viewMode === 'day') {
      onSelectDate(addDays(selectedDate, dir));
    } else if (viewMode === 'week') {
      onSelectDate(addDays(selectedDate, dir * 7));
    } else {
      const d = fromIsoDate(selectedDate);
      d.setMonth(d.getMonth() + dir);
      onSelectDate(toIsoDate(d));
    }
  };

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] leading-[1.35] font-bold tracking-tight text-[var(--text-primary)] sm:text-[32px]">
            {t('Calendar', 'التقويم')}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
            {t(
              'Plan your days, weeks, and months with gentle visual balance.',
              'نظّمي أيامك وأسابيعك وشهورك بتوازن بصري هادئ.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {([
              {id: 'day', en: 'Day', ar: 'يوم'},
              {id: 'week', en: 'Week', ar: 'أسبوع'},
              {id: 'month', en: 'Month', ar: 'شهر'},
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === m.id
                    ? 'bg-[var(--accent-lavender)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(m.en, m.ar)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onAddEvent}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[var(--accent-lavender)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-92"
          >
            <Plus className="h-4 w-4" /> {t('Add event', 'إضافة موعد')}
          </button>
        </div>
      </div>

      {/* Period Navigation */}
      <div className="youmi-surface rounded-3xl p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {viewMode === 'day'
                ? formatLongDate(selectedDate)
                : formatDate(selectedDate, {month: 'long', year: 'numeric'})}
            </h2>
            {selectedDate !== todayIso && (
              <button
                type="button"
                onClick={() => onSelectDate(todayIso)}
                className="text-xs font-semibold text-[var(--accent-lavender)] hover:underline"
              >
                {t('Today', 'اليوم')}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
              aria-label={t('Previous period', 'الفترة السابقة')}
            >
              {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-soft)]"
              aria-label={t('Next period', 'الفترة القادمة')}
            >
              {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Monthly Grid */}
        {viewMode === 'month' && (
          <div>
            <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-[var(--text-muted)]">
              {weekdaysMonFirst.map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {monthGrid.map(({iso, inMonth}) => {
                const dayNum = Number(iso.split('-')[2]);
                const list = eventsByDate.get(iso) ?? [];
                const isSelected = iso === selectedDate;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => onSelectDate(iso)}
                    className={`flex min-h-[54px] flex-col items-start rounded-xl border p-1 text-start transition-colors sm:min-h-[88px] sm:rounded-2xl sm:p-2 ${
                      isSelected
                        ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/60'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/30 hover:bg-[var(--bg-surface-soft)]'
                    } ${!inMonth ? 'opacity-42' : ''}`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'bg-[var(--accent-lavender)] text-white'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {formatNumber(dayNum)}
                    </span>
                    <div className="mt-1 hidden w-full space-y-1 sm:block">
                      {list.slice(0, 2).map((ev) => {
                        const cat = CATEGORY_COLORS[ev.category] ?? CATEGORY_COLORS.Personal;
                        return (
                          <div
                            key={ev.id}
                            dir="auto"
                            className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium ${cat.bg} ${cat.text}`}
                          >
                            {ev.title}
                          </div>
                        );
                      })}
                      {list.length > 2 && (
                        <div className="px-1 text-[10px] text-[var(--text-muted)] tabular-nums">
                          {t(`+${list.length - 2} more`, `+${formatNumber(list.length - 2)} أخرى`)}
                        </div>
                      )}
                    </div>
                    {list.length > 0 && (
                      <div className="mt-auto flex gap-0.5 sm:hidden">
                        {list.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{backgroundColor: (CATEGORY_COLORS[ev.category] ?? CATEGORY_COLORS.Personal).dot}}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Weekly Grid */}
        {viewMode === 'week' && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
            {weekDates.map((iso) => {
              const d = fromIsoDate(iso);
              const list = eventsByDate.get(iso) ?? [];
              const isToday = iso === todayIso;
              return (
                <div
                  key={iso}
                  onClick={() => onSelectDate(iso)}
                  className={`flex min-h-[160px] cursor-pointer flex-col rounded-2xl border p-3 transition-colors ${
                    iso === selectedDate
                      ? 'border-[var(--accent-lavender)] bg-[var(--bg-tint-lavender)]/35'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]/35 hover:bg-[var(--bg-surface-soft)]/70'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {formatDate(iso, {weekday: 'short'})}
                    </span>
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                        isToday ? 'bg-[var(--accent-lavender)] text-white' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {formatNumber(d.getDate())}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {list.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-muted)]">{t('Open', 'متاح')}</p>
                    ) : (
                      list.map((ev) => {
                        const cat = CATEGORY_COLORS[ev.category] ?? CATEGORY_COLORS.Personal;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditEvent(ev);
                            }}
                            className={`w-full rounded-xl p-2 text-start transition-opacity hover:opacity-85 ${cat.bg}`}
                          >
                            <p className="text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                              {formatTime(ev.startTime)}
                            </p>
                            <p dir="auto" className="truncate text-xs font-semibold text-[var(--text-primary)]">{ev.title}</p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Day View */}
        {viewMode === 'day' && (
          <div className="space-y-3">
            {selectedDayEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-10 text-center">
                <p className="font-hand text-2xl text-[var(--text-secondary)]">
                  {t('Nothing scheduled today', 'لا توجد مواعيد مجدولة في هذا اليوم')}
                </p>
                <button
                  type="button"
                  onClick={onAddEvent}
                  className="mt-3 rounded-2xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {t('Schedule event', 'جدولة موعد')}
                </button>
              </div>
            ) : (
              selectedDayEvents.map((ev) => {
                const cat = CATEGORY_COLORS[ev.category] ?? CATEGORY_COLORS.Personal;
                return (
                  <div
                    key={ev.id}
                    className={`flex items-start justify-between gap-4 rounded-2xl p-4 ${cat.bg}`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
                        {formatTime(ev.startTime)} · {formatNumber(ev.durationMinutes)} {t('min', 'دقيقة')} · {translateLookup(CATEGORY_LABELS, ev.category, mode)}
                      </p>
                      <h3 dir="auto" className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">{ev.title}</h3>
                      {ev.description && (
                        <p dir="auto" className="mt-1 text-sm text-[var(--text-secondary)]">{ev.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditEvent(ev)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                        aria-label={t('Edit event', 'تعديل الموعد')}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[#B35D72]"
                        aria-label={t('Delete event', 'حذف الموعد')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Selected Day Detail + Upcoming Events */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="youmi-surface rounded-3xl p-5 sm:p-6">
          <h3 className="text-[17px] leading-snug font-semibold text-[var(--text-primary)]">
            {t(`${formatShortDate(selectedDate)} schedule`, `جدول ${formatShortDate(selectedDate)}`)}
          </h3>
          {selectedDayEvents.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              {t('No events on this date yet.', 'لا توجد مواعيد في هذا اليوم حتى الآن.')}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border-subtle)]">
              {selectedDayEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p dir="auto" className="truncate text-sm font-semibold text-[var(--text-primary)]">{ev.title}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {formatTime(ev.startTime)} · {formatNumber(ev.durationMinutes)} {t('min', 'دقيقة')} · {translateLookup(CATEGORY_LABELS, ev.category, mode)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditEvent(ev)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)]"
                      aria-label={t('Edit event', 'تعديل الموعد')}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(ev.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[#B35D72]"
                      aria-label={t('Delete event', 'حذف الموعد')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="youmi-surface rounded-3xl p-5 sm:p-6">
          <h3 className="text-[17px] leading-snug font-semibold text-[var(--text-primary)]">
            {t('Upcoming events', 'المواعيد القادمة')}
          </h3>
          {upcomingEvents.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              {t('Your upcoming days are peacefully open.', 'أيامك القادمة هادئة ومتاحة.')}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border-subtle)]">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p dir="auto" className="truncate text-sm font-semibold text-[var(--text-primary)]">{ev.title}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {formatShortDate(ev.date)} · {formatTime(ev.startTime)} · {translateLookup(CATEGORY_LABELS, ev.category, mode)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDate(ev.date)}
                    className="whitespace-nowrap text-xs font-semibold text-[var(--accent-lavender)] hover:underline"
                  >
                    {t('View', 'عرض')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
