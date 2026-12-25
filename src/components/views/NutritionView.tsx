import {Check, Plus, Trash2} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {GROCERY_CATEGORIES, MEAL_TYPE_LABELS, translateLookup} from '../../lib/translations.ts';
import type {GroceryItem, Meal} from '../../types/planner.ts';

interface NutritionViewProps {
  todayIso: string;
  meals: Meal[];
  groceryItems: GroceryItem[];
  onAddMeal: (data: Omit<Meal, 'id'>) => Promise<void>;
  onDeleteMeal: (id: number) => Promise<void>;
  onAddGrocery: (name: string, category: string) => Promise<void>;
  onToggleGrocery: (id: number, checked: boolean) => Promise<void>;
  onDeleteGrocery: (id: number) => Promise<void>;
}

const SLOTS: Meal['slot'][] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export function NutritionView({
  todayIso,
  meals,
  groceryItems,
  onAddMeal,
  onDeleteMeal,
  onAddGrocery,
  onToggleGrocery,
  onDeleteGrocery,
}: NutritionViewProps) {
  const {mode, t, bi, formatShortDate, formatNumber} = useLanguage();
  const [date, setDate] = useState(todayIso);
  const [slot, setSlot] = useState<Meal['slot']>('Breakfast');
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [notes, setNotes] = useState('');

  const [groceryName, setGroceryName] = useState('');
  const [groceryCat, setGroceryCat] = useState('Produce');

  const dayMeals = useMemo(() => meals.filter((m) => m.date === date), [meals, date]);
  const totalCalories = dayMeals.reduce((acc, m) => acc + (m.calories || 0), 0);
  const remainingGroceries = groceryItems.filter((i) => !i.checked).length;

  const handleMealSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onAddMeal({
      date,
      slot,
      name: name.trim(),
      calories: Math.max(0, Number(calories) || 0),
      notes: notes.trim(),
    });
    setName('');
    setCalories('');
    setNotes('');
  };

  const handleGrocerySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!groceryName.trim()) return;
    await onAddGrocery(groceryName.trim(), groceryCat);
    setGroceryName('');
  };

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-normal text-[var(--text-primary)] sm:text-3xl">
            {t('Nutrition & Meals', 'التغذية والوجبات')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('Track nourishing meals gently and keep a living grocery list close.', 'تابعي وجباتكِ المغذية بلطف واحتفظي بقائمة تسوّق متجددة.')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Meals Column */}
        <div className="space-y-5 lg:col-span-7">
          <form onSubmit={(e) => void handleMealSubmit(e)} className="youmi-surface space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t('Log meal', 'تسجيل وجبة')} · {formatShortDate(date)}
              </h2>
              <span className="text-xs font-semibold text-[var(--accent-sage)] tabular-nums">
                {formatNumber(totalCalories)} {t('kcal logged', 'سعرة مسجلة')}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select value={slot} onChange={(e) => setSlot(e.target.value as Meal['slot'])} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm">
                {SLOTS.map((s) => <option key={s} value={s}>{translateLookup(MEAL_TYPE_LABELS, s, mode)}</option>)}
              </select>
              <input
                type="text"
                dir="auto"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('What did you enjoy?', 'ماذا تناولتِ؟')}
                required
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-sm sm:col-span-2 lg:col-span-2"
              />
              <input
                type="number"
                min={0}
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder={t('kcal (opt.)', 'سعرة (اختياري)')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
              <input
                type="text"
                dir="auto"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('Optional note...', 'ملاحظة اختيارية...')}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-xs"
              />
              <button type="submit" className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-xs font-semibold text-white">
                <Plus className="h-3.5 w-3.5" /> {t('Add meal', 'إضافة وجبة')}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SLOTS.map((s) => {
              const items = dayMeals.filter((m) => m.slot === s);
              return (
                <section key={s} className="youmi-surface rounded-3xl p-5">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{translateLookup(MEAL_TYPE_LABELS, s, mode)}</h3>
                  {items.length === 0 ? (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">{t('Nothing logged yet.', 'لا توجد وجبة مسجلة بعد.')}</p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {items.map((m) => (
                        <div key={m.id} className="flex items-start justify-between gap-2 rounded-2xl bg-[var(--bg-surface-soft)] p-3">
                          <div className="min-w-0">
                            <p dir="auto" className="text-sm font-medium text-[var(--text-primary)]">{m.name}</p>
                            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                              {m.calories > 0 ? `${formatNumber(m.calories)} ${t('kcal', 'سعرة')}` : t('Mindful meal', 'وجبة متوازنة')}
                              {m.notes ? ` · ${m.notes}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteMeal(m.id)}
                            className="p-1 text-[var(--text-muted)] hover:text-[#B35D72]"
                            aria-label={t('Remove meal', 'حذف الوجبة')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>

        {/* Grocery List Column */}
        <aside className="youmi-surface rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('Grocery list', 'قائمة المشتريات')}</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
            {mode === 'ar'
              ? `${formatNumber(remainingGroceries)} عناصر متبقية للشراء`
              : `${remainingGroceries} items left to pick up`}
          </p>

          <form onSubmit={(e) => void handleGrocerySubmit(e)} className="mt-4 flex flex-wrap gap-2 sm:flex-nowrap">
            <input
              type="text"
              dir="auto"
              value={groceryName}
              onChange={(e) => setGroceryName(e.target.value)}
              placeholder={t('Add ingredient...', 'أضيفي غرضًا...')}
              className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm"
            />
            <select
              value={groceryCat}
              onChange={(e) => setGroceryCat(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-2 text-xs"
            >
              {['Produce', 'Pantry', 'Bakery', 'Dairy', 'Frozen'].map((c) => (
                <option key={c} value={c}>{translateLookup(GROCERY_CATEGORIES, c, mode)}</option>
              ))}
            </select>
            <button type="submit" className="rounded-xl bg-[var(--accent-sage)] px-3 py-2 text-xs font-semibold text-white">
              {t('Add', 'إضافة')}
            </button>
          </form>

          <div className="mt-4 divide-y divide-[var(--border-subtle)]">
            {groceryItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">{t('Your list is empty.', 'قائمتكِ فارغة حاليًا.')}</p>
            ) : (
              groceryItems.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => void onToggleGrocery(item.id, !item.checked)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      item.checked ? 'border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white' : 'border-[var(--border-strong)]'
                    }`}
                    aria-label={item.name}
                  >
                    {item.checked && <Check className="h-3 w-3" strokeWidth={3} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p dir="auto" className={`truncate py-0.5 text-sm ${item.checked ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'}`}>
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">{translateLookup(GROCERY_CATEGORIES, item.category, mode)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteGrocery(item.id)}
                    className="p-1 text-[var(--text-muted)] hover:text-[#B35D72]"
                    aria-label={t('Delete item', 'حذف العنصر')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
