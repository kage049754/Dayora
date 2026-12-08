export const TIME_GRID_START_HOUR = 7;
export const TIME_GRID_END_HOUR = 19;
export const TIME_GRID_HOUR_HEIGHT = 52;
export const TIME_GRID_HEIGHT = (TIME_GRID_END_HOUR - TIME_GRID_START_HOUR) * TIME_GRID_HOUR_HEIGHT;

function toMinutes(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const period = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${period}`;
}

export function formatGridHourRange(startHour: number): string {
  const compact = (hour: number) => {
    const normalized = hour % 24;
    return `${normalized % 12 || 12}${normalized < 12 ? 'AM' : 'PM'}`;
  };
  return `${compact(startHour)}-${compact(startHour + 1)}`;
}

export interface TimeGridPosition {
  top: number;
  height: number;
  startLabel: string;
  endLabel: string;
}

export function formatCalendarTime(value: string): string {
  const minutes = toMinutes(value);
  if (minutes === null) return value;
  return formatMinutes(minutes);
}

/** Returns a clipped position for a timed item in the 6 AM–10 PM weekly grid. */
export function getTimeGridPosition(startTime: string, endTime?: string, startHour = TIME_GRID_START_HOUR, endHour = TIME_GRID_END_HOUR): TimeGridPosition | null {
  const start = toMinutes(startTime);
  if (start === null) return null;
  const end = endTime === undefined || endTime === '' ? start + 60 : toMinutes(endTime);
  if (end === null || end <= start) return null;

  const rangeStart = startHour * 60;
  const rangeEnd = endHour * 60;
  if (start >= rangeEnd || end <= rangeStart) return null;

  const visibleStart = Math.max(start, rangeStart);
  const visibleEnd = Math.min(end, rangeEnd);
  return {
    top: ((visibleStart - rangeStart) / 60) * TIME_GRID_HOUR_HEIGHT,
    height: Math.max(24, ((visibleEnd - visibleStart) / 60) * TIME_GRID_HOUR_HEIGHT),
    startLabel: formatMinutes(visibleStart),
    endLabel: formatMinutes(visibleEnd),
  };
}
