import { transaction } from '../connection';
import { getPreference, savePreference } from './preferenceRepository';

export type AllowanceFrequency = 'daily' | 'weekly' | 'monthly' | 'flexible';

export interface AllowanceHistoryEntry {
  amountCentavos: number;
  frequency: AllowanceFrequency;
  changedAt: string;
}

export interface AllowanceDeposit {
  id: string;
  amountCentavos: number;
  date: string;
  createdAt: string;
  updatedAt: string;
}

const ALLOWANCE_DEPOSITS_KEY = 'allowance_deposits_v1';
const CURRENT_BALANCE_KEY = 'wallet_current_balance_v1';

export async function getCurrentBalance(): Promise<number | null> {
  const preference = await getPreference(CURRENT_BALANCE_KEY);
  if (!preference?.value) return null;
  const amount = Number(preference.value);
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Saved balance is invalid.');
  return amount;
}

export async function setCurrentBalance(amountCentavos: number): Promise<void> {
  if (!Number.isSafeInteger(amountCentavos) || amountCentavos < 0) throw new Error('Enter a valid balance amount.');
  await savePreference(CURRENT_BALANCE_KEY, String(amountCentavos));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:allowance-changed'));
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
}

async function adjustCurrentBalance(deltaCentavos: number): Promise<void> {
  const current = await getCurrentBalance();
  await setCurrentBalance(Math.max(0, (current ?? 0) + deltaCentavos));
}

function isFrequency(value: unknown): value is AllowanceFrequency {
  return value === 'daily' || value === 'weekly' || value === 'monthly' || value === 'flexible';
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function validDeposit(item: unknown): item is AllowanceDeposit {
  if (!item || typeof item !== 'object') return false;
  const entry = item as Partial<AllowanceDeposit>;
  return typeof entry.id === 'string'
    && entry.id.length > 0
    && Number.isSafeInteger(entry.amountCentavos)
    && (entry.amountCentavos ?? 0) > 0
    && isDateKey(entry.date)
    && typeof entry.createdAt === 'string'
    && typeof entry.updatedAt === 'string';
}

export async function getAllowanceDeposits(): Promise<AllowanceDeposit[]> {
  const preference = await getPreference(ALLOWANCE_DEPOSITS_KEY);
  if (!preference?.value) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(preference.value); } catch { throw new Error('Allowance deposit history could not be read.'); }
  if (!Array.isArray(parsed)) throw new Error('Allowance deposit history has an invalid format.');
  return parsed.filter(validDeposit).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

async function saveAllowanceDeposits(deposits: AllowanceDeposit[]): Promise<void> {
  const result = await transaction([{
    query: "INSERT OR REPLACE INTO application_preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))",
    params: [ALLOWANCE_DEPOSITS_KEY, JSON.stringify(deposits)],
  }]);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dayora:allowance-changed'));
    window.dispatchEvent(new Event('dayora:widget-refresh'));
  }
  void result;
}

export async function addAllowanceDeposit(amountCentavos: number, date = new Date()): Promise<AllowanceDeposit> {
  if (!Number.isSafeInteger(amountCentavos) || amountCentavos <= 0) throw new Error('Enter an allowance amount greater than ₱0.');
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const now = new Date().toISOString();
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `allowance-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const deposit: AllowanceDeposit = { id, amountCentavos, date: dateKey, createdAt: now, updatedAt: now };
  const deposits = await getAllowanceDeposits();
  await saveAllowanceDeposits([deposit, ...deposits]);
  await adjustCurrentBalance(amountCentavos);
  return deposit;
}

export async function updateAllowanceDeposit(id: string, amountCentavos: number): Promise<void> {
  if (!id || !Number.isSafeInteger(amountCentavos) || amountCentavos <= 0) throw new Error('Enter a valid allowance amount.');
  const deposits = await getAllowanceDeposits();
  if (!deposits.some((deposit) => deposit.id === id)) throw new Error('Allowance entry could not be found.');
  const now = new Date().toISOString();
  const previous = deposits.find((deposit) => deposit.id === id)!;
  await saveAllowanceDeposits(deposits.map((deposit) => deposit.id === id ? { ...deposit, amountCentavos, updatedAt: now } : deposit));
  await adjustCurrentBalance(amountCentavos - previous.amountCentavos);
}

export async function deleteAllowanceDeposit(id: string): Promise<void> {
  const deposits = await getAllowanceDeposits();
  if (!deposits.some((deposit) => deposit.id === id)) return;
  const removed = deposits.find((deposit) => deposit.id === id)!;
  await saveAllowanceDeposits(deposits.filter((deposit) => deposit.id !== id));
  await adjustCurrentBalance(-removed.amountCentavos);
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
    && item.amountCentavos >= 0
    && isFrequency(item.frequency)
    && typeof item.changedAt === 'string'
  ).sort((a, b) => b.changedAt.localeCompare(a.changedAt));
}

export async function saveAllowanceSettings(amountCentavos: number, frequency: AllowanceFrequency): Promise<void> {
  const validAmount = Number.isSafeInteger(amountCentavos) && (frequency === 'flexible' ? amountCentavos >= 0 : amountCentavos > 0);
  if (!validAmount || !isFrequency(frequency)) {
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
          && item.amountCentavos >= 0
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
  if (Number.isSafeInteger(previousAmount) && previousAmount >= 0 && isFrequency(previousFrequency)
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
  if (!Number.isSafeInteger(amountCentavos) || amountCentavos < 0 || !isFrequency(frequency?.value)) return null;
  if (frequency.value !== 'flexible' && amountCentavos === 0) return null;
  return { amountCentavos, frequency: frequency.value };
}
