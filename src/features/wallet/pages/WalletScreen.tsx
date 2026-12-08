import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PiggyBank, Target, Edit, Trash2, PlusCircle } from 'lucide-react';
import { useDayflowStore } from '@/store/useDayflowStore';
import { formatPesoFromCentavos } from '@/utils/format';
import { type BudgetCategory } from '@/database/repositories/monthlyBudgetRepository';
import { getPeriodBudgets, savePeriodBudget, getPeriodBudgetHistory, type PeriodBudget } from '@/database/repositories/periodBudgetRepository';
import { calculateBudgetUsage } from '@/features/wallet/utils/budgetCalculations';
import { calculatePeriodBudgetSpent, getBudgetPeriodKey, getBudgetPeriodRange, getBudgetPeriodRangeForKey, type BudgetPeriodType } from '@/features/wallet/utils/periodBudget';
import { getAllowanceHistory, saveAllowanceSettings, type AllowanceHistoryEntry } from '@/database/repositories/allowanceRepository';
import { buildSpendingReportCsv } from '@/features/wallet/utils/spendingReport';
import { getPreference } from '@/database/repositories/preferenceRepository';

const BUDGET_CATEGORIES: BudgetCategory[] = ['Overall', 'Food & Drinks', 'Transport', 'Others'];

const CATEGORY_COLORS: Record<string, string> = {
  'Food & Drinks': '#F0B15A',
  Transport: '#56B9B5',
  Others: 'var(--color-primary)',
};

const CATEGORY_ICONS: Record<string, { bg: string; text: string }> = {
  'Food & Drinks': { bg: '#FFF1DF', text: '#9B5D12' },
  Transport: { bg: '#DDF3F1', text: '#146E69' },
  Others: { bg: 'var(--app-soft-surface)', text: 'var(--color-primary)' },
};

export default function WalletScreen() {
  const navigate = useNavigate();
  const { expenses, savingsGoals, totalSavings, walletPeriod, setWalletPeriod, deleteExpense, deleteSavingsGoal, openModal, showToast, theme } = useDayflowStore();
  const [allowanceAmount, setAllowanceAmount] = useState('');
  const [allowanceFrequency, setAllowanceFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [allowanceLoaded, setAllowanceLoaded] = useState(false);
  const [savingAllowance, setSavingAllowance] = useState(false);
  const [allowanceHistory, setAllowanceHistory] = useState<AllowanceHistoryEntry[]>([]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refreshPeriod = () => setNow(new Date());
    const timer = window.setInterval(refreshPeriod, 60_000);
    window.addEventListener('focus', refreshPeriod);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshPeriod); };
  }, []);
  const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const [selectedRange, setSelectedRange] = useState(() => walletPeriod === 'This Month' ? monthKey(now) : walletPeriod);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expensePeriodMenuOpen, setExpensePeriodMenuOpen] = useState(false);
  const expensePeriodMenuRef = useRef<HTMLDivElement | null>(null);
  const [savedBudgets, setSavedBudgets] = useState<PeriodBudget[]>([]);
  const [budgetInputs, setBudgetInputs] = useState<Record<string, string>>({});
  const [savingBudget, setSavingBudget] = useState<string | null>(null);
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriodType>('month');
  const [budgetHistory, setBudgetHistory] = useState<PeriodBudget[]>([]);
  const budgetMonth = monthKey(now);
  const budgetPeriodKey = getBudgetPeriodKey(now, budgetPeriod);
  const budgetRange = getBudgetPeriodRange(now, budgetPeriod);

  useEffect(() => {
    let active = true;
    Promise.all([getPreference('allowance_amount'), getPreference('allowance_frequency'), getAllowanceHistory()]).then(([amount, frequency, history]) => {
      if (!active) return;
      setAllowanceAmount(amount?.value ? (Number(amount.value) / 100).toFixed(2) : '');
      if (frequency?.value === 'daily' || frequency?.value === 'weekly' || frequency?.value === 'monthly') setAllowanceFrequency(frequency.value);
      setAllowanceHistory(history);
      setAllowanceLoaded(true);
    }).catch((error) => {
      console.error('Unable to load allowance settings:', error);
      if (active) setAllowanceLoaded(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPeriodBudgets(budgetPeriod, budgetPeriodKey),
      getPeriodBudgetHistory(budgetPeriod),
    ]).then(([rows, history]) => {
      if (!active) return;
      setSavedBudgets(rows);
      setBudgetInputs(Object.fromEntries(rows.map((row) => [row.category, (row.amount / 100).toFixed(2)])));
      setBudgetHistory(history);
    }).catch((error) => {
      console.error('Unable to load budget period:', error);
      if (active) showToast('Could not load budget history.');
    });
    return () => { active = false; };
  }, [budgetPeriod, budgetPeriodKey, showToast]);

  useEffect(() => {
    if (!expensePeriodMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!expensePeriodMenuRef.current?.contains(event.target as Node)) setExpensePeriodMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpensePeriodMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [expensePeriodMenuOpen]);

  const monthOptions = useMemo(() => Array.from({ length: 13 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { value: monthKey(date), label: i === 0 ? 'This Month' : date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) };
  }), [now]);
  const filteredExpenses = expenses.filter((expense) => {
    const date = new Date(`${expense.date}T00:00:00`);
    if (selectedRange === 'Today') return date.toDateString() === now.toDateString();
    if (selectedRange.startsWith('month:')) return monthKey(date) === selectedRange.slice(6);
    if (/^\d{4}-\d{2}$/.test(selectedRange)) return monthKey(date) === selectedRange;
    if (selectedRange === 'This Week') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
      return date >= start && date < end;
    }
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const total = filteredExpenses.reduce((sum, expense) => sum + expense.amountCentavos, 0);
  const labels = ['Food & Drinks', 'Transport', 'Others'];
  const rawCategories = labels.map((label) => {
    const amount = filteredExpenses.filter((expense) => expense.category === label).reduce((sum, expense) => sum + expense.amountCentavos, 0);
    const exactPct = total ? amount / total * 100 : 0;
    return { label, amount, pct: Math.floor(exactPct), remainder: exactPct % 1, color: CATEGORY_COLORS[label] };
  });
  const remainingPct = total ? 100 - rawCategories.reduce((sum, category) => sum + category.pct, 0) : 0;
  const categories = rawCategories.map((category) => ({ ...category, pct: category.pct + (rawCategories.slice().sort((a, b) => b.remainder - a.remainder).slice(0, remainingPct).some((item) => item.label === category.label) ? 1 : 0) }));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const handleDelete = async (id: number) => {
    if (window.confirm('Delete this expense? This action cannot be undone.')) await deleteExpense(id);
  };
  const changeRange = (value: string) => {
    setSelectedRange(value);
    setSelectedCategory(null);
    setWalletPeriod(value === 'This Week' || value === 'All Time' ? value : 'This Month');
  };
  const selectExpensePeriod = (period: 'day' | 'week' | 'month') => {
    changeRange(period === 'day' ? 'Today' : period === 'week' ? 'This Week' : monthKey(now));
  };
  const activeExpensePeriod = selectedRange === 'Today' ? 'day' : selectedRange === 'This Week' ? 'week' : 'month';
  const spentForBudgetCategory = (category: BudgetCategory) => calculatePeriodBudgetSpent(
    expenses,
    budgetRange.startDate,
    budgetRange.endExclusive,
    category,
  );
  const allowancePeriodType: BudgetPeriodType = allowanceFrequency === 'daily' ? 'day' : allowanceFrequency === 'weekly' ? 'week' : 'month';
  const allowanceRange = getBudgetPeriodRange(now, allowancePeriodType);
  const allowanceWindow = (() => {
    const spent = calculatePeriodBudgetSpent(expenses, allowanceRange.startDate, allowanceRange.endExclusive, 'Overall');
    return { spent, balance: Math.round(Number(allowanceAmount || 0) * 100) - spent };
  })();
  const budgetHistoryPeriods = [...new Set(budgetHistory.map((item) => item.periodKey))]
    .filter((periodKey) => periodKey !== budgetPeriodKey)
    .slice(0, 6);
  const saveAllowance = async () => {
    const amount = Number(allowanceAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      showToast('Enter an allowance greater than ₱0.');
      return;
    }
    setSavingAllowance(true);
    try {
      await saveAllowanceSettings(Math.round(amount * 100), allowanceFrequency);
      setAllowanceHistory(await getAllowanceHistory());
      setAllowanceAmount((Math.round(amount * 100) / 100).toFixed(2));
      showToast('Allowance settings saved. Previous settings are kept in history.');
    } catch (error) {
      console.error('Unable to save allowance:', error);
      showToast('Could not save allowance settings.');
    } finally {
      setSavingAllowance(false);
    }
  };

  const saveBudget = async (category: BudgetCategory) => {
    const amountPesos = Number(budgetInputs[category]);
    if (!Number.isFinite(amountPesos) || amountPesos <= 0 || amountPesos > 100000000) {
      showToast(`Enter a ${budgetPeriod} budget greater than ₱0.`);
      return;
    }
    setSavingBudget(category);
    try {
      await savePeriodBudget(budgetPeriod, budgetPeriodKey, category, Math.round(amountPesos * 100));
      const [rows, history] = await Promise.all([
        getPeriodBudgets(budgetPeriod, budgetPeriodKey),
        getPeriodBudgetHistory(budgetPeriod),
      ]);
      setSavedBudgets(rows);
      setBudgetHistory(history);
      showToast(`${category} ${budgetPeriod} budget saved.`);
    } catch (error) {
      console.error('Unable to save period budget:', error);
      showToast('Could not save this budget. Try again.');
    } finally {
      setSavingBudget(null);
    }
  };

  const exportReport = async () => {
    const period = selectedRange === 'Today' || selectedRange === 'This Week' || selectedRange === 'All Time' ? selectedRange : budgetMonth;
    const csv = buildSpendingReportCsv({
      period, budgetMonth,
      expenses: filteredExpenses.map((expense) => ({ date: expense.date, title: expense.title, category: expense.category, amountCentavos: expense.amountCentavos })),
      budgets: savedBudgets.map((budget) => ({ category: budget.category, amount: budget.amount })),
      generatedAt: new Date().toISOString(),
    });
    const fileName = 'dayora-spending-' + period.replace(/[^a-zA-Z0-9-]/g, '-') + '.csv';
    try {
      const file = new File([String.fromCharCode(0xFEFF) + csv], fileName, { type: 'text/csv;charset=utf-8' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Dayora spending report' });
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
      showToast('Spending report exported.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Unable to export spending report:', error);
      showToast('Could not export the spending report.');
    }
  };

  const formatExpenseDate = (date: string, createdAt: string) => {
    const parsed = new Date(`${date}T00:00:00`);
    const dateLabel = parsed.toDateString() === now.toDateString()
      ? 'Today'
      : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const time = new Date(createdAt);
    const timeLabel = Number.isNaN(time.getTime()) ? '' : time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    return timeLabel ? `${dateLabel} · ${timeLabel}` : dateLabel;
  };

  return (
    <div className="screen-content-natural relative flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))] no-scrollbar">
      <header className="mb-4 min-h-[40px] grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="flex min-w-0 items-center">
          <button onClick={() => navigate('/')} className="-ml-0.5 flex h-10 w-7 shrink-0 items-center justify-center rounded-xl text-ink-900 hover:bg-brand-100/60" aria-label="Back home">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
          </button>
          <h1 className="ml-0.5 truncate whitespace-nowrap text-[15px] font-bold text-ink-900">Wallet &amp; Savings</h1>
        </div>
        <label className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-surface-soft)] border border-[var(--color-border-subtle)] px-3.5 py-1.5 text-[10px] font-semibold text-[var(--color-text-primary)]">
          <span className="sr-only">Filter wallet period</span>
          <select value={selectedRange} onChange={(event) => changeRange(event.target.value)} className="max-w-[105px] appearance-none bg-transparent text-brand-600 outline-none" aria-label="Filter wallet period">
            {monthOptions.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
            <option value="Today">Today</option><option value="This Week">This Week</option><option value="All Time">All Time</option>
          </select>
          <svg className="w-3 h-3 pointer-events-none" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd"/></svg>
        </label>
      </header>

      <section className="wallet-summary-card relative overflow-hidden rounded-[20px] border border-white/20 p-4 mb-4 text-white ">
        <div className="relative z-[1] flex items-start justify-between gap-2 border-b border-white/20 pb-3 mb-3">
          <div className="min-w-0"><div className="text-[11px] font-medium text-white/75">Total Expenses</div><div className="text-[23px] leading-tight font-extrabold tracking-tight text-white tabular-nums mt-1">{formatPesoFromCentavos(total, true)}</div></div>
          <div ref={expensePeriodMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setExpensePeriodMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={expensePeriodMenuOpen}
              aria-label="Choose expense period"
              className="flex min-h-9 items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-[10px] font-extrabold text-white shadow-sm hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              {activeExpensePeriod === 'day' ? 'Day' : activeExpensePeriod === 'week' ? 'Week' : 'Month'}
              <svg className={`h-3 w-3 transition-transform ${expensePeriodMenuOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd"/></svg>
            </button>
            {expensePeriodMenuOpen && (
              <div role="menu" aria-label="Expense period options" className="absolute right-0 top-full z-30 mt-2 w-32 overflow-hidden rounded-xl border border-[#E9E4F2] bg-white p-1.5 text-ink-900 shadow-[0_12px_32px_rgba(20,17,34,0.24)]">
                {(['day', 'week', 'month'] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    role="menuitemradio"
                    aria-checked={activeExpensePeriod === period}
                    onClick={() => { selectExpensePeriod(period); setExpensePeriodMenuOpen(false); }}
                    className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-left text-[12px] font-bold transition-colors ${activeExpensePeriod === period ? 'bg-[#F0EAF8] text-brand-700' : 'text-[#40384B] hover:bg-[#F7F4FA]'}`}
                  >
                    {period === 'day' ? 'Day' : period === 'week' ? 'Week' : 'Month'}
                    {activeExpensePeriod === period && <span aria-hidden="true" className="text-brand-700">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="relative z-[1] flex items-center justify-between px-1 py-0.5">
          <div className="relative w-[96px] h-[96px] sm:w-[116px] sm:h-[116px] shrink-0 flex items-center justify-center">
            <svg className="w-[96px] h-[96px] sm:w-[116px] sm:h-[116px] -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r={radius} fill="transparent" stroke="rgba(255,255,255,0.24)" strokeWidth="22" />
              {categories.map((category) => {
                const length = category.pct / 100 * circumference;
                const dashOffset = offset;
                offset += length;
                return category.pct ? <circle key={category.label} role="button" tabIndex={0} aria-label={`${category.label}: ${category.pct}%`} onClick={() => setSelectedCategory(selectedCategory === category.label ? null : category.label)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedCategory(selectedCategory === category.label ? null : category.label); }} className="cursor-pointer" cx="60" cy="60" r={radius} fill="transparent" stroke={category.color} strokeWidth="22" strokeDasharray={`${length} ${circumference}`} strokeDashoffset={-dashOffset} /> : null;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"><span className="text-[9px] text-white/75">{selectedCategory ?? 'Total'}</span><span className="text-[11px] font-bold text-white tabular-nums">{formatPesoFromCentavos(selectedCategory ? categories.find((item) => item.label === selectedCategory)?.amount ?? 0 : total, true)}</span>{selectedCategory && <span className="text-[9px] font-semibold text-white/75">{categories.find((item) => item.label === selectedCategory)?.pct ?? 0}%</span>}</div>
          </div>
          <div className="space-y-3 pr-1">
            {categories.map((category) => <button type="button" key={category.label} onClick={() => setSelectedCategory(selectedCategory === category.label ? null : category.label)} className={`flex items-center gap-2 text-left rounded-md ${selectedCategory === category.label ? 'bg-white/15' : ''}`}><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: category.color }}/><span className="flex items-center justify-between gap-2 sm:gap-3 min-w-0 w-[128px]"><span className="text-[10px] sm:text-[11px] font-semibold text-white leading-tight truncate">{category.label}</span><span className="text-[10px] sm:text-[11px] font-bold text-white tabular-nums">{category.pct}%</span></span></button>)}
          </div>
        </div>
      <div className="relative z-[1] mt-4 rounded-[16px] border border-white/70 bg-white p-3 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div><h2 className="text-[13px] font-bold text-[var(--app-text)]">Allowance &amp; Balance</h2><p className="mt-0.5 text-[10px] text-[var(--app-muted)]">Your allowance, spending and remaining money.</p></div>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[9px] font-bold text-brand-700">Offline</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <label className="flex min-w-0 items-center rounded-[12px] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3"><span className="mr-2 text-xs text-[var(--app-muted)]">₱</span><input aria-label="Allowance amount in pesos" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Allowance amount" value={allowanceAmount} onChange={(event) => setAllowanceAmount(event.target.value)} className="h-10 w-full min-w-0 bg-transparent text-sm font-bold text-[var(--app-text)] outline-none" /></label>
          <select aria-label="Allowance frequency" value={allowanceFrequency} onChange={(event) => setAllowanceFrequency(event.target.value as 'daily' | 'weekly' | 'monthly')} className="max-w-[112px] rounded-[12px] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-2 text-[11px] font-semibold text-[var(--app-text)]"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select>
        </div>
        <button type="button" disabled={!allowanceLoaded || savingAllowance} onClick={() => void saveAllowance()} className="mt-2 min-h-9 w-full rounded-[11px] bg-brand-600 text-[11px] font-bold text-white disabled:opacity-50">{savingAllowance ? 'Saving…' : 'Save allowance'}</button>
        {Number(allowanceAmount) > 0 && <div className="mt-3 grid grid-cols-3 gap-2 rounded-[13px] bg-[var(--app-soft-surface)] p-3"><div><p className="text-[9px] text-[var(--app-muted)]">Allowance</p><p className="mt-1 truncate text-[12px] font-extrabold text-[var(--app-text)]">{formatPesoFromCentavos(Math.round(Number(allowanceAmount) * 100), true)}</p></div><div><p className="text-[9px] text-[var(--app-muted)]">Spent this {allowanceFrequency === 'daily' ? 'day' : allowanceFrequency === 'weekly' ? 'week' : 'month'}</p><p className="mt-1 truncate text-[12px] font-extrabold text-[var(--app-text)]">{formatPesoFromCentavos(allowanceWindow.spent, true)}</p></div><div><p className="text-[9px] text-[var(--app-muted)]">Balance</p><p className={`mt-1 truncate text-[12px] font-extrabold ${allowanceWindow.balance < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatPesoFromCentavos(allowanceWindow.balance, true)}</p></div></div>}
        {allowanceHistory.length > 0 && <details className="mt-3 rounded-[12px] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-2">
          <summary className="cursor-pointer text-[10px] font-bold text-[var(--app-text)]">Allowance setup history ({allowanceHistory.length})</summary>
          <div className="mt-2 space-y-2">
            {allowanceHistory.slice(0, 8).map((entry) => <div key={entry.changedAt} className="flex items-center justify-between gap-2 border-t border-[var(--app-border)] pt-2 text-[10px]">
              <span className="min-w-0 text-[var(--app-muted)]">{new Date(entry.changedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · {entry.frequency}</span>
              <span className="shrink-0 font-bold text-[var(--app-text)]">{formatPesoFromCentavos(entry.amountCentavos, true)}</span>
            </div>)}
          </div>
        </details>}
      </div>
      </section>

      <section className="mb-5 rounded-[20px] border border-[var(--app-border)] bg-[var(--surface-background)] p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-[13px] font-bold text-[var(--app-text)]">Savings goals</h2><p className="mt-0.5 text-[10px] text-[var(--app-muted)]">Track targets and update saved amounts.</p></div><span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">{formatPesoFromCentavos(totalSavings, true)} saved</span></div>
        {savingsGoals.length === 0 ? <div className="rounded-[14px] bg-[var(--app-soft-surface)] p-4 text-center"><PiggyBank className="mx-auto mb-2 h-7 w-7 text-brand-600"/><p className="text-[12px] font-bold text-[var(--app-text)]">No savings goals yet</p><p className="mt-1 text-[10px] text-[var(--app-muted)]">Create a goal and track your progress here.</p></div> : <div className="space-y-2.5">{savingsGoals.map((goal) => { const pct = Math.min(100, Math.round(goal.currentCentavos / goal.targetCentavos * 100)); return <div key={goal.id} className="rounded-[14px] bg-[var(--app-soft-surface)] p-3"><div className="flex items-center gap-2"><Target className="h-4 w-4 shrink-0 text-brand-600"/><span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[var(--app-text)]">{goal.title}</span><button type="button" onClick={() => openModal('savings', goal.id, 'savings')} aria-label={`Edit ${goal.title}`} className="rounded-lg p-1.5 text-[var(--app-muted)] hover:text-brand-600"><Edit className="h-3.5 w-3.5"/></button><button type="button" onClick={async () => { if (window.confirm(`Delete the savings goal "${goal.title}"?`)) await deleteSavingsGoal(goal.id); }} aria-label={`Delete ${goal.title}`} className="rounded-lg p-1.5 text-rose-600"><Trash2 className="h-3.5 w-3.5"/></button></div><div className="mt-2 flex items-center justify-between text-[10px]"><span className="font-semibold text-[var(--app-text)]">{formatPesoFromCentavos(goal.currentCentavos)} / {formatPesoFromCentavos(goal.targetCentavos)}</span><span className="font-bold text-brand-700">{pct}%</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--app-border)]"><div className="h-full rounded-full bg-brand-600" style={{width:`${pct}%`}}/></div></div>; })}</div>}
        <button type="button" onClick={() => openModal('savings')} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-brand-600 text-[11px] font-bold text-white"><PlusCircle className="h-4 w-4"/>Create savings goal</button>
      </section>

      <section className="mb-5 rounded-[20px] border border-[#ECE8FA] bg-white p-4 shadow-card">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div><h2 className="text-[13px] font-bold text-ink-900">Spending budget</h2><p className="mt-1 text-[10px] text-ink-500">Set an overall limit and optional category limits.</p></div>
          <span className="shrink-0 text-right text-[9px] font-semibold text-ink-500">{budgetRange.label}</span>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-[12px] bg-[#F0EAF6] p-1" role="group" aria-label="Budget period">
          {(['day', 'week', 'month'] as const).map((period) => <button key={period} type="button" onClick={() => setBudgetPeriod(period)} aria-pressed={budgetPeriod === period} className={`min-h-9 rounded-[9px] text-[10px] font-bold transition-colors ${budgetPeriod === period ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-500'}`}>{period === 'day' ? 'Day' : period === 'week' ? 'Week' : 'Month'}</button>)}
        </div>
        <div className="space-y-3">
          {BUDGET_CATEGORIES.map((category) => {
            const saved = savedBudgets.find((item) => item.category === category);
            const spent = spentForBudgetCategory(category);
            const limit = saved?.amount ?? 0;
            const usage = calculateBudgetUsage(spent, limit);
            const remaining = usage.remaining ?? 0;
            const progress = usage.progressPercent;
            return (
              <div key={category} className="rounded-[14px] bg-[#F8F7FC] p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-ink-900">{category === 'Overall' ? 'Overall spending limit' : category}</span>
                  {saved && <span className={`text-[10px] font-semibold ${remaining < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{remaining < 0 ? 'Over by' : 'Left'} {formatPesoFromCentavos(Math.abs(remaining), true)}</span>}
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex min-w-0 flex-1 items-center rounded-[10px] border border-[#E8E3F4] bg-white px-2.5">
                    <span className="mr-1 text-[11px] text-ink-500">₱</span>
                    <input type="number" min="0.01" step="0.01" inputMode="decimal" aria-label={`${category} ${budgetPeriod} budget in pesos`} placeholder={`Set ${budgetPeriod} limit`} value={budgetInputs[category] ?? ''} onChange={(event) => setBudgetInputs((current) => ({ ...current, [category]: event.target.value }))} className="h-9 w-full min-w-0 bg-transparent text-[11px] font-semibold text-ink-900 outline-none" />
                  </label>
                  <button type="button" onClick={() => void saveBudget(category)} disabled={savingBudget !== null} className="h-9 rounded-[10px] bg-brand-600 px-3 text-[10px] font-bold text-white disabled:opacity-50">{savingBudget === category ? 'Saving…' : 'Save'}</button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[9px] text-ink-500">
                  <span>Spent {formatPesoFromCentavos(spent, true)}</span>
                  <span>{limit > 0 ? `${Math.round(progress)}% used · Limit ${formatPesoFromCentavos(limit, true)}` : 'No limit set'}</span>
                </div>
                {limit > 0 && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E9E5F1]"><div className={`h-full rounded-full ${progress >= 100 ? 'bg-rose-500' : progress >= 80 ? 'bg-amber-500' : 'bg-brand-500'}`} style={{ width: `${progress}%` }} /></div>}
                {limit > 0 && progress >= 80 && <p className={`mt-1.5 text-[9px] font-semibold ${usage.overBudget ? 'text-rose-600' : 'text-amber-700'}`}>{usage.overBudget ? 'This budget has been exceeded.' : 'You have used at least 80% of this budget.'}</p>}
              </div>
            );
          })}
        </div>
        {budgetHistoryPeriods.length > 0 && <details className="mt-3 rounded-[12px] border border-[#ECE8FA] bg-[#FAF9FD] px-3 py-2">
          <summary className="cursor-pointer text-[10px] font-bold text-ink-700">Previous {budgetPeriod} budgets ({budgetHistoryPeriods.length})</summary>
          <div className="mt-2 space-y-2">
            {budgetHistoryPeriods.map((periodKey) => {
              const overall = budgetHistory.find((item) => item.periodKey === periodKey && item.category === 'Overall');
              const range = getBudgetPeriodRangeForKey(budgetPeriod, periodKey);
              const spent = calculatePeriodBudgetSpent(expenses, range.startDate, range.endExclusive, 'Overall');
              return <div key={periodKey} className="flex items-center justify-between gap-2 border-t border-[#ECE8FA] pt-2 text-[10px]">
                <span className="min-w-0 text-ink-500">{range.label}</span>
                <span className="shrink-0 text-right font-semibold text-ink-700">{overall ? `Spent ${formatPesoFromCentavos(spent, true)} / ${formatPesoFromCentavos(overall.amount, true)}` : 'Category limits saved'}</span>
              </div>;
            })}
          </div>
        </details>}
      </section>

      <section className="mb-2 flex justify-end">
        <button type="button" onClick={() => void exportReport()} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-[10px] font-bold text-brand-700">Export CSV</button>
      </section>
      <section>
        <div className="flex items-center justify-between mb-2"><h2 className="text-[13px] font-bold text-ink-900">Transactions</h2><span className="text-[10px] font-medium text-ink-500">{filteredExpenses.length} {filteredExpenses.length === 1 ? 'record' : 'records'}</span></div>
        {filteredExpenses.length === 0 ? (
          <div className="bg-white rounded-[20px] border border-[#ECE8FA] p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--app-soft-surface)] flex items-center justify-center mx-auto mb-3"><svg className="w-6 h-6 text-brand-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 11h6m-3-6v6M12 3a9 9 0 100 18 9 9 0 000-18z" /></svg></div>
            <h3 className="text-[15px] font-bold text-ink-900">No expenses yet</h3><p className="text-[13px] text-ink-500 mt-1">Use the + button above the bottom navigation to record your first expense.</p>
          </div>
        ) : (
          <div className="bg-white rounded-[18px] border border-[#ECE8FA] shadow-card divide-y divide-[#F0EDF8] px-3.5 py-1">
            {filteredExpenses.map((expense) => {
              const icon = CATEGORY_ICONS[expense.category] ?? CATEGORY_ICONS.Others;
              return <div key={expense.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex-1 min-w-0"><div className="text-[11px] font-semibold text-ink-900 truncate">{expense.title || expense.category}</div><div className="flex items-center gap-1.5 mt-1 min-w-0"><span className="rounded-md px-1.5 py-0.5 text-[8px] font-semibold whitespace-nowrap" style={{ backgroundColor: icon.bg, color: icon.text }}>{expense.category}</span><span className="text-[9px] text-ink-500 truncate">{formatExpenseDate(expense.date, expense.createdAt)}</span></div></div>
                <div className="flex items-center gap-1 shrink-0"><span className="text-[10px] font-bold text-ink-900 tabular-nums mr-1">{formatPesoFromCentavos(expense.amountCentavos, true)}</span>
                  <button onClick={() => openModal('expense', expense.id, 'expense')} className="p-1.5 text-ink-400 hover:text-brand-600 rounded-lg" aria-label={`Edit ${expense.title}`}><svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                  <button onClick={() => handleDelete(expense.id)} className="p-1.5 text-ink-400 hover:text-rose-600 rounded-lg" aria-label={`Delete ${expense.title}`}><svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button>
                </div>
              </div>;
            })}
          </div>
        )}
      </section>

      <div className="sticky bottom-0 z-20 -mx-3 mt-4 grid grid-cols-2 gap-3 border-t border-[var(--app-border)] bg-[var(--app-background)]/95 px-3 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-sm">
        <button type="button" onClick={() => openModal('expense')} style={{ backgroundColor: theme.primaryColor, color: '#FFFFFF', transition: 'background-color 180ms ease, border-color 180ms ease, color 180ms ease' }} className="flex min-h-[58px] items-center justify-center gap-3 rounded-full px-4 text-[15px] font-bold shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          <span aria-hidden="true" className="text-[32px] font-light leading-none">+</span>
          <span>Expense</span>
        </button>
        <button type="button" onClick={() => openModal('savings')} style={{ borderColor: theme.primaryColor, color: theme.primaryColor, backgroundColor: 'transparent', transition: 'background-color 180ms ease, border-color 180ms ease, color 180ms ease' }} className="flex min-h-[58px] items-center justify-center gap-3 rounded-full border-2 px-4 text-[15px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          <PiggyBank className="h-7 w-7" aria-hidden="true"/>
          <span>Save</span>
        </button>
      </div>
    </div>
  );
}
