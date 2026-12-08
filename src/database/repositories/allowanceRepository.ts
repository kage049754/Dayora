import { transaction } from '../connection';
import { getPreference } from './preferenceRepository';

export type AllowanceFrequency = 'daily' | 'weekly' | 'monthly';

export interface AllowanceHistoryEntry {
  amountCentavos: number;
  frequency: AllowanceFrequency;
  changedAt: string;
}

function isFrequency(value: unknown): value is AllowanceFrequency {
  return value === 'daily' || value === 'weekly' || value === 'monthly';
}

export async function getAllowanceHistory(): Promise<AllowanceHistoryEntry[]> {
  const preference = await getPreference('allowance_history_v1');
  if (!preference?.value) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(preference.value); } catch { throw new Error('Allowance history could not be read.'); }
  if (!Array.isArray(parsed)) throw new Error('Allowance history has an invalid format.');
  return parsed.filter((item): item is AllowanceHistoryEntry =>
    item !== null
    && typeof item === 'object'
    && Number.isSafeInteger(item.amountCentavos)
    && item.amountCentavos > 0
    && isFrequency(item.frequency)
    && typeof item.changedAt === 'string'
  ).sort((a, b) => b.changedAt.localeCompare(a.changedAt));
}

export async function saveAllowanceSettings(amountCentavos: number, frequency: AllowanceFrequency): Promise<void> {
  if (!Number.isSafeInteger(amountCentavos) || amountCentavos <= 0 || !isFrequency(frequency)) {
    throw new Error('Enter a valid allowance amount and frequency.');
  }

  const [amountPreference, frequencyPreference, historyPreference] = await Promise.all([
    getPreference('allowance_amount'),
    getPreference('allowance_frequency'),
    getPreference('allowance_history_v1'),
  ]);
  let history: AllowanceHistoryEntry[] = [];
  if (historyPreference?.value) {
    try {
      const parsed: unknown = JSON.parse(historyPreference.value);
      if (Array.isArray(parsed)) {
        history = parsed.filter((item): item is AllowanceHistoryEntry =>
          item !== null
          && typeof item === 'object'
          && Number.isSafeInteger(item.amountCentavos)
          && item.amountCentavos > 0
          && isFrequency(item.frequency)
          && typeof item.changedAt === 'string'
        );
      }
    } catch {
      throw new Error('Allowance history is damaged. Existing settings were not changed.');
    }
  }

  const previousAmount = Number(amountPreference?.value);
  const previousFrequency = frequencyPreference?.value;
  if (Number.isSafeInteger(previousAmount) && previousAmount > 0 && isFrequency(previousFrequency)
      && !history.length) {
    history.push({
      amountCentavos: previousAmount,
      frequency: previousFrequency,
      changedAt: amountPreference?.updated_at ?? new Date().toISOString(),
    });
  }

  const last = history[history.length - 1];
  if (!last || last.amountCentavos !== amountCentavos || last.frequency !== frequency) {
    history.push({ amountCentavos, frequency, changedAt: new Date().toISOString() });
  }

  await transaction([
    { query: "INSERT OR REPLACE INTO application_preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))", params: ['allowance_amount', String(amountCentavos)] },
    { query: "INSERT OR REPLACE INTO application_preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))", params: ['allowance_frequency', frequency] },
    { query: "INSERT OR REPLACE INTO application_preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))", params: ['allowance_history_v1', JSON.stringify(history)] },
  ]);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:allowance-changed'));
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
}

export async function getAllowanceSettings(): Promise<{ amountCentavos: number; frequency: AllowanceFrequency } | null> {
  const [amount, frequency] = await Promise.all([
    getPreference('allowance_amount'),
    getPreference('allowance_frequency'),
  ]);
  const amountCentavos = Number(amount?.value);
  if (!Number.isSafeInteger(amountCentavos) || amountCentavos <= 0 || !isFrequency(frequency?.value)) return null;
  return { amountCentavos, frequency: frequency.value };
}
