export interface BudgetExpense {
  date: string;
  category: string;
  amountCentavos: number;
}

export interface BudgetUsage {
  remaining: number | null;
  progressPercent: number;
  overBudget: boolean;
}

export function calculateBudgetSpent(
  expenses: readonly BudgetExpense[],
  month: string,
  category: string,
): number {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('Budget month must use YYYY-MM format.');
  }

  return expenses.reduce((total, expense) => {
    if (!expense.date.startsWith(month + '-')) return total;
    if (category !== 'Overall' && expense.category !== category) return total;
    if (!Number.isSafeInteger(expense.amountCentavos) || expense.amountCentavos < 0) {
      throw new Error('Expense amounts must be non-negative integer centavos.');
    }
    const next = total + expense.amountCentavos;
    if (!Number.isSafeInteger(next)) throw new Error('Monthly spending total exceeds the safe integer range.');
    return next;
  }, 0);
}

export function calculateBudgetUsage(spent: number, limit: number): BudgetUsage {
  if (!Number.isSafeInteger(spent) || spent < 0 || !Number.isSafeInteger(limit) || limit < 0) {
    throw new Error('Budget values must be non-negative integer centavos.');
  }
  if (limit === 0) return { remaining: null, progressPercent: 0, overBudget: false };
  const remaining = limit - spent;
  return {
    remaining,
    progressPercent: Math.min(100, Math.round((spent / limit) * 100)),
    overBudget: remaining < 0,
  };
}
