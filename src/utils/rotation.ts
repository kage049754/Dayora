export type ClassWeekType = 'every' | 'A' | 'B';
export type RotationWeek = 'A' | 'B';
export function isValidDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
function dateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}
export function getDefaultRotationAnchorDate(now: Date = new Date()): string { return dateKey(mondayOf(now)); }
export function getRotationWeekType(date: Date, anchorDate: string): RotationWeek {
  const parts = anchorDate.split('-').map(Number);
  const anchor = isValidDateKey(anchorDate) ? new Date(parts[0], parts[1] - 1, parts[2]) : mondayOf(date);
  const currentMonday = mondayOf(date), anchorMonday = mondayOf(anchor);
  const dayNumber = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86_400_000;
  const weeks = Math.floor((dayNumber(currentMonday) - dayNumber(anchorMonday)) / 7);
  return ((weeks % 2) + 2) % 2 === 0 ? 'A' : 'B';
}
export function classMatchesRotationWeek(classWeek: ClassWeekType, activeWeek: RotationWeek): boolean { return classWeek === 'every' || classWeek === activeWeek; }
