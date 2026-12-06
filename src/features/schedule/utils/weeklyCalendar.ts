export const TIME_GRID_START_HOUR = 6;
export const TIME_GRID_END_HOUR = 22;
export const TIME_GRID_HOUR_HEIGHT = 52;
export const TIME_GRID_HEIGHT = (TIME_GRID_END_HOUR - TIME_GRID_START_HOUR) * TIME_GRID_HOUR_HEIGHT;

function toMinutes(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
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
  const hours = Math.floor(minutes / 60);
  const period = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${period}`;
}

/** Returns a clipped position for a timed item in the 6 AM–10 PM weekly grid. */
export function getTimeGridPosition(startTime: string, endTime?: string): TimeGridPosition | null {
  const start = toMinutes(startTime);
  if (start === null) return null;
  const end = endTime === undefined || endTime === '' ? start + 60 : toMinutes(endTime);
  if (end === null || end <= start) return null;

  const rangeStart = TIME_GRID_START_HOUR * 60;
  const rangeEnd = TIME_GRID_END_HOUR * 60;
  if (start >= rangeEnd || end <= rangeStart) return null;

  const visibleStart = Math.max(start, rangeStart);
  const visibleEnd = Math.min(end, rangeEnd);
  return {
    top: ((visibleStart - rangeStart) / 60) * TIME_GRID_HOUR_HEIGHT,
    height: Math.max(24, ((visibleEnd - visibleStart) / 60) * TIME_GRID_HOUR_HEIGHT),
    startLabel: formatCalendarTime(startTime),
    endLabel: endTime ? formatCalendarTime(endTime) : formatCalendarTime(
      `${String(Math.floor((start + 60) / 60) % 24).padStart(2, '0')}:${String((start + 60) % 60).padStart(2, '0')}`
    ),
  };
}
