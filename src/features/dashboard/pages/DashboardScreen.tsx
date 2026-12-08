import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock3, MapPin } from 'lucide-react';
import { useDayflowStore, type ActivityType } from '@/store/useDayflowStore';
import { formatPesoFromCentavos } from '@/utils/format';
import { getPeriodBudgets, type PeriodBudget } from '@/database/repositories/periodBudgetRepository';
import { getAllowanceSettings, type AllowanceFrequency } from '@/database/repositories/allowanceRepository';
import { calculateAllowanceForPeriod, calculatePeriodBudgetSpent, getBudgetPeriodRange, type BudgetPeriodType } from '@/features/wallet/utils/periodBudget';
import { buildDashboardSummary } from '@/features/dashboard/utils/dashboardSummary';
import { calculateCategorySpending } from '@/features/wallet/utils/expenseCategories';

const activityRoutes: Record<ActivityType, string> = {
  expense: '/wallet',
  savings: '/wallet',
  task: '/tasks',
  schedule: '/schedule',
};
const formatTime = (value?: string) => {
  if (!value) return '';
  const [hoursText, minutes] = value.split(':');
  const hours = Number(hoursText);
  return `${hours % 12 || 12}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`;
};

export default function DashboardScreen() {
  const navigate = useNavigate();
  const { expenses, tasks, savingsGoals, activityLog, totalSavings, completedTasks, classSchedule, rotationAnchorDate } = useDayflowStore();
  const [now, setNow] = useState(() => new Date());
  const [periodBudgets, setPeriodBudgets] = useState<PeriodBudget[]>([]);
  const [allowanceSettings, setAllowanceSettings] = useState<{ amountCentavos: number; frequency: AllowanceFrequency } | null>(null);
  const [financialPeriod, setFinancialPeriod] = useState<BudgetPeriodType>('month');
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    const refreshFinancialSettings = () => {
      Promise.all([getPeriodBudgets(financialPeriod, getBudgetPeriodRange(now, financialPeriod).periodKey), getAllowanceSettings()]).then(([budgets, allowance]) => {
        if (!active) return;
        setPeriodBudgets(budgets);
        setAllowanceSettings(allowance);
      }).catch((error) => console.error('Dashboard financial settings refresh failed:', error));
    };
    refreshFinancialSettings();
    window.addEventListener('dayora:budget-changed', refreshFinancialSettings);
    window.addEventListener('dayora:allowance-changed', refreshFinancialSettings);
    window.addEventListener('focus', refreshFinancialSettings);
    return () => {
      active = false;
      window.removeEventListener('dayora:budget-changed', refreshFinancialSettings);
      window.removeEventListener('dayora:allowance-changed', refreshFinancialSettings);
      window.removeEventListener('focus', refreshFinancialSettings);
    };
  }, [monthKey, financialPeriod, now.toDateString()]);

  const overallBudgetLimit = periodBudgets.filter((budget) => budget.category !== 'Overall').reduce((sum, budget) => sum + budget.amount, 0);
  const configuredAllowancePeriod: BudgetPeriodType | null = allowanceSettings
    ? allowanceSettings.frequency === 'daily' ? 'day' : allowanceSettings.frequency === 'weekly' ? 'week' : 'month'
    : null;
  const financialRange = getBudgetPeriodRange(now, financialPeriod);
  const periodExpenses = expenses.filter((expense) => expense.date >= financialRange.startDate && expense.date < financialRange.endExclusive);
  const periodCategorySpending = calculateCategorySpending(periodExpenses);
  const periodExpenseTotal = periodExpenses.reduce((sum, expense) => sum + expense.amountCentavos, 0);
  const allowanceForPeriod = allowanceSettings && configuredAllowancePeriod ? calculateAllowanceForPeriod(allowanceSettings.amountCentavos, configuredAllowancePeriod, financialPeriod, now) : null;
  const allowanceSpent = calculatePeriodBudgetSpent(expenses, financialRange.startDate, financialRange.endExclusive, 'Overall');
  const allowanceRemaining = allowanceForPeriod === null ? null : allowanceForPeriod - allowanceSpent;
  const cycleFinancialPeriod = () => setFinancialPeriod((period) => period === 'day' ? 'week' : period === 'week' ? 'month' : 'day');
  const periodLabel = financialPeriod === 'day' ? 'Day' : financialPeriod === 'week' ? 'Week' : 'Month';
  const periodBudgetSpent = periodExpenses.reduce((sum, expense) => sum + expense.amountCentavos, 0);
  const combinedBudgetRemaining = overallBudgetLimit > 0 ? overallBudgetLimit - periodBudgetSpent : null;
  const summary = buildDashboardSummary({ now, classes: classSchedule, tasks, savingsGoals, expenses, rotationAnchorDate, overallBudgetLimit });
  const pendingTasks = Math.max(0, tasks.length - completedTasks);
  const classCount = summary.classBlocks.length;
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const greeting = now.getHours() < 12 ? 'Good morning!' : now.getHours() < 18 ? 'Good afternoon!' : 'Good evening!';

  return (
    <div className="screen-content-natural relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))] no-scrollbar">
      <section className="mb-4">
        <h1 className="text-[22px] font-extrabold leading-tight text-ink-900">{greeting}</h1>
        <p className="mt-1 text-[12px] font-medium text-ink-500">{dateLabel} · Your day at a glance</p>
      </section>

      <section className="mb-4 overflow-hidden rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] shadow-card">
        <div className="flex items-center justify-between border-b border-[var(--app-border)] px-4 py-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-brand-700">Your priority</p>
            <h2 className="mt-0.5 text-[16px] font-extrabold text-[var(--app-text)]">Today's schedule</h2>
          </div>
          <button onClick={() => navigate('/schedule/classes')} className="flex min-h-10 items-center gap-1 rounded-full bg-brand-50 px-3 text-[11px] font-bold text-brand-700">Full schedule <ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
        <div className="p-3.5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--app-muted)]">Week {summary.activeWeek} · {classCount} {classCount === 1 ? 'class' : 'classes'}</span>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">{summary.currentClass ? 'In class now' : summary.nextClass ? 'Coming up' : 'Daily overview'}</span>
          </div>

          {summary.currentClass ? (
            <div className="rounded-[17px] bg-brand-700 p-3.5 text-white">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-white/75">Current class</p>
              <h3 className="mt-1 text-[19px] font-extrabold leading-tight">{summary.currentClass.title}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-white/90">
                <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{formatTime(summary.currentClass.startTime)} – {formatTime(summary.currentClass.endTime)}</span>
                {summary.currentClass.room && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{summary.currentClass.room}</span>}
              </div>
              {summary.nextClass && <p className="mt-3 border-t border-white/20 pt-2 text-[10px] text-white/85">Next: {summary.nextClass.title} · {formatTime(summary.nextClass.startTime)}</p>}
            </div>
          ) : summary.nextClass ? (
            <div className="rounded-[17px] bg-brand-50 p-3.5">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-brand-700">Up next</p>
              <h3 className="mt-1 text-[19px] font-extrabold leading-tight text-ink-900">{summary.nextClass.title}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-ink-600">
                <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{formatTime(summary.nextClass.startTime)}{summary.nextClass.endTime ? ` – ${formatTime(summary.nextClass.endTime)}` : ''}</span>
                {summary.nextClass.room && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{summary.nextClass.room}</span>}
              </div>
            </div>
          ) : (
            <div className="rounded-[17px] bg-[var(--app-soft-surface)] px-4 py-5 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-brand-600" />
              <p className="mt-2 text-[13px] font-bold text-[var(--app-text)]">{classCount ? 'You are done with classes today' : 'No classes scheduled today'}</p>
              <p className="mt-1 text-[10px] text-[var(--app-muted)]">{classCount ? 'Use the time for tasks, rest, or personal plans.' : 'Add your timetable to see classes here.'}</p>
              {!classCount && <button onClick={() => navigate('/schedule/classes')} className="mt-3 rounded-full bg-brand-600 px-4 py-2 text-[11px] font-bold text-white">Add your classes</button>}
            </div>
          )}

          {summary.remainingClasses.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-muted)]">{summary.currentClass ? 'Later today' : 'Classes today'}</p>
              <div className="divide-y divide-[var(--app-border)]">
                {summary.remainingClasses.slice(0, 4).map((item, index) => (
                  <div key={`${item.title}-${item.startTime}-${index}`} className="flex items-center gap-2 py-2">
                    <span className="w-[70px] shrink-0 text-[10px] font-bold tabular-nums text-brand-700">{formatTime(item.startTime)}</span>
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[var(--app-text)]">{item.title}</span>
                    <span className="max-w-[90px] truncate text-[10px] text-[var(--app-muted)]">{item.room}</span>
                  </div>
                ))}
              </div>
              {summary.remainingClasses.length > 4 && <p className="pt-1 text-right text-[10px] text-[var(--app-muted)]">+{summary.remainingClasses.length - 4} more classes</p>}
            </div>
          )}
        </div>
      </section>

      <section className="mb-4 rounded-[18px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3.5 shadow-card">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div><p className="text-[10px] font-bold text-[var(--app-muted)]">{financialRange.label}</p><h2 className="text-[13px] font-extrabold text-[var(--app-text)]">Total Expenses</h2></div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={cycleFinancialPeriod} aria-label={`Expense and allowance period: ${periodLabel}. Tap to switch period`} className="min-h-9 min-w-[72px] rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[10px] font-extrabold text-brand-700">{periodLabel}</button>
            <div className="text-right"><p className="text-[16px] font-extrabold tabular-nums text-[var(--app-text)]">{formatPesoFromCentavos(periodExpenseTotal, true)}</p><button type="button" onClick={() => navigate('/wallet')} className="text-[9px] font-semibold text-brand-700">View full report →</button></div>
          </div>
        </div>
        <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-[var(--app-soft-surface)]" aria-label={`${periodLabel} expense category distribution`}>
          {periodCategorySpending.filter((category) => category.amount > 0).map((category) => <span key={category.value} style={{ width: `${category.percentage}%`, backgroundColor: category.color }} />)}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          {periodCategorySpending.filter((category) => category.amount > 0).map((category) => <div key={category.value} className="flex min-w-0 items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
            <span className="min-w-0 flex-1 truncate text-[9px] font-semibold text-[var(--app-muted)]">{category.label}</span>
            <span className="shrink-0 text-[9px] font-extrabold tabular-nums text-[var(--app-text)]">{category.percentage}%</span>
          </div>)}
        </div>
      </section>

      <section className="mb-4 grid grid-cols-2 gap-2.5">
        <button onClick={() => navigate('/tasks')} className="min-w-0 rounded-[17px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3 text-left shadow-card">
          <span className="block text-[10px] font-semibold text-[var(--app-muted)]">Tasks due today</span>
          <span className="mt-1 block text-[19px] font-extrabold tabular-nums text-[var(--app-text)]">{summary.dueToday}</span>
          <span className="mt-0.5 block truncate text-[9px] text-[var(--app-muted)]">{summary.overdueTasks ? `${summary.overdueTasks} overdue` : `${pendingTasks} pending overall`}</span>
        </button>
        <button onClick={() => navigate('/wallet')} className="min-w-0 rounded-[17px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3 text-left shadow-card">
          <span className="block text-[10px] font-semibold text-[var(--app-muted)]">Spent today</span>
          <span className="mt-1 block truncate text-[17px] font-extrabold tabular-nums text-[var(--app-text)]">{formatPesoFromCentavos(summary.todaySpent)}</span>
          <span className="mt-0.5 block text-[9px] text-[var(--app-muted)]">Open Wallet</span>
        </button>
        <button onClick={() => navigate('/wallet')} className="min-w-0 rounded-[17px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3 text-left shadow-card">
          <span className="block text-[10px] font-semibold text-[var(--app-muted)]">{periodLabel} budget left</span>
          <span className={`mt-1 block truncate text-[17px] font-extrabold tabular-nums ${summary.budgetUsage.overBudget ? 'text-rose-600' : 'text-[var(--app-text)]'}`}>{combinedBudgetRemaining === null ? 'No limit' : formatPesoFromCentavos(Math.abs(combinedBudgetRemaining))}</span>
          <span className="mt-0.5 block text-[9px] text-[var(--app-muted)]">{combinedBudgetRemaining === null ? 'Set category limits in Wallet' : combinedBudgetRemaining < 0 ? 'Over budget' : `Remaining this ${financialPeriod}`}</span>
        </button>
        <div className="min-w-0 rounded-[17px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3 text-left shadow-card">
          <button type="button" onClick={cycleFinancialPeriod} className="flex w-full items-center justify-between gap-1 text-left"><span className="block text-[10px] font-semibold text-[var(--app-muted)]">Allowance balance</span><span className="rounded-lg bg-brand-50 px-2 py-1 text-[9px] font-extrabold text-brand-700">{periodLabel}</span></button>
          <button type="button" onClick={() => navigate('/wallet')} className="mt-1 block w-full text-left">
            <span className={`block truncate text-[17px] font-extrabold tabular-nums ${allowanceRemaining !== null && allowanceRemaining < 0 ? 'text-rose-600' : 'text-[var(--app-text)]'}`}>{allowanceRemaining === null ? 'Not set' : formatPesoFromCentavos(allowanceRemaining)}</span>
            <span className="mt-0.5 block truncate text-[9px] text-[var(--app-muted)]">{allowanceSettings ? `Spent: ${formatPesoFromCentavos(allowanceSpent)} · Remaining balance` : 'Set in Wallet'}</span>
          </button>
        </div>
        <button onClick={() => navigate('/wallet')} className="min-w-0 rounded-[17px] border border-[var(--app-border)] bg-[var(--surface-background)] p-3 text-left shadow-card">
          <span className="block text-[10px] font-semibold text-[var(--app-muted)]">Total saved</span>
          <span className="mt-1 block truncate text-[17px] font-extrabold tabular-nums text-[var(--app-text)]">{formatPesoFromCentavos(totalSavings)}</span>
          <span className="mt-0.5 block text-[9px] text-[var(--app-muted)]">{summary.savingsProgressPercent}% of savings target</span>
        </button>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[13px] font-bold text-[var(--app-text)]">Recent activity</h2>
          <span className="text-[10px] text-[var(--app-muted)]">Latest updates</span>
        </div>
        <div className="rounded-[18px] border border-[var(--app-border)] bg-[var(--surface-background)] px-3.5 py-1 shadow-card">
          {activityLog.length === 0 ? (
            <div className="py-7 text-center">
              <p className="text-[13px] font-bold text-[var(--app-text)]">No recent activity</p>
              <p className="mt-1 text-[11px] text-[var(--app-muted)]">Add a class, task, expense, or savings goal to get started.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--app-border)]">
              {activityLog.slice(0, 4).map((activity) => (
                <button key={activity.id} onClick={() => navigate(activityRoutes[activity.type])} className="flex w-full items-center gap-2.5 rounded-lg py-2.5 text-left">
                  <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-bold text-[var(--app-text)]">{activity.title}</span><span className="mt-0.5 block truncate text-[9px] text-[var(--app-muted)]">{activity.subtitle}</span></span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--app-muted)]" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
