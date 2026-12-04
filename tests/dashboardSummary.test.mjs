import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDashboardSummary, getLocalDateKey } from '../src/features/dashboard/utils/dashboardSummary.ts';
const now = new Date(2026, 11, 1, 8, 30);
const base = {
  now, rotationAnchorDate: '2026-11-30',
  classes: [
    { title: 'Week A class', dayOfWeek: 2, startTime: '09:00', weekType: 'A' },
    { title: 'Week B class', dayOfWeek: 2, startTime: '10:00', weekType: 'B' },
    { title: 'Every week class', dayOfWeek: 2, startTime: '11:00', weekType: 'every' },
  ],
  tasks: [{ dueDate: '2026-12-01', completed: false }, { dueDate: '2026-12-01', completed: true }, { dueDate: '2026-11-30', completed: false }],
  savingsGoals: [{ currentCentavos: 7000, targetCentavos: 10000 }],
  expenses: [
    { date: '2026-12-01', category: 'Food & Drinks', amountCentavos: 5000 },
    { date: '2026-12-02', category: 'Transport', amountCentavos: 3000 },
    { date: '2026-11-30', category: 'Others', amountCentavos: 9000 },
  ], overallBudgetLimit: 10000,
};
test('uses local date and month keys',()=>{const s=buildDashboardSummary(base);assert.equal(getLocalDateKey(now),'2026-12-01');assert.equal(s.month,'2026-12');});
test('filters classes by current A/B week',()=>{const s=buildDashboardSummary(base);assert.deepEqual(s.classesToday.map(x=>x.title),['Week A class','Every week class']);assert.equal(s.nextClass?.title,'Week A class');});
test('counts due and overdue incomplete tasks only',()=>{const s=buildDashboardSummary(base);assert.equal(s.dueToday,1);assert.equal(s.overdueTasks,1);});
test('separates today and month spending',()=>{const s=buildDashboardSummary(base);assert.equal(s.todaySpent,5000);assert.equal(s.monthSpent,8000);});
test('calculates budget remaining and savings progress',()=>{const s=buildDashboardSummary(base);assert.equal(s.budgetUsage.remaining,2000);assert.equal(s.savingsProgressPercent,70);});
test('caps savings progress and handles no overall budget',()=>{const s=buildDashboardSummary({...base,overallBudgetLimit:0,savingsGoals:[{currentCentavos:15000,targetCentavos:10000}]});assert.equal(s.budgetUsage.remaining,null);assert.equal(s.savingsProgressPercent,100);});
