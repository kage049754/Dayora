export interface SpendingReportExpense { date: string; title: string; category: string; amountCentavos: number; }
export interface SpendingReportBudget { category: string; amount: number; }
export interface SpendingReportInput {
  period: string; budgetMonth: string; expenses: readonly SpendingReportExpense[];
  budgets: readonly SpendingReportBudget[]; generatedAt: string;
}
function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && [61, 43, 45, 64, 9, 13].includes(text.charCodeAt(0))) text = "'" + text;
  const quote = text.includes(',') || text.includes('"') || text.includes(String.fromCharCode(10)) || text.includes(String.fromCharCode(13));
  return quote ? '"' + text.replace(/"/g, '""') + '"' : text;
}
function peso(amountCentavos: number): string { return (amountCentavos / 100).toFixed(2); }
export function buildSpendingReportCsv(input: SpendingReportInput): string {
  for (const expense of input.expenses) {
    if (!Number.isSafeInteger(expense.amountCentavos) || expense.amountCentavos < 0) throw new Error('Report amounts must be non-negative integer centavos.');
  }
  const total = input.expenses.reduce((sum, expense) => sum + expense.amountCentavos, 0);
  const categories = Array.from(new Set(['Food & Drinks', 'Transport', 'Others',
    ...input.expenses.map((expense) => expense.category),
    ...input.budgets.map((budget) => budget.category).filter((category) => category !== 'Overall')]));
  const budgetFor = (category: string) => input.budgets.find((budget) => budget.category === category)?.amount;
  const spentFor = (category: string) => category === 'Overall' ? total
    : input.expenses.filter((expense) => expense.category === category).reduce((sum, expense) => sum + expense.amountCentavos, 0);
  const rows: Array<Array<string | number>> = [
    ['Dayora Spending Report'], ['Period', input.period], ['Budget month', input.budgetMonth],
    ['Generated at', input.generatedAt], ['Total spending (PHP)', peso(total)], [],
    ['Category', 'Spent (PHP)', 'Budget (PHP)', 'Remaining (PHP)', 'Used (%)'],
  ];
  for (const category of ['Overall', ...categories]) {
    const spent = spentFor(category);
    const budget = budgetFor(category);
    rows.push([category, peso(spent), budget === undefined ? '' : peso(budget),
      budget === undefined ? '' : peso(budget - spent),
      budget === undefined || budget <= 0 ? '' : String(Math.round(spent / budget * 100))]);
  }
  rows.push([], ['Transactions'], ['Date', 'Description', 'Category', 'Amount (PHP)']);
  for (const expense of input.expenses) rows.push([expense.date, expense.title, expense.category, peso(expense.amountCentavos)]);
  return rows.map((row) => row.map(csvCell).join(',')).join(String.fromCharCode(13, 10));
}
