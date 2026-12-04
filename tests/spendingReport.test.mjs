import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSpendingReportCsv } from '../src/features/wallet/utils/spendingReport.ts';
const base = {
  period: '2026-12', budgetMonth: '2026-12', generatedAt: '2026-12-04T04:00:00.000Z',
  expenses: [
    { date: '2026-12-02', title: 'Lunch, with drink', category: 'Food & Drinks', amountCentavos: 12550 },
    { date: '2026-12-03', title: 'Bus ride', category: 'Transport', amountCentavos: 4500 },
  ],
  budgets: [{ category: 'Overall', amount: 20000 }, { category: 'Food & Drinks', amount: 15000 }],
};
test('exports totals, category spending, remaining budgets and transactions', () => {
  const csv = buildSpendingReportCsv(base);
  assert.ok(csv.includes('Total spending (PHP),170.50'));
  assert.ok(csv.includes('Overall,170.50,200.00,29.50,85'));
  assert.ok(csv.includes('Food & Drinks,125.50,150.00,24.50,84'));
  assert.ok(csv.includes('2026-12-02,"Lunch, with drink",Food & Drinks,125.50'));
});
test('escapes quotes and embedded line breaks', () => {
  const title = 'He said "hello"' + String.fromCharCode(10) + 'again';
  const csv = buildSpendingReportCsv({ ...base, expenses: [{ date: '2026-12-02', title, category: 'Others', amountCentavos: 100 }] });
  assert.ok(csv.includes('"He said ""hello""' + String.fromCharCode(10) + 'again"'));
});
test('prefixes formula-like descriptions to prevent spreadsheet execution', () => {
  const csv = buildSpendingReportCsv({ ...base, expenses: [{ date: '2026-12-02', title: '=IMPORTDATA("x")', category: 'Others', amountCentavos: 100 }] });
  assert.ok(csv.includes("'=IMPORTDATA("));
});
test('includes custom categories and keeps report and budget periods distinct', () => {
  const csv = buildSpendingReportCsv({ ...base, period: 'This Week', expenses: [{ date: '2026-12-02', title: 'Book', category: 'Education', amountCentavos: 1000 }] });
  assert.ok(csv.includes('Period,This Week'));
  assert.ok(csv.includes('Budget month,2026-12'));
  assert.ok(csv.includes('Education,10.00,,,'));
});
test('creates an empty report safely', () => {
  const csv = buildSpendingReportCsv({ ...base, expenses: [], budgets: [] });
  assert.ok(csv.includes('Total spending (PHP),0.00'));
  assert.ok(csv.includes('Date,Description,Category,Amount (PHP)'));
});
test('rejects invalid centavo amounts', () => {
  assert.throws(() => buildSpendingReportCsv({ ...base, expenses: [{ date: '2026-12-02', title: 'bad', category: 'Others', amountCentavos: 1.5 }] }));
});
