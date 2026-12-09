import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ClassScheduleItem, Expense, SavingsGoal, TaskItem } from '@/store/useDayflowStore';
import { getPeriodBudgets } from '@/database/repositories/periodBudgetRepository';
import { getAllowanceSettings } from '@/database/repositories/allowanceRepository';
import { calculatePeriodBudgetSpent, getBudgetPeriodRange, type BudgetPeriodType } from '@/features/wallet/utils/periodBudget';
import { buildDashboardSummary } from '@/features/dashboard/utils/dashboardSummary';
import { formatPesoFromCentavos } from '@/utils/format';

interface DayoraWidgetPlugin {
  updateWidget(options: {
    headline: string;
    classes: string;
    tasks: string;
    finances: string;
    savings: string;
    updatedAt: string;
  }): Promise<void>;
  configureWidget(options: { mode: 'overview' | 'classes' | 'tasks' | 'wallet' | 'savings'; hideMoney: boolean }): Promise<void>;
}

const DayoraWidget = registerPlugin<DayoraWidgetPlugin>('DayoraWidget');

interface WidgetData {
  tasks: readonly TaskItem[];
  classSchedule: readonly ClassScheduleItem[];
  expenses: readonly Expense[];
  savingsGoals: readonly SavingsGoal[];
  rotationAnchorDate: string;
}

export type DayflowWidgetMode = 'overview' | 'classes' | 'tasks' | 'wallet' | 'savings';

/** Refresh the native home-screen widget using the same local summary as the dashboard. */
export async function syncDayoraWidget(data: WidgetData): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  const now = new Date();
  const month = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0')].join('-');
  const [budgets, allowance] = await Promise.all([
    getPeriodBudgets('month', month).catch(() => []),
    getAllowanceSettings().catch(() => null),
  ]);
  const overallBudgetLimit = budgets.find((budget) => budget.category === 'Overall')?.amount ?? 0;
  const summary = buildDashboardSummary({
    now,
    classes: data.classSchedule,
    tasks: data.tasks,
    savingsGoals: data.savingsGoals,
    expenses: data.expenses,
    rotationAnchorDate: data.rotationAnchorDate,
    overallBudgetLimit,
  });

  const headline = summary.currentClass
    ? 'Now: ' + summary.currentClass.title
    : summary.nextClass
      ? 'Next class: ' + summary.nextClass.startTime + ' · ' + summary.nextClass.title
      : summary.classesToday.length + ' classes today · ' + summary.dueToday + ' tasks due';
  const nextClass = summary.currentClass ?? summary.nextClass;
  const classes = nextClass
    ? (summary.currentClass ? 'In class · ' : 'Next · ') + nextClass.startTime + ' ' + nextClass.title + (nextClass.room ? ' · ' + nextClass.room : '')
    : summary.classesToday.length
      ? summary.classesToday.length + ' classes today · No upcoming class'
      : 'No classes scheduled today';
  const tasks = summary.overdueTasks + ' overdue · ' + summary.dueToday + ' due today · '
    + data.tasks.filter((task) => !task.completed).length + ' pending total';
  const budgetLine = summary.budgetUsage.remaining === null
    ? formatPesoFromCentavos(summary.monthSpent) + ' spent this month · No limit set'
    : formatPesoFromCentavos(summary.monthSpent) + ' spent · '
      + formatPesoFromCentavos(Math.max(0, summary.budgetUsage.remaining)) + ' budget left';
  const allowancePeriodType: BudgetPeriodType | null = allowance
    ? allowance.frequency === 'daily' ? 'day' : allowance.frequency === 'weekly' ? 'week' : 'month'
    : null;
  const allowanceRange = allowancePeriodType ? getBudgetPeriodRange(now, allowancePeriodType) : null;
  const allowanceSpent = allowanceRange
    ? calculatePeriodBudgetSpent(data.expenses, allowanceRange.startDate, allowanceRange.endExclusive, 'Overall')
    : 0;
  const finances = allowance
    ? budgetLine + ' · Allowance left ' + formatPesoFromCentavos(allowance.amountCentavos - allowanceSpent)
    : budgetLine;
  const savings = summary.savingsTarget > 0
    ? 'Savings ' + summary.savingsProgressPercent + '% · '
      + formatPesoFromCentavos(summary.savingsCurrent) + ' of '
      + formatPesoFromCentavos(summary.savingsTarget)
    : 'Add a savings goal to track progress';

  await DayoraWidget.updateWidget({
    headline,
    classes,
    tasks,
    finances,
    savings,
    updatedAt: now.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }),
  });
  return true;
}

export async function configureDayflowWidget(mode: DayflowWidgetMode, hideMoney: boolean): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  await DayoraWidget.configureWidget({ mode, hideMoney });
  return true;
}
