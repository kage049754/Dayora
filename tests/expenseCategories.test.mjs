import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCategorySpending, EXPENSE_CATEGORIES, normalizeExpenseCategory } from '../src/features/wallet/utils/expenseCategories.ts';

test('provides the agreed expense categories including Saving', () => {
  assert.deepEqual(EXPENSE_CATEGORIES.map((item) => item.label), [
    'Food & Drinks', 'Transportation', 'School & Education', 'Bills & Utilities',
    'Shopping', 'Health & Personal Care', 'Entertainment', 'Saving', 'Others',
  ]);
});

test('shows 0 percent for unused categories and allocates 100 percent to actual spending', () => {
  const rows = calculateCategorySpending([
    { category: 'Food & Drinks', amountCentavos: 10000 },
    { category: 'Saving', amountCentavos: 5000 },
  ]);
  assert.equal(rows.find((item) => item.value === 'Food & Drinks')?.percentage, 67);
  assert.equal(rows.find((item) => item.value === 'Saving')?.percentage, 33);
  assert.equal(rows.find((item) => item.value === 'Transport')?.percentage, 0);
  assert.equal(rows.find((item) => item.value === 'Others')?.percentage, 0);
  assert.equal(rows.find((item) => item.value === 'School & Education')?.percentage, 0);
  assert.equal(rows.reduce((sum, item) => sum + item.percentage, 0), 100);
});

test('returns zero percentages when there are no expenses', () => {
  assert.ok(calculateCategorySpending([]).every((item) => item.percentage === 0 && item.amount === 0));
});

test('keeps historical unknown categories safe by grouping them under Others', () => {
  assert.equal(normalizeExpenseCategory('Legacy category'), 'Others');
  const rows = calculateCategorySpending([{ category: 'Transport', amountCentavos: 2000 }]);
  assert.equal(rows.find((item) => item.label === 'Transportation')?.percentage, 100);
});

test('rejects invalid expense amounts instead of corrupting the graph', () => {
  assert.throws(() => calculateCategorySpending([{ category: 'Food & Drinks', amountCentavos: -1 }]));
});
