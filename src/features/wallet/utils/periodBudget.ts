export type BudgetPeriodType = 'day' | 'week' | 'month';

export interface BudgetPeriodRange {
  periodType: BudgetPeriodType;
  periodKey: string;
  startDate: string;
  endExclusive: string;
  label: string;
}

export interface PeriodBudgetExpense {
  date: string;
  category: string;
  amountCentavos: number;
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateKey(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Budget date must use YYYY-MM-DD format.');
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error('Budget date is invalid.');
  }
  return date;
}

function dateLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getBudgetPeriodRangeForKey(periodType: BudgetPeriodType, periodKey: string): BudgetPeriodRange {
  let start: Date;
  if (periodType === 'month') {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) throw new Error('Budget month must use YYYY-MM format.');
    const [year, month] = periodKey.split('-').map(Number);
    start = new Date(year, month - 1, 1);
  } else {
    start = parseDateKey(periodKey);
    if (periodType === 'week' && start.getDay() !== 0) throw new Error('Weekly budget keys must start on Sunday.');
  }

  const end = new Date(start);
  if (periodType === 'day') end.setDate(end.getDate() + 1);
  if (periodType === 'week') end.setDate(end.getDate() + 7);
  if (periodType === 'month') end.setMonth(end.getMonth() + 1);

  const startDate = localDateKey(start);
  const endExclusive = localDateKey(end);
  const label = periodType === 'day'
    ? dateLabel(start)
    : periodType === 'week'
      ? `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return { periodType, periodKey, startDate, endExclusive, label };
}

export function getBudgetPeriodKey(date: Date, periodType: BudgetPeriodType): string {
  return getBudgetPeriodRange(date, periodType).periodKey;
}

export function getBudgetPeriodRange(date: Date, periodType: BudgetPeriodType): BudgetPeriodRange {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (periodType === 'week') start.setDate(start.getDate() - start.getDay());
  if (periodType === 'month') start.setDate(1);
  const periodKey = periodType === 'month'
    ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`
    : localDateKey(start);
  return getBudgetPeriodRangeForKey(periodType, periodKey);
}

export function calculatePeriodBudgetSpent(
  expenses: readonly PeriodBudgetExpense[],
  startDate: string,
  endExclusive: string,
  category: string,
): number {
  parseDateKey(startDate);
  parseDateKey(endExclusive);
  if (endExclusive <= startDate) throw new Error('Budget period end must follow its start.');
  return expenses.reduce((total, expense) => {
    if (expense.date < startDate || expense.date >= endExclusive) return total;
    if (category !== 'Overall' && expense.category !== category) return total;
    if (!Number.isSafeInteger(expense.amountCentavos) || expense.amountCentavos < 0) {
      throw new Error('Expense amounts must be non-negative integer centavos.');
    }
    const next = total + expense.amountCentavos;
    if (!Number.isSafeInteger(next)) throw new Error('Period spending exceeds the safe integer range.');
    return next;
  }, 0);
}


/**
 * Converts a saved allowance into an equivalent amount for the selected reporting period.
 * The configured allowance frequency remains unchanged; only its displayed period changes.
 */
export function calculateAllowanceForPeriod(
  amountCentavos: number,
  configuredPeriod: BudgetPeriodType,
  selectedPeriod: BudgetPeriodType,
  date: Date,
): number {
  if (!Number.isSafeInteger(amountCentavos) || amountCentavos < 0) {
    throw new Error('Allowance must be a non-negative integer amount in centavos.');
  }
  const configuredRange = getBudgetPeriodRange(date, configuredPeriod);
  const selectedRange = getBudgetPeriodRange(date, selectedPeriod);
  const dayLength = (range: BudgetPeriodRange) => {
    const start = new Date(`${range.startDate}T00:00:00`).getTime();
    const end = new Date(`${range.endExclusive}T00:00:00`).getTime();
    return (end - start) / 86400000;
  };
  return Math.round(amountCentavos * dayLength(selectedRange) / dayLength(configuredRange));
}
