import {Plus, Trash2} from 'lucide-react';
import {useMemo, useState, type FormEvent} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';
import {FINANCE_CATEGORIES, translateLookup} from '../../lib/translations.ts';
import type {Budget, Transaction} from '../../types/planner.ts';

interface FinanceViewProps {
  todayIso: string;
  transactions: Transaction[];
  budgets: Budget[];
  onAddTransaction: (data: Omit<Transaction, 'id'>) => Promise<void>;
  onDeleteTransaction: (id: number) => Promise<void>;
  onUpdateBudget: (category: string, limitCents: number) => Promise<void>;
}

const EXPENSE_CATEGORIES = ['Groceries', 'Dining', 'Wellness', 'Home', 'Living', 'Travel', 'Personal'];

export function FinanceView({
  todayIso,
  transactions,
  budgets,
  onAddTransaction,
  onDeleteTransaction,
  onUpdateBudget,
}: FinanceViewProps) {
  const {mode, t, bi, formatShortDate, formatCurrency} = useLanguage();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState('Groceries');
  const [date, setDate] = useState(todayIso);
  const [notes, setNotes] = useState('');
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = useState('');

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tr of transactions) {
      if (tr.type === 'income') income += tr.amountCents;
      else expense += tr.amountCents;
    }
    return {income, expense, balance: income - expense};
  }, [transactions]);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tr of transactions) {
      if (tr.type !== 'expense') continue;
      map.set(tr.category, (map.get(tr.category) ?? 0) + tr.amountCents);
    }
    return map;
  }, [transactions]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!title.trim() || Number.isNaN(numeric) || numeric <= 0) return;
    await onAddTransaction({
      title: title.trim(),
      amountCents: Math.round(numeric * 100),
      type,
      category: type === 'income' ? 'Income' : category,
      date,
      notes: notes.trim(),
    });
    setTitle('');
    setAmount('');
    setNotes('');
  };

  const handleBudgetSave = async (cat: string) => {
    const numeric = Number(budgetDraft);
    if (!Number.isNaN(numeric) && numeric >= 0) {
      await onUpdateBudget(cat, Math.round(numeric * 100));
    }
    setEditingCat(null);
  };

  return (
    <div className="animate-fade-rise space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-normal text-[var(--text-primary)] sm:text-3xl">
          {t('Finance & Budgeting', 'المالية والميزانية')}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t('A calm overview of income, mindful spending, and monthly envelopes.', 'نظرة هادئة على الدخل والمصروفات الواعية وميزانيتكِ الشهرية.')}
        </p>
      </div>

      {/* Summary Row */}
      <div className="youmi-surface grid grid-cols-1 gap-4 rounded-3xl p-6 sm:grid-cols-3">
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Income', 'الدخل')}</p>
          <p className="mt-1 text-2xl font-bold text-[#5E8656] dark:text-[#A6C99E] tabular-nums">
            {formatCurrency(totals.income)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Expenses', 'المصروفات')}</p>
          <p className="mt-1 text-2xl font-bold text-[#B36478] dark:text-[#EBB8C5] tabular-nums">
            {formatCurrency(totals.expense)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">{t('Net balance', 'صافي الرصيد')}</p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(totals.balance)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add + Ledger */}
        <div className="space-y-5 lg:col-span-7">
          <form onSubmit={(e) => void handleSubmit(e)} className="youmi-surface space-y-3 rounded-3xl p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('Record transaction', 'تسجيل معاملة')}</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'expense' | 'income')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm"
              >
                <option value="expense">{t('Expense', 'مصروف')}</option>
                <option value="income">{t('Income', 'دخل')}</option>
              </select>
              <input
                type="text"
                dir="auto"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('Description', 'الوصف')}
                required
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2 text-sm sm:col-span-2 lg:col-span-2"
              />
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={category}
                disabled={type === 'income'}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm disabled:opacity-50"
              >
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{translateLookup(FINANCE_CATEGORIES, c, mode)}</option>)}
              </select>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="text"
                dir="auto"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('Note (opt.)', 'ملاحظة (اختياري)')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-2 text-sm"
              />
              <button type="submit" className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-lavender)] px-4 py-2 text-sm font-semibold text-white">
                <Plus className="h-4 w-4" /> {t('Save', 'حفظ')}
              </button>
            </div>
          </form>

          <section className="youmi-surface rounded-3xl p-5 sm:p-6">
            <h2 className="mb-3 text-base font-semibold text-[var(--text-primary)]">{t('Recent transactions', 'أحدث المعاملات')}</h2>
            {transactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">{t('No transactions recorded yet.', 'لا توجد معاملات مسجلة بعد.')}</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {transactions.map((tr) => (
                  <div key={tr.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p dir="auto" className="truncate py-0.5 text-sm font-semibold text-[var(--text-primary)]">{tr.title}</p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {formatShortDate(tr.date)} · {translateLookup(FINANCE_CATEGORIES, tr.category, mode)}
                        {tr.notes ? ` · ${tr.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        dir="ltr"
                        className={`text-sm font-bold tabular-nums ${
                          tr.type === 'income' ? 'text-[#5E8656] dark:text-[#A6C99E]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {tr.type === 'income' ? '+' : '-'}{formatCurrency(tr.amountCents)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteTransaction(tr.id)}
                        className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-soft)] hover:text-[#B35D72]"
                        aria-label={t('Delete transaction', 'حذف المعاملة')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Budget Envelopes */}
        <aside className="youmi-surface rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('Monthly budgets', 'الميزانيات الشهرية')}</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">{t('Click any envelope limit to adjust.', 'اضغطي على أي حد ميزانية لتعديله.')}</p>

          <div className="mt-4 space-y-4">
            {EXPENSE_CATEGORIES.map((cat) => {
              const b = budgets.find((item) => item.category === cat);
              const limit = b?.limitCents ?? 0;
              const spent = spentByCategory.get(cat) ?? 0;
              const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
              const over = limit > 0 && spent > limit;

              return (
                <div key={cat}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-[var(--text-primary)]">{translateLookup(FINANCE_CATEGORIES, cat, mode)}</span>
                    {editingCat === cat ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleBudgetSave(cat);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="number"
                          min={0}
                          step="10"
                          value={budgetDraft}
                          onChange={(e) => setBudgetDraft(e.target.value)}
                          className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-0.5 text-xs tabular-nums"
                          autoFocus
                        />
                        <button type="submit" className="text-xs font-semibold text-[var(--accent-lavender)]">
                          {t('Save', 'حفظ')}
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(cat);
                          setBudgetDraft(String(limit / 100));
                        }}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] tabular-nums"
                      >
                        {formatCurrency(spent)} / {limit > 0 ? formatCurrency(limit) : t('Set limit', 'تحديد الحد')}
                      </button>
                    )}
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface-soft)]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${limit > 0 ? pct : 0}%`,
                        backgroundColor: over ? '#D48095' : 'var(--accent-lavender)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
