import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('class timetable exposes one add action instead of duplicating the empty-state action', async () => {
  const source = await read('../src/features/schedule/pages/ClassScheduleScreen.tsx');
  assert.equal((source.match(/onClick=\{openNewClass\}/g) ?? []).length, 1);
  assert.match(source, /aria-label=\{\x60Add class to \$\{selectedDayInfo\.label\}\x60\}/);
});

test('adding a class updates the shared store used by the schedule grid', async () => {
  const [store, schedule] = await Promise.all([
    read('../src/store/useDayflowStore.ts'),
    read('../src/features/schedule/pages/ScheduleScreen.tsx'),
  ]);
  assert.match(store, /const created = await createClass\(/);
  assert.match(store, /classSchedule: \[\.\.\.state\.classSchedule, item\]\.sort\(compareClasses\)/);
  assert.match(schedule, /const dayClasses = classSchedule/);
  assert.match(schedule, /const items=\[\.\.\.dayClasses,\.\.\.dayEvents\]/);
  assert.match(schedule, /freeTime:getFreeTimeSlots\(items,visibleStartHour,visibleEndHour\)/);
  assert.doesNotMatch(schedule, /timedTasks/);
  assert.match(schedule, /const weeklyColumns = weekDays\.map/);
  assert.doesNotMatch(schedule, /const weeklyColumns[\s\S]*?tasks\.map/);
  assert.match(schedule, /sticky left-0 z-30 border-r/);
  assert.match(schedule, /loadFromDatabase\(true\)/);
});

test('schedule changes refresh dashboard data, native widget and enabled notifications', async () => {
  const [app, dashboard] = await Promise.all([
    read('../src/app/App.tsx'),
    read('../src/features/dashboard/pages/DashboardScreen.tsx'),
  ]);
  assert.match(app, /syncDayoraNotifications\(tasks, scheduleEvents, classSchedule, rotationAnchorDate\)/);
  assert.match(app, /\[databaseReady, notificationsEnabled, tasks, scheduleEvents, classSchedule, rotationAnchorDate\]/);
  assert.match(app, /syncDayoraWidget\(\{ tasks, classSchedule, expenses, savingsGoals, rotationAnchorDate \}\)/);
  assert.match(app, /\[databaseReady, tasks, classSchedule, expenses, savingsGoals, rotationAnchorDate\]/);
  assert.match(dashboard, /buildDashboardSummary\(\{ now, classes: classSchedule, tasks, savingsGoals, expenses, rotationAnchorDate, overallBudgetLimit \}\)/);
});

test('budget and allowance changes refresh the dashboard and native widget', async () => {
  const [budget, allowance, dashboard, app, widget] = await Promise.all([
    read('../src/database/repositories/periodBudgetRepository.ts'),
    read('../src/database/repositories/allowanceRepository.ts'),
    read('../src/features/dashboard/pages/DashboardScreen.tsx'),
    read('../src/app/App.tsx'),
    read('../src/features/widget/services/widgetService.ts'),
  ]);
  assert.match(budget, /dayora:budget-changed/);
  assert.match(allowance, /dayora:allowance-changed/);
  assert.match(dashboard, /getPeriodBudgets\(financialPeriod, budgetPeriodKey\)/);
  assert.match(dashboard, /getAllowanceSettings\(\)/);
  assert.match(dashboard, /const overallBudgetLimit = periodBudgets\.filter\(\(budget\) => budget\.category !== 'Overall'\)\.reduce/);
  assert.match(dashboard, /const combinedBudgetRemaining = overallBudgetLimit > 0 \? overallBudgetLimit - periodBudgetSpent : null/);
  assert.match(app, /dayora:budget-changed/);
  assert.match(app, /dayora:allowance-changed/);
  assert.match(widget, /getPeriodBudgets\('month', month\)/);
  assert.match(widget, /Allowance left/);
});
