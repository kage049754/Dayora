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
import { occursOnDate } from '@/utils/recurrence';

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
  const { expenses, tasks, scheduleEvents, savingsGoals, activityLog, totalSavings, completedTasks, classSchedule, rotationAnchorDate, profileName } = useDayflowStore();
  const [now, setNow] = useState(() => new Date());
  const [periodBudgets, setPeriodBudgets] = useState<PeriodBudget[]>([]);
  const [allowanceSettings, setAllowanceSettings] = useState<{ amountCentavos: number; frequency: AllowanceFrequency } | null>(null);
  const [financialPeriod, setFinancialPeriod] = useState<BudgetPeriodType>('month');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const budgetPeriodKey = getBudgetPeriodRange(now, financialPeriod).periodKey;

  useEffect(() => {
    let active = true;
    const refreshFinancialSettings = () => {
      Promise.all([getPeriodBudgets(financialPeriod, budgetPeriodKey), getAllowanceSettings()]).then(([budgets, allowance]) => {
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
  }, [budgetPeriodKey, financialPeriod]);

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
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const hour = now.getHours();
  const greeting = hour < 5 || hour >= 21 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const displayName = profileName.trim() || 'there';
  const currentTimeKey = String(hour).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const todayEvents = scheduleEvents.filter((event) => occursOnDate(event.date, summary.today, event.recurrenceType, event.recurrenceEndDate))
    .map((event) => ({ kind: 'event' as const, title: event.title, startTime: event.time, endTime: event.endTime, location: event.location, id: event.id }));
  const todayClasses = summary.classBlocks.map((item, index) => ({ kind: 'class' as const, title: item.title, startTime: item.startTime, endTime: item.endTime, location: item.room, id: index }));
  const todayItems = [...todayClasses, ...todayEvents].filter((item) => Boolean(item.startTime)).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const currentItem = todayItems.find((item) => item.startTime <= currentTimeKey && Boolean(item.endTime) && item.endTime! > currentTimeKey);
  const nextItem = todayItems.find((item) => item.startTime > currentTimeKey);
  const hasFinishedTodaySchedule = todayItems.length > 0 && !currentItem && !nextItem;
  const scheduleStatus = currentItem
    ? "You're in " + (currentItem.kind === 'class' ? 'class' : 'an event') + ' now'
    : nextItem ? "You're free until " + formatTime(nextItem.startTime)
      : hasFinishedTodaySchedule ? "No more classes or events today"
        : 'No classes or events scheduled today';
  const formatActivityDate = (value: string) => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  return (
    <div className="screen-content-natural relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-5 pb-[calc(112px+env(safe-area-inset-bottom))] no-scrollbar">
      <section className="mb-4">
        <h1 className="text-[22px] font-extrabold leading-tight text-ink-900">{greeting}, {displayName}</h1>
        <p className="mt-1 text-[12px] font-medium text-ink-500">{dateLabel} · {scheduleStatus}</p>
      </section>

      <section className="mb-4 overflow-hidden rounded-[22px] border border-[var(--app-border)] bg-[var(--surface-background)] shadow-card">
        <div className="flex items-center justify-between border-b border-[var(--app-border)] px-4 py-3">
          <div><p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-brand-700">Your priority</p><h2 className="mt-0.5 text-[16px] font-extrabold text-[var(--app-text)]">Today's schedule</h2></div>
          <button onClick={() => navigate('/schedule/classes')} className="flex min-h-10 items-center gap-1 rounded-full bg-brand-50 px-3 text-[11px] font-bold text-brand-700">Full schedule <ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
        <div className="p-3.5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--app-muted)]">{todayClasses.length} {todayClasses.length === 1 ? 'class' : 'classes'} · {todayEvents.length} {todayEvents.length === 1 ? 'event' : 'events'}</span>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">{currentItem ? 'Happening now' : nextItem ? 'Coming up' : 'Daily overview'}</span>
          </div>
          {currentItem || nextItem ? (
            <div className={currentItem ? "rounded-[17px] bg-brand-700 p-3.5 text-white" : "rounded-[17px] bg-brand-50 p-3.5"}>
              <p className={currentItem ? "text-[9px] font-extrabold uppercase tracking-[0.14em] text-white/75" : "text-[9px] font-extrabold uppercase tracking-[0.14em] text-brand-700"}>{currentItem ? (currentItem.kind === 'class' ? 'Current class' : 'Current event') : (nextItem?.kind === 'class' ? 'Next class' : 'Next event')}</p>
              <h3 className={currentItem ? "mt-1 text-[19px] font-extrabold leading-tight text-white" : "mt-1 text-[19px] font-extrabold leading-tight text-ink-900"}>{(currentItem ?? nextItem)?.title}</h3>
              <div className={currentItem ? "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-white/90" : "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-ink-600"}>
                <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{formatTime((currentItem ?? nextItem)!.startTime)}{(currentItem ?? nextItem)?.endTime ? ' – ' + formatTime((currentItem ?? nextItem)!.endTime) : ''}</span>
                {(currentItem ?? nextItem)?.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{(currentItem ?? nextItem)?.location}</span>}
              </div>
              {currentItem && nextItem && <p className="mt-3 border-t border-white/20 pt-2 text-[10px] text-white/85">Next: {nextItem.title} · {formatTime(nextItem.startTime)}</p>}
            </div>
          ) : (
            <div className="rounded-[17px] bg-[var(--app-soft-surface)] px-4 py-5 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-brand-600" />
              {hasFinishedTodaySchedule ? (
                <>
                  <p className="mt-2 text-[13px] font-bold text-[var(--app-text)]">No more classes or events today</p>
                  <p className="mt-1 text-[10px] text-[var(--app-muted)]">Your scheduled activities for today are finished. Enjoy the rest of your day!</p>
                  <button onClick={() => navigate('/schedule/classes')} className="mt-3 rounded-full bg-brand-600 px-4 py-2 text-[11px] font-bold text-white">View today's schedule</button>
                </>
              ) : (
                <>
                  <p className="mt-2 text-[13px] font-bold text-[var(--app-text)]">No classes or events scheduled today</p>
                  <p className="mt-1 text-[10px] text-[var(--app-muted)]">Your day is open. Add a class or event whenever you need to.</p>
                  <button onClick={() => navigate('/schedule/classes')} className="mt-3 rounded-full bg-brand-600 px-4 py-2 text-[11px] font-bold text-white">Open schedule</button>
                </>
              )}
            </div>
          )}
          {todayItems.length > 0 && <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-muted)]">Today's classes and events</p>
            <div className="divide-y divide-[var(--app-border)]">
              {todayItems.slice(0, 5).map((item) => <div key={item.kind + '-' + item.id + '-' + item.startTime} className="flex items-center gap-2 py-2">
                <span className="w-[70px] shrink-0 text-[10px] font-bold tabular-nums text-brand-700">{formatTime(item.startTime)}</span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[var(--app-text)]">{item.title}</span>
                <span className="max-w-[90px] truncate text-[9px] font-semibold text-[var(--app-muted)]">{item.kind === 'class' ? 'Class' : 'Event'}</span>
              </div>)}
            </div>
            {todayItems.length > 5 && <p className="pt-1 text-right text-[10px] text-[var(--app-muted)]">+{todayItems.length - 5} more</p>}
          </div>}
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
                  <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-bold text-[var(--app-text)]">{activity.title}</span><span className="mt-0.5 block truncate text-[9px] text-[var(--app-muted)]">{formatActivityDate(activity.createdAt)}{activity.subtitle ? " · " + activity.subtitle : ""}</span></span>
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
