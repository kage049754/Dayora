import { executeQuery } from '../connection';

export type BudgetCategory = 'Overall' | 'Food & Drinks' | 'Transport' | 'School & Education' | 'Bills & Utilities' | 'Shopping' | 'Health & Personal Care' | 'Entertainment' | 'Others';

export interface MonthlyBudget {
  id: number;
  month: string;
  category: BudgetCategory;
  amount: number;
  created_at: string;
  updated_at: string;
}

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const CATEGORIES: BudgetCategory[] = ['Overall', 'Food & Drinks', 'Transport', 'School & Education', 'Bills & Utilities', 'Shopping', 'Health & Personal Care', 'Entertainment', 'Others'];

function announceWidgetRefresh(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
}

export async function getMonthlyBudgets(month: string): Promise<MonthlyBudget[]> {
  if (!MONTH_PATTERN.test(month)) throw new Error('Invalid budget month.');
  const result = await executeQuery({
    query: 'SELECT id, month, category, amount, created_at, updated_at FROM monthly_budgets WHERE month = ? ORDER BY CASE category WHEN \'Overall\' THEN 0 WHEN \'Food & Drinks\' THEN 1 WHEN \'Transport\' THEN 2 ELSE 3 END',
    params: [month],
  });
  return (result.results ?? []) as MonthlyBudget[];
}

export async function saveMonthlyBudget(month: string, category: BudgetCategory, amount: number): Promise<void> {
  if (!MONTH_PATTERN.test(month) || !CATEGORIES.includes(category) || !Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Enter a valid month and a budget greater than zero.');
  }
  await executeQuery({
    query: `INSERT INTO monthly_budgets (month, category, amount, created_at, updated_at)
      VALUES (?, ?, ?, datetime('now'), datetime('now'))
      ON CONFLICT(month, category) DO UPDATE SET amount = excluded.amount, updated_at = datetime('now')`,
    params: [month, category, amount],
  });
  announceWidgetRefresh();
}

export async function deleteMonthlyBudget(month: string, category: BudgetCategory): Promise<void> {
  if (!MONTH_PATTERN.test(month) || !CATEGORIES.includes(category)) throw new Error('Invalid budget selection.');
  await executeQuery({
    query: 'DELETE FROM monthly_budgets WHERE month = ? AND category = ?',
    params: [month, category],
  });
  announceWidgetRefresh();
}
