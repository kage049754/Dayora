export const EXPENSE_CATEGORIES = [
  { value: 'Food & Drinks', label: 'Food & Drinks', color: '#F0B15A' },
  { value: 'Transport', label: 'Transportation', color: '#56B9B5' },
  { value: 'School & Education', label: 'School & Education', color: '#6C8ED9' },
  { value: 'Bills & Utilities', label: 'Bills & Utilities', color: '#E58A74' },
  { value: 'Shopping', label: 'Shopping', color: '#A88AD5' },
  { value: 'Health & Personal Care', label: 'Health & Personal Care', color: '#69A77B' },
  { value: 'Entertainment', label: 'Entertainment', color: '#D77FA9' },
  { value: 'Saving', label: 'Saving', color: '#4F9B78' },
  { value: 'Others', label: 'Others', color: '#8C7AAE' },
] as const;

export type ExpenseCategory = typeof EXPENSE_CATEGORIES[number]['value'];

export function normalizeExpenseCategory(value: string): ExpenseCategory {
  return EXPENSE_CATEGORIES.some((category) => category.value === value)
    ? value as ExpenseCategory
    : 'Others';
}

export interface CategorySpending {
  value: ExpenseCategory;
  label: string;
  color: string;
  amount: number;
  percentage: number;
}

export function calculateCategorySpending(
  expenses: readonly { category: string; amountCentavos: number }[],
): CategorySpending[] {
  const totals = new Map<ExpenseCategory, number>();
  let total = 0;
  for (const expense of expenses) {
    const amount = expense.amountCentavos;
    if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Expense amounts must be non-negative integer centavos.');
    const category = normalizeExpenseCategory(expense.category);
    totals.set(category, (totals.get(category) ?? 0) + amount);
    total += amount;
  }
  const rows = EXPENSE_CATEGORIES.map((category) => ({
    ...category,
    amount: totals.get(category.value) ?? 0,
    percentage: 0,
  }));
  if (total === 0) return rows;
  const exact = rows.map((row) => ({ value: row.value, exact: row.amount / total * 100 }));
  for (const row of rows) row.percentage = Math.floor(exact.find((item) => item.value === row.value)!.exact);
  let remaining = 100 - rows.reduce((sum, row) => sum + row.percentage, 0);
  const byRemainder = exact.slice().sort((a, b) => (b.exact % 1) - (a.exact % 1));
  for (const item of byRemainder) {
    if (remaining <= 0) break;
    const row = rows.find((candidate) => candidate.value === item.value)!;
    if (row.amount > 0) { row.percentage += 1; remaining -= 1; }
  }
  return rows;
}
