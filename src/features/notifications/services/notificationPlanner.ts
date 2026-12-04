import { getOccurrenceDates, type RecurrenceType } from '../../../utils/recurrence.ts';
import { getRotationWeekType, getDefaultRotationAnchorDate, type ClassWeekType } from '../../../utils/rotation.ts';
export interface NotificationTask {
  id: number;
  title: string;
  dueDate: string;
  dueTime?: string;
  completed: boolean;
}
export interface NotificationEvent {
  id: number;
  title: string;
  date: string;
  time: string;
  location?: string;
  recurrenceType?: RecurrenceType;
  recurrenceEndDate?: string;
}
export interface NotificationClass {
  id: number;
  title: string;
  dayOfWeek: number;
  startTime: string;
  room?: string;
  weekType?: ClassWeekType;
}
export type NotificationSchedule =
  | { kind: 'at'; at: Date }
  | { kind: 'weekly'; weekday: number; hour: number; minute: number };
export interface PlannedNotification {
  id: number;
  title: string;
  body: string;
  schedule: NotificationSchedule;
}
type NotificationKind = 'task' | 'event' | 'class';
const ID_BASE: Record<NotificationKind, number> = {
  task: 1_000_000_000,
  event: 1_100_000_000,
  class: 1_200_000_000,
};
const ID_RANGE = 100_000_000;
const MINUTE_MS = 60_000;
function notificationId(kind: NotificationKind, sourceId: number, occurrenceKey?: string): number {
  if (!occurrenceKey) return ID_BASE[kind] + (Math.abs(Math.trunc(sourceId)) % ID_RANGE);
  const value = String(sourceId) + ':' + occurrenceKey;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return ID_BASE[kind] + ((hash >>> 0) % ID_RANGE);
}
function parseLocalDateTime(date: string, time: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dateMatch || !timeMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const result = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (result.getFullYear() !== year || result.getMonth() !== month - 1 || result.getDate() !== day) return null;
  return result;
}
function addOneTimeReminder(
  output: PlannedNotification[],
  kind: 'task' | 'event',
  id: number,
  title: string,
  body: string,
  date: string,
  time: string,
  leadMinutes: number,
  now: Date,
  occurrenceKey?: string,
): void {
  if (!Number.isSafeInteger(id) || id <= 0 || !title.trim()) return;
  const target = parseLocalDateTime(date, time);
  if (!target || target <= now) return;
  const preferred = new Date(target.getTime() - leadMinutes * MINUTE_MS);
  output.push({
    id: notificationId(kind, id, occurrenceKey),
    title,
    body,
    schedule: { kind: 'at', at: preferred > now ? preferred : target },
  });
}
export function buildNotificationPlan(
  tasks: readonly NotificationTask[],
  events: readonly NotificationEvent[],
  classes: readonly NotificationClass[],
  now: Date = new Date(),
  rotationAnchorDate: string = getDefaultRotationAnchorDate(now),
): PlannedNotification[] {
  const output: PlannedNotification[] = [];
  for (const task of tasks) {
    if (task.completed || !task.dueDate) continue;
    addOneTimeReminder(output, 'task', task.id, 'Task due soon', task.title + ' is due soon.',
      task.dueDate, task.dueTime || '09:00', 15, now);
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const horizon = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 31);
  const dateKey = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  for (const event of events) {
    if (!event.time) continue;
    const location = event.location?.trim();
    const dates = getOccurrenceDates(event.date, dateKey(today), dateKey(horizon), event.recurrenceType ?? 'none', event.recurrenceEndDate, 32);
    for (const occurrenceDate of dates) {
      addOneTimeReminder(output, 'event', event.id, 'Upcoming event',
        event.title + ' starts soon.' + (location ? ' Location: ' + location + '.' : ''),
        occurrenceDate, event.time, 10, now, occurrenceDate === event.date ? undefined : occurrenceDate);
    }
  }
  for (const item of classes) {
    if (!Number.isSafeInteger(item.id) || item.id <= 0 || !item.title.trim()
      || !Number.isInteger(item.dayOfWeek) || item.dayOfWeek < 0 || item.dayOfWeek > 6) continue;
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(item.startTime);
    if (!timeMatch) continue;
    const startHour = Number(timeMatch[1]);
    const startMinute = Number(timeMatch[2]);
    if (startHour > 23 || startMinute > 59) continue;
    let reminderMinutes = startHour * 60 + startMinute - 10;
    let reminderDay = item.dayOfWeek;
    if (reminderMinutes < 0) {
      reminderMinutes += 24 * 60;
      reminderDay = (reminderDay + 6) % 7;
    }
    const room = item.room?.trim();
    if (item.weekType && item.weekType !== 'every') {
      const classHorizon = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
      const occurrence = new Date(today.getTime());
      while (occurrence <= classHorizon) {
        if (occurrence.getDay() === item.dayOfWeek && getRotationWeekType(occurrence, rotationAnchorDate) === item.weekType) {
          const occurrenceDate = dateKey(occurrence);
          const target = parseLocalDateTime(occurrenceDate, item.startTime);
          if (target && target > now) {
            const preferred = new Date(target.getTime() - 10 * MINUTE_MS);
            output.push({
              id: notificationId('class', item.id, occurrenceDate),
              title: 'Class starts soon',
              body: item.title + ' starts in 10 minutes.' + (room ? ' Room: ' + room + '.' : ''),
              schedule: { kind: 'at', at: preferred > now ? preferred : target },
            });
          }
        }
        occurrence.setDate(occurrence.getDate() + 1);
      }
    } else {
      output.push({
        id: notificationId('class', item.id),
        title: 'Class starts soon',
        body: item.title + ' starts in 10 minutes.' + (room ? ' Room: ' + room + '.' : ''),
        schedule: { kind: 'weekly', weekday: reminderDay + 1, hour: Math.floor(reminderMinutes / 60), minute: reminderMinutes % 60 },
      });
    }
  }
  return output.sort((a, b) => {
    if (a.schedule.kind === 'weekly' && b.schedule.kind !== 'weekly') return 1;
    if (a.schedule.kind !== 'weekly' && b.schedule.kind === 'weekly') return -1;
    if (a.schedule.kind === 'at' && b.schedule.kind === 'at') return a.schedule.at.getTime() - b.schedule.at.getTime();
    return a.id - b.id;
  });
}
