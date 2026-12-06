import { formatPeso } from './format';

export function formatActivityAmount(amountPesos: number, qualifier = ''): string {
  const value = formatPeso(amountPesos);
  return qualifier ? `${value} ${qualifier}` : value;
}
