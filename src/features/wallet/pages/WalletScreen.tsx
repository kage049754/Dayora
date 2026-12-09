import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PiggyBank, Target, Edit, PlusCircle } from 'lucide-react';
import { useDayflowStore } from '@/store/useDayflowStore';
import { formatPesoFromCentavos } from '@/utils/format';
import { type BudgetCategory } from '@/database/repositories/monthlyBudgetRepository';
import { getPeriodBudgets, savePeriodBudget, clearPeriodBudget, clearPeriodBudgets, getPeriodBudgetHistory, type PeriodBudget } from '@/database/repositories/periodBudgetRepository';
import { calculateBudgetUsage } from '@/features/wallet/utils/budgetCalculations';
import { calculateAllowanceForPeriod, calculatePeriodBudgetSpent, getBudgetPeriodKey, getBudgetPeriodRange, getBudgetPeriodRangeForKey, type BudgetPeriodType } from '@/features/wallet/utils/periodBudget';
import { addAllowanceDeposit, deleteAllowanceDeposit, getAllowanceDeposits, getCurrentBalance, setCurrentBalance, updateAllowanceDeposit, type AllowanceDeposit } from '@/database/repositories/allowanceRepository';
import { buildSpendingReportCsv } from '@/features/wallet/utils/spendingReport';
import { getPreference } from '@/database/repositories/preferenceRepository';
import { EXPENSE_CATEGORIES, calculateCategorySpending } from '@/features/wallet/utils/expenseCategories';

const BUDGET_CATEGORIES: BudgetCategory[] = EXPENSE_CATEGORIES
  .filter((category) => category.value !== 'Saving')
  .map((category) => category.value as BudgetCategory);

const CATEGORY_ICONS: Record<string, { bg: string; text: string }> = Object.fromEntries(EXPENSE_CATEGORIES.map((category) => [category.value, { bg: `${category.color}22`, text: category.color }]));

export default function WalletScreen() {
  const navigate = useNavigate();
  const { expenses, savingsGoals, totalSavings, walletPeriod, setWalletPeriod, deleteExpense, openModal, showToast } = useDayflowStore();
  const [allowanceViewPeriod, setAllowanceViewPeriod] = useState<BudgetPeriodType | 'flexible'>('week');
  const [currentBalance, setCurrentBalanceState] = useState(0);
  const [currentBalanceInput, setCurrentBalanceInput] = useState('');
  const [balanceLoaded, setBalanceLoaded] = useState(false);
  const [allowanceDeposits, setAllowanceDeposits] = useState<AllowanceDeposit[]>([]);
  const [allowanceDepositAmount, setAllowanceDepositAmount] = useState('');
  const [showBalanceEditor, setShowBalanceEditor] = useState(false);
  const [showDepositForm, setShowDepositForm] = useState(false);
  const [editingDepositId, setEditingDepositId] = useState<string | null>(null);
  const [editingDepositAmount, setEditingDepositAmount] = useState('');
  const [now, setNow] = useState(() => new Date());
  const expensesForBalanceRef = useRef(expenses);
  expensesForBalanceRef.current = expenses;
  const nowForBalanceRef = useRef(now);
  nowForBalanceRef.current = now;
  useEffect(() => {
    const refreshPeriod = () => setNow(new Date());
    const timer = window.setInterval(refreshPeriod, 60_000);
    window.addEventListener('focus', refreshPeriod);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshPeriod); };
  }, []);
  const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const [selectedRange, setSelectedRange] = useState(() => walletPeriod === 'This Month' ? monthKey(now) : walletPeriod);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [savedBudgets, setSavedBudgets] = useState<PeriodBudget[]>([]);
  const [budgetInputs, setBudgetInputs] = useState<Record<string, string>>({});
  const [savingBudget, setSavingBudget] = useState<string | null>(null);
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriodType>('month');
  const [isSpendingBudgetExpanded, setIsSpendingBudgetExpanded] = useState(false);
  const [budgetHistory, setBudgetHistory] = useState<PeriodBudget[]>([]);
  const budgetMonth = monthKey(now);
  const budgetPeriodKey = getBudgetPeriodKey(now, budgetPeriod);
  const budgetRange = getBudgetPeriodRange(now, budgetPeriod);

  useEffect(() => {
    const refreshBalance = () => {
      void getCurrentBalance().then((balance) => {
        if (balance !== null) {
          setCurrentBalanceState(balance);
          setCurrentBalanceInput((balance / 100).toFixed(2));
        }
      }).catch((error) => console.error('Unable to refresh allowance balance:', error));
    };
    window.addEventListener('dayora:allowance-changed', refreshBalance);
    return () => window.removeEventListener('dayora:allowance-changed', refreshBalance);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPreference('allowance_amount'),
      getPreference('allowance_frequency'),
      getAllowanceDeposits(),
      getCurrentBalance(),
    ]).then(async ([legacyAmount, legacyFrequency, deposits, savedBalance]) => {
      if (!active) return;
      setAllowanceDeposits(deposits);
      let balance = savedBalance;
      if (balance === null) {
        // One-time migration: preserve the old default weekly balance as the starting balance.
        const frequency = legacyFrequency?.value === 'daily' || legacyFrequency?.value === 'monthly'
          ? legacyFrequency.value : legacyFrequency?.value === 'flexible' ? 'flexible' : 'weekly';
        const configuredPeriod: BudgetPeriodType = frequency === 'daily' ? 'day' : frequency === 'monthly' ? 'month' : 'week';
        const amount = Math.max(0, Math.round(Number(legacyAmount?.value ?? 0)));
        const migrationDate = nowForBalanceRef.current;
        const range = getBudgetPeriodRange(migrationDate, 'week');
        const depositsInWeek = deposits.filter((deposit) => deposit.date >= range.startDate && deposit.date < range.endExclusive)
          .reduce((sum, deposit) => sum + deposit.amountCentavos, 0);
        const recurring = frequency === 'flexible' ? 0 : calculateAllowanceForPeriod(amount, configuredPeriod, 'week', migrationDate);
        const spent = calculatePeriodBudgetSpent(expensesForBalanceRef.current, range.startDate, range.endExclusive, 'Overall');
        balance = Math.max(0, recurring + depositsInWeek - spent);
        await setCurrentBalance(balance);
      }
      if (!active) return;
      setCurrentBalanceState(balance);
      setCurrentBalanceInput((balance / 100).toFixed(2));
      setBalanceLoaded(true);
    }).catch((error) => {
      console.error('Unable to load wallet balance:', error);
      if (active) setBalanceLoaded(true);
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

  const monthOptions = useMemo(() => Array.from({ length: 1 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
    return { value: monthKey(date), label: date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) };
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
  const categories = calculateCategorySpending(filteredExpenses);
  const visibleCategories = categories.filter((category) => category.amount > 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const handleDelete = async (id: number) => {
    if (window.confirm('Delete this expense? This action cannot be undone.')) await deleteExpense(id);
  };
  const changeRange = (value: string) => {
    setSelectedRange(value);
    setSelectedCategory(null);
    setWalletPeriod(value === 'This Week' || value === 'All Time' ? value : 'This Month');
  };
  const cycleExpensePeriod = () => {
    const nextPeriod: BudgetPeriodType = activeExpensePeriod === 'day' ? 'week' : activeExpensePeriod === 'week' ? 'month' : 'day';
    changeRange(nextPeriod === 'day' ? 'Today' : nextPeriod === 'week' ? 'This Week' : monthKey(now));
  };
  const spentForBudgetCategory = (category: BudgetCategory) => calculatePeriodBudgetSpent(
    expenses,
    budgetRange.startDate,
    budgetRange.endExclusive,
    category,
  );
  const overallBudgetLimit = BUDGET_CATEGORIES.reduce((sum, category) => {
    const raw = (budgetInputs[category] ?? '').trim();    const amount = Number(raw);
    return raw && Number.isFinite(amount) && amount > 0 ? sum + Math.round(amount * 100) : sum;
  }, 0);
  const overallBudgetSpent = spentForBudgetCategory('Overall');
  const overallBudgetUsage = calculateBudgetUsage(overallBudgetSpent, overallBudgetLimit);
  const activeExpensePeriod = selectedRange === 'Today' ? 'day' : selectedRange === 'This Week' ? 'week' : 'month';
  const allowanceRange = allowanceViewPeriod === 'flexible' ? null : getBudgetPeriodRange(now, allowanceViewPeriod);
  const allowanceForPeriod = allowanceDeposits
    .filter((deposit) => allowanceViewPeriod === 'flexible'
      || (allowanceRange !== null && deposit.date >= allowanceRange.startDate && deposit.date < allowanceRange.endExclusive))
    .reduce((sum, deposit) => sum + deposit.amountCentavos, 0);
  const cycleAllowancePeriod = () => setAllowanceViewPeriod((period) =>
    period === 'day' ? 'week' : period === 'week' ? 'month' : period === 'month' ? 'flexible' : 'day'
  );
  const cycleBudgetPeriod = () => setBudgetPeriod((period) => period === 'month' ? 'week' : period === 'week' ? 'day' : 'month');
  const allowanceSpent = allowanceViewPeriod === 'flexible'
    ? expenses.reduce((sum, expense) => sum + expense.amountCentavos, 0)
    : calculatePeriodBudgetSpent(expenses, allowanceRange!.startDate, allowanceRange!.endExclusive, 'Overall');
  const allowanceWindow = { allowance: allowanceForPeriod, spent: allowanceSpent, balance: currentBalance };
  // The previous period's history remains in state briefly while the next period loads.
  // Filter by periodType before rendering so month keys (YYYY-MM) are never parsed as
  // day/week keys (YYYY-MM-DD) during a month-to-week/day switch.
  const budgetHistoryPeriods = [...new Set(budgetHistory
    .filter((item) => item.periodType === budgetPeriod)
    .map((item) => item.periodKey))]
    .filter((periodKey) => periodKey !== budgetPeriodKey)
    .slice(0, 6);
  const saveBalance = async () => {
    const amount = Number(currentBalanceInput);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) {
      showToast('Enter a valid current balance.');
      return;
    }
    try {
      const amountCentavos = Math.round(amount * 100);
      await setCurrentBalance(amountCentavos);
      setCurrentBalanceState(amountCentavos);
      setShowBalanceEditor(false);
      showToast('Current balance updated.');
    } catch (error) {
      console.error('Unable to save current balance:', error);
      showToast('Could not save current balance.');
    }
  };

  const addAllowance = async () => {
    const amount = Number(allowanceDepositAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      showToast('Enter an allowance amount greater than ₱0.');
      return;
    }
    try {
      const deposit = await addAllowanceDeposit(Math.round(amount * 100), now);
      setAllowanceDeposits((current) => [deposit, ...current]);
      const nextBalance = await getCurrentBalance();
      if (nextBalance !== null) { setCurrentBalanceState(nextBalance); setCurrentBalanceInput((nextBalance / 100).toFixed(2)); }
      setAllowanceDepositAmount('');
      setShowDepositForm(false);
      showToast('Allowance added to your balance.');
    } catch (error) {
      console.error('Unable to add allowance:', error);
      showToast('Could not add allowance. Try again.');
    }
  };

  const updateDeposit = async (deposit: AllowanceDeposit) => {
    const amount = Number(editingDepositAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      showToast('Enter a valid allowance amount.');
      return;
    }
    try {
      await updateAllowanceDeposit(deposit.id, Math.round(amount * 100));
      setAllowanceDeposits(await getAllowanceDeposits());
      const nextBalance = await getCurrentBalance();
      if (nextBalance !== null) { setCurrentBalanceState(nextBalance); setCurrentBalanceInput((nextBalance / 100).toFixed(2)); }
      setEditingDepositId(null);
      setEditingDepositAmount('');
      showToast('Allowance entry updated.');
    } catch (error) {
      console.error('Unable to update allowance entry:', error);
      showToast('Could not update allowance entry.');
    }
  };

  const removeDeposit = async (deposit: AllowanceDeposit) => {
    if (!window.confirm('Delete this allowance entry? Your balance will be recalculated.')) return;
    try {
      await deleteAllowanceDeposit(deposit.id);
      setAllowanceDeposits(await getAllowanceDeposits());
      const nextBalance = await getCurrentBalance();
      if (nextBalance !== null) { setCurrentBalanceState(nextBalance); setCurrentBalanceInput((nextBalance / 100).toFixed(2)); }
      showToast('Allowance entry deleted.');
    } catch (error) {
      console.error('Unable to delete allowance entry:', error);
      showToast('Could not delete allowance entry.');
    }
  };

  const saveAllBudgets = async () => {
    const entries = BUDGET_CATEGORIES
      .map((category) => ({ category, raw: (budgetInputs[category] ?? '').trim() }))
      .filter((entry) => entry.raw.length > 0);
    if (entries.length === 0) {
      showToast('Enter at least one budget amount before saving.');
      return;
    }
    const invalid = entries.find((entry) => {
      const amount = Number(entry.raw);
      return !Number.isFinite(amount) || amount <= 0 || amount > 100000000;
    });
    if (invalid) {
      showToast(`Enter a valid ${budgetPeriod} budget for ${invalid.category}.`);
      return;
    }
    setSavingBudget('all');
    try {
      const clearedCategories = savedBudgets
        .filter((item) => !(budgetInputs[item.category] ?? '').trim())
        .map((item) => item.category);
      await Promise.all([
        ...clearedCategories.map((category) => clearPeriodBudget(budgetPeriod, budgetPeriodKey, category)),
        ...entries.map(({ category, raw }) =>
          savePeriodBudget(budgetPeriod, budgetPeriodKey, category, Math.round(Number(raw) * 100))
        ),
      ]);
      const [rows, history] = await Promise.all([
        getPeriodBudgets(budgetPeriod, budgetPeriodKey),
        getPeriodBudgetHistory(budgetPeriod),
      ]);
      setSavedBudgets(rows);
      setBudgetHistory(history);
      setBudgetInputs(Object.fromEntries(rows.map((row) => [row.category, (row.amount / 100).toFixed(2)])));
      showToast('All spending budgets saved.');
    } catch (error) {
      console.error('Unable to save spending budgets:', error);
      showToast('Could not save all budgets. Try again.');
    } finally {
      setSavingBudget(null);
    }
  };

  const clearAllBudgets = async () => {
    if (!window.confirm(`Clear all ${budgetPeriod} budgets for ${budgetRange.label}? This cannot be undone.`)) return;
    setSavingBudget('clear');
    try {
      await clearPeriodBudgets(budgetPeriod, budgetPeriodKey);
      setSavedBudgets([]);
      setBudgetInputs({});
      const history = await getPeriodBudgetHistory(budgetPeriod);
      setBudgetHistory(history);
      showToast('All budgets for this period cleared.');
    } catch (error) {
      console.error('Unable to clear spending budgets:', error);
      showToast('Could not clear all budgets. Try again.');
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
        link.click();        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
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
            <option value="Today">Day</option><option value="This Week">Week</option>
          </select>
          <svg className="w-3 h-3 pointer-events-none" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd"/></svg>
        </label>
      </header>

      <section className="wallet-summary-card relative overflow-visible rounded-[20px] border border-white/20 p-4 mb-4 text-white ">
        <div className="relative z-[1] flex items-start justify-between gap-2 border-b border-white/20 pb-3 mb-3">
          <div className="min-w-0"><div className="text-[11px] font-medium text-white/75">Total Expenses</div><div className="text-[23px] leading-tight font-extrabold tracking-tight text-white tabular-nums mt-1">{formatPesoFromCentavos(total, true)}</div></div>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={cycleExpensePeriod}
              aria-label={`Expense period: ${activeExpensePeriod}. Tap to switch to ${activeExpensePeriod === 'day' ? 'week' : activeExpensePeriod === 'week' ? 'month' : 'day'}`}
              className="flex min-h-10 min-w-[76px] items-center justify-center rounded-xl border border-white/35 px-3 py-2 text-[11px] font-extrabold shadow-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              style={{ backgroundColor: 'rgba(255,255,255,0.18)', color: '#FFFFFF' }}
            >
              {activeExpensePeriod === 'day' ? 'Day' : activeExpensePeriod === 'week' ? 'Week' : 'Month'}
            </button>
          </div>
        </div>
        <div className="relative z-[1] flex items-center justify-between px-1 py-0.5">
          <div className="relative w-[96px] h-[96px] sm:w-[116px] sm:h-[116px] shrink-0 flex items-center justify-center">
            <svg className="w-[96px] h-[96px] sm:w-[116px] sm:h-[116px] -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r={radius} fill="transparent" stroke="rgba(255,255,255,0.24)" strokeWidth="22" />
              {categories.map((category, index) => {
                const length = category.percentage / 100 * circumference;
                const dashOffset = categories.slice(0, index).reduce((sum, item) => sum + item.percentage / 100 * circumference, 0);
                return category.percentage ? <circle key={category.label} role="button" tabIndex={0} aria-label={`${category.label}: ${category.percentage}%`} onClick={() => setSelectedCategory(selectedCategory === category.label ? null : category.label)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedCategory(selectedCategory === category.label ? null : category.label); }} className="cursor-pointer" cx="60" cy="60" r={radius} fill="transparent" stroke={category.color} strokeWidth="22" strokeDasharray={`${length} ${circumference}`} strokeDashoffset={-dashOffset} /> : null;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"><span className={`rounded-md px-2 py-0.5 text-[9px] font-bold ${selectedCategory ? 'bg-slate-900 text-white' : 'text-white/75'}`}>{selectedCategory ?? 'Total'}</span><span className="text-[11px] font-bold text-white tabular-nums">{formatPesoFromCentavos(selectedCategory ? categories.find((item) => item.label === selectedCategory)?.amount ?? 0 : total, true)}</span>{selectedCategory && <span className="text-[9px] font-semibold text-white/90">{categories.find((item) => item.label === selectedCategory)?.percentage ?? 0}%</span>}</div>
          </div>
          <div className="space-y-3 pr-1">
            {visibleCategories.map((category) => <button type="button" key={category.label} onClick={() => setSelectedCategory(selectedCategory === category.label ? null : category.label)} className={`flex items-center gap-2 text-left rounded-md ${selectedCategory === category.label ? 'bg-white/15' : ''}`}><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: category.color }}/><span className="flex items-center justify-between gap-2 sm:gap-3 min-w-0 w-[128px]"><span className="text-[10px] sm:text-[11px] font-semibold text-white leading-tight truncate">{category.label}</span><span className="text-[10px] sm:text-[11px] font-bold text-white tabular-nums">{category.percentage}%</span></span></button>)}
          </div>
        </div>
      <div className="relative z-[1] mt-4 rounded-[16px] border border-white/70 bg-white p-3 shadow-sm">
        <div className="mb-3 flex w-full flex-nowrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1"><h2 className="whitespace-nowrap text-[12px] font-bold leading-tight text-[var(--app-text)]">Allowance &amp; Balance</h2><p className="mt-0.5 text-[9px] leading-tight text-[var(--app-muted)]">Your allowance, spending and remaining money.</p></div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => { setShowDepositForm((value) => !value); setShowBalanceEditor(false); }} className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white" aria-label="Add allowance" title="Add allowance"><PlusCircle className="h-3 w-3" /></button>
            <button type="button" onClick={() => { setShowBalanceEditor((value) => !value); setShowDepositForm(false); }} className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-700" aria-label="Edit allowance" title="Edit allowance"><Edit className="h-3 w-3" /></button>
          </div>
        </div>
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-2">
          <span className="text-[10px] font-semibold text-[var(--app-muted)]">Allowance period</span>
          <button type="button" onClick={cycleAllowancePeriod} aria-label={`Allowance period: ${allowanceViewPeriod}. Tap to switch period`} className="min-h-9 min-w-[76px] rounded-lg border border-brand-200 bg-white px-3 py-2 text-[10px] font-extrabold text-brand-700">{allowanceViewPeriod === 'day' ? 'Day' : allowanceViewPeriod === 'week' ? 'Week' : allowanceViewPeriod === 'month' ? 'Month' : 'Flexible'}</button>
        </div>
        {showBalanceEditor && <div className="mb-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-soft-surface)] p-3">
          <label className="block text-[10px] font-semibold text-[var(--app-muted)]">Set current balance
            <div className="mt-1 flex items-center rounded-[10px] border border-[var(--app-border)] bg-white px-3"><span className="mr-2 text-xs text-[var(--app-muted)]">₱</span><input aria-label="Current balance in pesos" type="number" min="0" step="0.01" inputMode="decimal" placeholder="Current balance" value={currentBalanceInput} onChange={(event) => setCurrentBalanceInput(event.target.value)} className="h-10 w-full min-w-0 bg-transparent text-sm font-bold text-[var(--app-text)] outline-none" /></div>
          </label>
          <div className="mt-2 flex gap-2"><button type="button" onClick={() => void saveBalance()} disabled={!balanceLoaded} className="min-h-9 flex-1 rounded-lg bg-brand-600 px-3 text-[10px] font-bold text-white disabled:opacity-50">Save balance</button><button type="button" onClick={() => { setCurrentBalanceInput((currentBalance / 100).toFixed(2)); setShowBalanceEditor(false); }} className="min-h-9 rounded-lg border border-[var(--app-border)] bg-white px-3 text-[10px] font-semibold text-[var(--app-text)]">Cancel</button></div>
        </div>}
        {showDepositForm && <div className="mb-3 rounded-xl border border-brand-100 bg-brand-50/60 p-3">
          <p className="mb-2 text-[10px] font-bold text-[var(--app-text)]">Add money received</p>
          <label className="flex min-w-0 items-center rounded-[10px] border border-[var(--app-border)] bg-white px-3"><span className="mr-2 text-xs text-[var(--app-muted)]">₱</span><input aria-label="Allowance deposit amount in pesos" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Amount received" value={allowanceDepositAmount} onChange={(event) => setAllowanceDepositAmount(event.target.value)} className="h-10 w-full min-w-0 bg-transparent text-sm font-bold text-[var(--app-text)] outline-none" /></label>
          <div className="mt-2 flex gap-2"><button type="button" onClick={() => void addAllowance()} className="min-h-9 flex-1 rounded-lg bg-brand-600 px-3 text-[10px] font-bold text-white">Add to balance</button><button type="button" onClick={() => setShowDepositForm(false)} className="min-h-9 rounded-lg border border-[var(--app-border)] bg-white px-3 text-[10px] font-semibold text-[var(--app-text)]">Cancel</button></div>
        </div>}
        <div className="grid grid-cols-3 gap-2 rounded-[13px] bg-[var(--app-soft-surface)] p-3">
          <div><p className="text-[9px] text-[var(--app-muted)]">{allowanceViewPeriod === 'flexible' ? 'Added total' : 'Added this period'}</p><p className="mt-1 truncate text-[12px] font-extrabold text-[var(--app-text)]">{formatPesoFromCentavos(allowanceWindow.allowance, true)}</p></div>
          <div><p className="text-[9px] text-[var(--app-muted)]">{allowanceViewPeriod === 'flexible' ? 'Spent total' : `Spent this ${allowanceViewPeriod}`}</p><p className="mt-1 truncate text-[12px] font-extrabold text-[var(--app-text)]">{formatPesoFromCentavos(allowanceWindow.spent, true)}</p></div>
          <div><p className="text-[9px] text-[var(--app-muted)]">Current balance</p><p className={`mt-1 truncate text-[12px] font-extrabold ${currentBalance < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatPesoFromCentavos(allowanceWindow.balance, true)}</p></div>
        </div>
        {allowanceDeposits.length > 0 && <details className="mt-3 rounded-[12px] border border-[var(--app-border)] bg-[var(--app-soft-surface)] px-3 py-2">
          <summary className="cursor-pointer text-[10px] font-bold text-[var(--app-text)]">Money added history ({allowanceDeposits.length})</summary>
          <div className="mt-2 space-y-2">
            {allowanceDeposits.map((deposit) => <div key={deposit.id} className="border-t border-[var(--app-border)] pt-2 text-[10px]">
              {editingDepositId === deposit.id ? <div className="flex items-center gap-2"><label className="flex min-w-0 flex-1 items-center rounded-lg border border-[var(--app-border)] bg-white px-2"><span className="mr-1 text-[9px] text-[var(--app-muted)]">₱</span><input aria-label="Edit allowance deposit amount" type="number" min="0.01" step="0.01" value={editingDepositAmount} onChange={(event) => setEditingDepositAmount(event.target.value)} className="h-8 w-full min-w-0 bg-transparent text-[10px] font-bold text-[var(--app-text)] outline-none" /></label><button type="button" onClick={() => void updateDeposit(deposit)} className="rounded-lg bg-brand-600 px-2 py-2 text-[9px] font-bold text-white">Save</button><button type="button" onClick={() => setEditingDepositId(null)} className="rounded-lg border border-[var(--app-border)] bg-white px-2 py-2 text-[9px] font-semibold text-[var(--app-text)]">Cancel</button></div> : <div className="flex items-center justify-between gap-2"><span className="min-w-0 text-[var(--app-muted)]">{new Date(`${deposit.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · Added allowance</span><span className="shrink-0 font-bold text-[var(--app-text)]">{formatPesoFromCentavos(deposit.amountCentavos, true)}</span><button type="button" onClick={() => { setEditingDepositId(deposit.id); setEditingDepositAmount((deposit.amountCentavos / 100).toFixed(2)); }} className="shrink-0 text-[9px] font-bold text-brand-700">Edit</button><button type="button" onClick={() => void removeDeposit(deposit)} className="shrink-0 text-[9px] font-bold text-rose-600">Delete</button></div>}
            </div>)}
          </div>
        </details>}
      </div>

      </section>

      <section className="mb-5 rounded-[20px] border border-[var(--app-border)] bg-[var(--surface-background)] p-4 shadow-card">
        <div className="mb-3 flex items-start justify-between gap-2"><div className="min-w-0 flex-1"><h2 className="text-[13px] font-bold leading-tight text-[var(--app-text)]">Savings goals</h2><p className="mt-0.5 text-[10px] text-[var(--app-muted)]">Tap a goal to add money. Edit its target anytime.</p><span className="mt-1 inline-block text-[10px] font-bold text-brand-700">{formatPesoFromCentavos(totalSavings, true)} saved</span></div><button type="button" onClick={() => openModal('savings')} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" aria-label="Add savings goal" title="Add savings goal"><PlusCircle className="h-3.5 w-3.5" /></button></div>
        {savingsGoals.length === 0 ? <div className="rounded-[14px] bg-[var(--app-soft-surface)] p-4 text-center"><PiggyBank className="mx-auto mb-2 h-7 w-7 text-brand-600"/><p className="text-[12px] font-bold text-[var(--app-text)]">No savings goals yet</p><p className="mt-1 text-[10px] text-[var(--app-muted)]">Create a goal and track your progress here.</p></div> : <div className="space-y-2.5">{savingsGoals.map((goal) => { const pct = Math.min(100, Math.round(goal.currentCentavos / goal.targetCentavos * 100)); return <div key={goal.id} role="button" tabIndex={0} onClick={() => openModal('savings-contribution', goal.id, 'savings')} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openModal('savings-contribution', goal.id, 'savings'); } }} aria-label={`Add money to ${goal.title} savings goal`} className="rounded-[14px] bg-[var(--app-soft-surface)] p-3 cursor-pointer transition-all active:scale-[0.99] hover:ring-1 hover:ring-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><div className="flex items-center gap-2"><Target className="h-4 w-4 shrink-0 text-brand-600"/><span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[var(--app-text)]">{goal.title}</span><div className="flex shrink-0 items-center gap-1"><button type="button" onClick={(event) => { event.stopPropagation(); openModal('savings-contribution', goal.id, 'savings'); }} aria-label={`Add to ${goal.title}`} title="Add savings" className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white"><PlusCircle className="h-3.5 w-3.5"/></button><button type="button" onClick={(event) => { event.stopPropagation(); openModal('savings', goal.id, 'savings'); }} aria-label={`Edit ${goal.title}`} title="Edit goal" className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--app-border)] bg-white text-[var(--app-muted)] hover:text-brand-600"><Edit className="h-3.5 w-3.5"/></button></div></div><div className="mt-2 flex items-center justify-between text-[10px]"><span className="font-semibold text-[var(--app-text)]">{formatPesoFromCentavos(goal.currentCentavos)} / {formatPesoFromCentavos(goal.targetCentavos)}</span><span className="font-bold text-brand-700">{pct}%</span></div><div className="mt-1 flex items-center justify-between text-[9px] text-[var(--app-muted)]"><span>{goal.currentCentavos >= goal.targetCentavos ? 'Goal reached' : `${formatPesoFromCentavos(goal.targetCentavos - goal.currentCentavos)} left to save`}</span><span>Tap to add</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--app-border)]"><div className="h-full rounded-full bg-brand-600" style={{width:`${pct}%`}}/></div></div>; })}</div>}
      </section>

      <section className="mb-5 rounded-[20px] border border-[#ECE8FA] bg-white p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={isSpendingBudgetExpanded}
            aria-controls="spending-budget-details"
            onClick={() => setIsSpendingBudgetExpanded((expanded) => !expanded)}
            className="flex min-h-10 min-w-0 flex-1 items-center justify-between gap-2 text-left"
          >
            <span className="truncate text-[13px] font-bold text-ink-900">Spending budget</span>
            <svg aria-hidden="true" className={`h-4 w-4 shrink-0 text-brand-700 transition-transform ${isSpendingBudgetExpanded ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd"/></svg>
          </button>
          <div className="shrink-0 rounded-[11px] border border-brand-100 bg-brand-50 px-3 py-2 text-right" aria-live="polite">
            <div className="text-[9px] font-semibold text-brand-700">Overall limit</div>
            <div className="text-[12px] font-extrabold tabular-nums text-brand-800">{formatPesoFromCentavos(overallBudgetLimit, true)}</div>
            <div className="text-[8px] font-medium tabular-nums text-ink-500">{formatPesoFromCentavos(overallBudgetSpent, true)} spent{overallBudgetUsage.remaining === null ? '' : ` · ${formatPesoFromCentavos(overallBudgetUsage.remaining, true)} left`}</div>
          </div>
        </div>
        {isSpendingBudgetExpanded && <div id="spending-budget-details" className="mt-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[10px] text-ink-500">Set a limit for each category. Overall limit is the sum of these category limits.</p>
          <span className="shrink-0 text-right text-[9px] font-semibold text-ink-500">{budgetRange.label}</span>
        </div>
        <label className="mb-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-[12px] border border-[#E8E3F4] bg-[#F8F7FC] px-3">
          <span className="text-[11px] font-semibold text-ink-700">Spending limit period</span>
          <button type="button" onClick={cycleBudgetPeriod} aria-label={`Spending limit period: ${budgetPeriod}. Tap to switch period`} className="min-h-9 min-w-[76px] rounded-lg border border-brand-200 bg-white px-3 py-2 text-right text-[11px] font-bold text-brand-700">{budgetPeriod === 'day' ? 'Day' : budgetPeriod === 'week' ? 'Week' : 'Month'}</button>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {BUDGET_CATEGORIES.filter((category) => category !== 'Overall').map((category) => {
            const spent = spentForBudgetCategory(category);
            const rawLimit = (budgetInputs[category] ?? '').trim();
            const parsedLimit = Number(rawLimit);
            const limit = rawLimit && Number.isFinite(parsedLimit) && parsedLimit > 0
              ? Math.round(parsedLimit * 100)
              : 0;
            const usage = calculateBudgetUsage(spent, limit);
            const remaining = usage.remaining ?? 0;
            const progress = usage.progressPercent;            return (
              <div key={category} className="min-w-0 rounded-[13px] bg-[#F8F7FC] p-2.5">
                <div className="mb-1.5 flex min-h-[28px] items-start justify-between gap-1">
                  <span className="min-w-0 text-[10px] font-bold leading-tight text-ink-900">{EXPENSE_CATEGORIES.find((item) => item.value === category)?.label ?? category}</span>
                  {limit > 0 && <span className={`shrink-0 text-[9px] font-semibold ${remaining < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{remaining < 0 ? 'Over' : 'Left'} {formatPesoFromCentavos(Math.abs(remaining), true)}</span>}
                </div>
                <label className="flex min-w-0 items-center rounded-[9px] border border-[#E8E3F4] bg-white px-2">
                  <span className="mr-1 text-[10px] text-ink-500">₱</span>
                  <input type="number" min="0.01" step="0.01" inputMode="decimal" aria-label={`${category} ${budgetPeriod} budget in pesos`} placeholder="Set limit" value={budgetInputs[category] ?? ''} onChange={(event) => setBudgetInputs((current) => ({ ...current, [category]: event.target.value }))} className="h-9 w-full min-w-0 bg-transparent text-[11px] font-semibold text-ink-900 outline-none" />
                </label>
                <div className="mt-1.5 flex items-center justify-between gap-1 text-[9px] text-ink-500"><span className="truncate">Spent {formatPesoFromCentavos(spent, true)}</span><span className="shrink-0">{limit > 0 ? `${Math.round(progress)}% used` : 'No limit'}</span></div>
                {limit > 0 && <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#E9E5F1]"><div className={`h-full rounded-full ${progress >= 100 ? 'bg-rose-500' : progress >= 80 ? 'bg-amber-500' : 'bg-brand-500'}`} style={{ width: `${progress}%` }} /></div>}
              </div>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void saveAllBudgets()} disabled={savingBudget !== null} className="min-h-10 rounded-[11px] bg-brand-600 px-2 text-[10px] font-bold text-white disabled:opacity-50">{savingBudget === 'all' ? 'Saving…' : 'Save all budgets'}</button>
          <button type="button" onClick={() => void clearAllBudgets()} disabled={savingBudget !== null || (savedBudgets.length === 0 && Object.values(budgetInputs).every((value) => !value.trim()))} className="min-h-10 rounded-[11px] border border-rose-200 bg-rose-50 px-2 text-[10px] font-bold text-rose-700 disabled:opacity-50">{savingBudget === 'clear' ? 'Clearing…' : 'Clear all budgets'}</button>
        </div>
        {budgetHistoryPeriods.length > 0 && <details className="mt-3 rounded-[12px] border border-[#ECE8FA] bg-[#FAF9FD] px-3 py-2">
          <summary className="cursor-pointer text-[10px] font-bold text-ink-700">Previous {budgetPeriod} budgets ({budgetHistoryPeriods.length})</summary>
          <div className="mt-2 space-y-2">
            {budgetHistoryPeriods.map((periodKey) => {
              let range;
              try {
                range = getBudgetPeriodRangeForKey(budgetPeriod, periodKey);
              } catch {
                return null;
              }
              const historicalLimits = budgetHistory.filter((item) => item.periodType === budgetPeriod && item.periodKey === periodKey && item.category !== 'Overall');
              const combinedLimit = historicalLimits.reduce((sum, item) => sum + item.amount, 0);
              const spent = calculatePeriodBudgetSpent(expenses, range.startDate, range.endExclusive, 'Overall');
              return <div key={periodKey} className="flex items-center justify-between gap-2 border-t border-[#ECE8FA] pt-2 text-[10px]">
                <span className="min-w-0 text-ink-500">{range.label}</span>
                <span className="shrink-0 text-right font-semibold text-ink-700">{historicalLimits.length ? `Spent ${formatPesoFromCentavos(spent, true)} / ${formatPesoFromCentavos(combinedLimit, true)} combined` : 'Category limits saved'}</span>
              </div>;
            })}
          </div>
        </details>}
        </div>}
      </section>

      <section className="mb-2 flex justify-end">
        <button type="button" onClick={() => void exportReport()} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-[10px] font-bold text-brand-700">Export CSV</button>
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between"><h2 className="text-[13px] font-bold text-ink-900">Transactions</h2><span className="text-[10px] font-medium text-ink-500">{filteredExpenses.length} {filteredExpenses.length === 1 ? 'record' : 'records'}</span></div>
        {filteredExpenses.length === 0 ? (
          <div className="bg-white rounded-[20px] border border-[#ECE8FA] p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--app-soft-surface)] flex items-center justify-center mx-auto mb-3"><svg className="w-6 h-6 text-brand-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 11h6m-3-6v6M12 3a9 9 0 100 18 9 9 0 000-18z" /></svg></div>
            <h3 className="text-[15px] font-bold text-ink-900">{expenses.length === 0 ? "No expenses yet" : "No expenses in this period"}</h3><p className="text-[13px] text-ink-500 mt-1">{expenses.length === 0 ? "Use the + button above the bottom navigation to record your first expense." : "Choose another period to view your recorded expenses."}</p>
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

    </div>
  );
}