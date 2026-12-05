import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ClassScheduleItem, Expense, SavingsGoal, TaskItem } from '@/store/useDayflowStore';
import { getMonthlyBudgets } from '@/database/repositories/monthlyBudgetRepository';
import { buildDashboardSummary } from '@/features/dashboard/utils/dashboardSummary';
import { formatPesoFromCentavos } from '@/utils/format';

interface DayoraWidgetPlugin {
  updateWidget(options: {
    headline: string;
    finances: string;
    savings: string;
    updatedAt: string;
  }): Promise<void>;
}

const DayoraWidget = registerPlugin<DayoraWidgetPlugin>('DayoraWidget');

interface WidgetData {
  tasks: readonly TaskItem[];
  classSchedule: readonly ClassScheduleItem[];
  expenses: readonly Expense[];
  savingsGoals: readonly SavingsGoal[];
  rotationAnchorDate: string;
}

/** Refresh the native home-screen widget using the same local summary as the dashboard. */
export async function syncDayoraWidget(data: WidgetData): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  const now = new Date();
  const month = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0')].join('-');
  const budgets = await getMonthlyBudgets(month).catch(() => []);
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

  const headline = summary.nextClass
    ? 'Next: ' + summary.nextClass.startTime + ' · ' + summary.nextClass.title
    : summary.classesToday.length + ' classes today · ' + summary.dueToday + ' tasks due';
  const finances = summary.budgetUsage.remaining === null
    ? formatPesoFromCentavos(summary.monthSpent) + ' spent this month · No limit set'
    : formatPesoFromCentavos(summary.monthSpent) + ' spent · '
      + formatPesoFromCentavos(Math.max(0, summary.budgetUsage.remaining)) + ' left';
  const savings = summary.savingsTarget > 0
    ? 'Savings ' + summary.savingsProgressPercent + '% · '
      + formatPesoFromCentavos(summary.savingsCurrent) + ' of '
      + formatPesoFromCentavos(summary.savingsTarget)
    : 'Add a savings goal to track progress';

  await DayoraWidget.updateWidget({
    headline,
    finances,
    savings,
    updatedAt: now.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }),
  });
  return true;
}
