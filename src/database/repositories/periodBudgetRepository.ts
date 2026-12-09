import { executeQuery } from '../connection';
import { getPreference, savePreference } from './preferenceRepository';
import { deleteMonthlyBudget, getMonthlyBudgets, saveMonthlyBudget, type BudgetCategory } from './monthlyBudgetRepository';
import type { BudgetPeriodType } from '@/features/wallet/utils/periodBudget';

export interface PeriodBudget {
  periodType: BudgetPeriodType;
  periodKey: string;
  category: BudgetCategory;
  amount: number;
  updatedAt: string;
}

const STORAGE_KEY = 'period_budgets_v1';
const CATEGORIES: BudgetCategory[] = ['Food & Drinks', 'Transport', 'School & Education', 'Bills & Utilities', 'Shopping', 'Health & Personal Care', 'Entertainment', 'Others'];

function isValidPeriodKey(periodType: BudgetPeriodType, periodKey: string): boolean {
  if (periodType === 'month') return /^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(periodKey)) return false;
  const [year, month, day] = periodKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return false;
  return periodType !== 'week' || date.getDay() === 0;
}

async function readAllBudgets(): Promise<PeriodBudget[]> {
  const preference = await getPreference(STORAGE_KEY);
  if (!preference?.value) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(preference.value); } catch { throw new Error('Saved budget history is damaged and was not changed.'); }
  if (!Array.isArray(parsed)) throw new Error('Saved budget history has an invalid format.');
  return parsed.filter((item): item is PeriodBudget =>
    item !== null
    && typeof item === 'object'
    && (item.periodType === 'day' || item.periodType === 'week' || item.periodType === 'month')
    && typeof item.periodKey === 'string'
    && isValidPeriodKey(item.periodType, item.periodKey)
    && CATEGORIES.includes(item.category)
    && Number.isSafeInteger(item.amount)
    && item.amount > 0
    && typeof item.updatedAt === 'string'
  );
}

export async function getPeriodBudgets(periodType: BudgetPeriodType, periodKey: string): Promise<PeriodBudget[]> {
  if (!isValidPeriodKey(periodType, periodKey)) throw new Error('Invalid budget period.');
  const all = await readAllBudgets();
  const saved = all.filter((item) => item.periodType === periodType && item.periodKey === periodKey);

  // Merge any older monthly-only records category-by-category so saving one
  // modern period limit cannot hide the other limits from an older install.
  if (periodType === 'month') {
    const legacy = await getMonthlyBudgets(periodKey);
    for (const item of legacy) {
      if (item.category === 'Overall') continue;
      if (!saved.some((existing) => existing.category === item.category)) {
        saved.push({
          periodType: 'month',
          periodKey,
          category: item.category,
          amount: item.amount,
          updatedAt: item.updated_at,
        });
      }
    }
  }
  return saved.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
}

export async function savePeriodBudget(
  periodType: BudgetPeriodType,
  periodKey: string,
  category: BudgetCategory,
  amount: number,
): Promise<void> {
  if (!isValidPeriodKey(periodType, periodKey) || !CATEGORIES.includes(category) || !Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Enter a valid period and a budget greater than zero.');
  }
  const all = await readAllBudgets();
  if (periodType === 'month') {
    const legacy = await getMonthlyBudgets(periodKey);
    for (const item of legacy) {
      if (!all.some((existing) => existing.periodType === 'month' && existing.periodKey === periodKey && existing.category === item.category)) {
        all.push({ periodType: 'month', periodKey, category: item.category, amount: item.amount, updatedAt: item.updated_at });
      }
    }
  }
  const updatedAt = new Date().toISOString();
  const next: PeriodBudget = { periodType, periodKey, category, amount, updatedAt };
  const remaining = all.filter((item) => !(item.periodType === periodType && item.periodKey === periodKey && item.category === category));
  remaining.push(next);

  if (periodType === 'month') await saveMonthlyBudget(periodKey, category, amount);
  const saved = await savePreference(STORAGE_KEY, JSON.stringify(remaining));
  if (!saved) throw new Error('Budget history could not be saved.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:budget-changed'));
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
}

export async function clearPeriodBudget(periodType: BudgetPeriodType, periodKey: string, category: BudgetCategory): Promise<void> {
  if (!isValidPeriodKey(periodType, periodKey) || !CATEGORIES.includes(category)) throw new Error('Invalid budget selection.');
  const all = await readAllBudgets();
  const remaining = all.filter((item) => !(item.periodType === periodType && item.periodKey === periodKey && item.category === category));
  const saved = await savePreference(STORAGE_KEY, JSON.stringify(remaining));
  if (!saved) throw new Error('Budget could not be deleted.');
  if (periodType === 'month') await deleteMonthlyBudget(periodKey, category);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:budget-changed'));
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
}

export async function clearPeriodBudgets(periodType: BudgetPeriodType, periodKey: string): Promise<void> {
  if (!isValidPeriodKey(periodType, periodKey)) throw new Error('Invalid budget period.');
  const all = await readAllBudgets();
  const remaining = all.filter((item) => !(item.periodType === periodType && item.periodKey === periodKey));
  const saved = await savePreference(STORAGE_KEY, JSON.stringify(remaining));
  if (!saved) throw new Error('Budgets could not be cleared.');
  if (periodType === 'month') {
    await Promise.all(CATEGORIES.map((category) => deleteMonthlyBudget(periodKey, category)));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:budget-changed'));
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
}

export async function getPeriodBudgetHistory(periodType: BudgetPeriodType): Promise<PeriodBudget[]> {
  const all = await readAllBudgets();
  const matching = all.filter((item) => item.periodType === periodType && item.category !== 'Overall');
  if (periodType === 'month') {
    const legacy = await executeQuery({
      query: 'SELECT month, category, amount, updated_at FROM monthly_budgets ORDER BY month DESC',
      params: [],
    });
    for (const row of (legacy.results ?? []) as Array<{ month: string; category: BudgetCategory; amount: number; updated_at: string }>) {
      if (row.category === 'Overall') continue;
      if (!matching.some((item) => item.periodKey === row.month && item.category === row.category)) {
        matching.push({ periodType: 'month', periodKey: row.month, category: row.category, amount: row.amount, updatedAt: row.updated_at });
      }
    }
  }
  return matching.sort((a, b) => b.periodKey.localeCompare(a.periodKey) || CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
}
