import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateBudgetSpent, calculateBudgetUsage } from '../src/features/wallet/utils/budgetCalculations.ts';

const expenses = [
  { date: '2026-12-01', category: 'Food & Drinks', amountCentavos: 12500 },
  { date: '2026-12-02', category: 'Transport', amountCentavos: 4500 },
  { date: '2026-12-15', category: 'Others', amountCentavos: 3000 },
  { date: '2026-11-30', category: 'Food & Drinks', amountCentavos: 9900 },
];

test('calculates total monthly spending without including another month', () => {
  assert.equal(calculateBudgetSpent(expenses, '2026-12', 'Overall'), 20000);
});

test('calculates spending for one category', () => {
  assert.equal(calculateBudgetSpent(expenses, '2026-12', 'Transport'), 4500);
});

test('returns a safe empty budget usage state when no limit is set', () => {
  assert.deepEqual(calculateBudgetUsage(2500, 0), {
    remaining: null,
    progressPercent: 0,
    overBudget: false,
  });
});

test('calculates remaining budget and progress', () => {
  assert.deepEqual(calculateBudgetUsage(7500, 10000), {
    remaining: 2500,
    progressPercent: 75,
    overBudget: false,
  });
});

test('flags overspending and caps the progress display at 100 percent', () => {
  assert.deepEqual(calculateBudgetUsage(12500, 10000), {
    remaining: -2500,
    progressPercent: 100,
    overBudget: true,
  });
});

test('rejects malformed month and non-integer centavo values', () => {
  assert.throws(() => calculateBudgetSpent(expenses, '2026-13', 'Overall'));
  assert.throws(() => calculateBudgetUsage(1.5, 100));
});
