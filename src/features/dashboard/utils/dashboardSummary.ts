import { calculateBudgetSpent, calculateBudgetUsage, type BudgetExpense } from '../../wallet/utils/budgetCalculations.ts';
import { classMatchesRotationWeek, getRotationWeekType, type ClassWeekType } from '../../../utils/rotation.ts';

export interface DashboardClassInput { title: string; dayOfWeek: number; startTime: string; endTime?: string; room?: string; weekType?: ClassWeekType; }
export interface DashboardTaskInput { dueDate?: string; completed: boolean; }
export interface DashboardSavingsGoalInput { currentCentavos: number; targetCentavos: number; }
export interface DashboardSummaryInput {
  now: Date; classes: readonly DashboardClassInput[]; tasks: readonly DashboardTaskInput[];
  savingsGoals: readonly DashboardSavingsGoalInput[]; expenses: readonly BudgetExpense[];
  rotationAnchorDate: string; overallBudgetLimit: number;
}
export function getLocalDateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function buildDashboardSummary(input: DashboardSummaryInput) {
  const { now, classes, tasks, savingsGoals, expenses, rotationAnchorDate, overallBudgetLimit } = input;
  const today = getLocalDateKey(now), month = today.slice(0, 7);
  const activeWeek = getRotationWeekType(now, rotationAnchorDate);
  const classesToday = classes.filter((item) => item.dayOfWeek === now.getDay() && classMatchesRotationWeek(item.weekType ?? 'every', activeWeek)).slice().sort((a, b) => a.startTime.localeCompare(b.startTime));
  const dueToday = tasks.filter((task) => task.dueDate === today && !task.completed).length;
  const overdueTasks = tasks.filter((task) => Boolean(task.dueDate && task.dueDate < today && !task.completed)).length;
  const todaySpent = expenses.filter((expense) => expense.date === today).reduce((sum, expense) => sum + expense.amountCentavos, 0);
  const monthSpent = calculateBudgetSpent(expenses, month, 'Overall');
  const budgetUsage = calculateBudgetUsage(monthSpent, overallBudgetLimit);
  const savingsCurrent = savingsGoals.reduce((sum, goal) => sum + goal.currentCentavos, 0);
  const savingsTarget = savingsGoals.reduce((sum, goal) => sum + goal.targetCentavos, 0);
  if (![savingsCurrent, savingsTarget].every(Number.isSafeInteger) || savingsCurrent < 0 || savingsTarget < 0) throw new Error('Savings amounts must be non-negative integer centavos.');
  const savingsProgressPercent = savingsTarget > 0 ? Math.min(100, Math.round((savingsCurrent / savingsTarget) * 100)) : 0;
  const currentTime = [String(now.getHours()).padStart(2, '0'), String(now.getMinutes()).padStart(2, '0')].join(':');
  const classBlocks: DashboardClassInput[] = [];
  for (const item of classesToday) {
    const previous = classBlocks[classBlocks.length - 1];
    const sameClass = previous && previous.title === item.title && (previous.room ?? '') === (item.room ?? '') && (previous.weekType ?? 'every') === (item.weekType ?? 'every') && Boolean(previous.endTime) && previous.endTime === item.startTime;
    if (sameClass) classBlocks[classBlocks.length - 1] = { ...previous, endTime: item.endTime ?? previous.endTime };
    else classBlocks.push({ ...item });
  }
  const currentClass = classBlocks.find((item) => item.startTime <= currentTime && Boolean(item.endTime) && item.endTime! > currentTime) ?? null;
  const nextClass = classBlocks.find((item) => item.startTime > currentTime) ?? null;
  const remainingClasses = classBlocks.filter((item) => item.startTime > currentTime);
  return { today, month, activeWeek, classesToday, classBlocks, currentClass, nextClass, remainingClasses, dueToday, overdueTasks, todaySpent, monthSpent, budgetUsage, savingsCurrent, savingsTarget, savingsProgressPercent };
}
