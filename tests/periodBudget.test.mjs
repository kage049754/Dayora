import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatePeriodBudgetSpent, getBudgetPeriodRange, getBudgetPeriodRangeForKey } from '../src/features/wallet/utils/periodBudget.ts';

const expenses = [
  { date: '2026-12-06', category: 'Food & Drinks', amountCentavos: 1000 },
  { date: '2026-12-07', category: 'Transport', amountCentavos: 2000 },
  { date: '2026-12-08', category: 'Food & Drinks', amountCentavos: 3000 },
  { date: '2026-12-31', category: 'Others', amountCentavos: 4000 },
  { date: '2027-01-01', category: 'Others', amountCentavos: 5000 },
];

test('daily budget range includes only the selected local calendar day', () => {
  const range = getBudgetPeriodRange(new Date(2026, 11, 8, 18), 'day');
  assert.equal(range.periodKey, '2026-12-08');
  assert.equal(range.startDate, '2026-12-08');
  assert.equal(range.endExclusive, '2026-12-09');
  assert.equal(calculatePeriodBudgetSpent(expenses, range.startDate, range.endExclusive, 'Overall'), 3000);
});

test('weekly budget uses Sunday through Saturday and handles month boundaries', () => {
  const range = getBudgetPeriodRange(new Date(2026, 11, 8), 'week');
  assert.equal(range.periodKey, '2026-12-06');
  assert.equal(range.startDate, '2026-12-06');
  assert.equal(range.endExclusive, '2026-12-13');
  assert.equal(calculatePeriodBudgetSpent(expenses, range.startDate, range.endExclusive, 'Overall'), 6000);
});

test('monthly budget covers the full calendar month including leap-safe month rollover', () => {
  const range = getBudgetPeriodRange(new Date(2026, 11, 8), 'month');
  assert.equal(range.periodKey, '2026-12');
  assert.equal(range.startDate, '2026-12-01');
  assert.equal(range.endExclusive, '2027-01-01');
  assert.equal(calculatePeriodBudgetSpent(expenses, range.startDate, range.endExclusive, 'Overall'), 10000);
});

test('category spending excludes unrelated categories and dates outside the period', () => {
  const range = getBudgetPeriodRangeForKey('week', '2026-12-06');
  assert.equal(calculatePeriodBudgetSpent(expenses, range.startDate, range.endExclusive, 'Food & Drinks'), 4000);
});

test('rejects invalid period keys and inverted date ranges', () => {
  assert.throws(() => getBudgetPeriodRangeForKey('month', '2026-13'));
  assert.throws(() => getBudgetPeriodRangeForKey('week', '2026-12-07'));
  assert.throws(() => calculatePeriodBudgetSpent(expenses, '2026-12-09', '2026-12-08', 'Overall'));
});
