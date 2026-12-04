import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNotificationPlan } from '../src/features/notifications/services/notificationPlanner.ts';

const now = new Date(2026, 11, 4, 9, 0, 0);

test('schedules an incomplete task fifteen minutes before its due time', () => {
  const [notification] = buildNotificationPlan([
    { id: 1, title: 'Submit report', dueDate: '2026-12-04', dueTime: '10:00', completed: false },
  ], [], [], now);
  assert.equal(notification.title, 'Task due soon');
  assert.equal(notification.schedule.kind, 'at');
  assert.equal(notification.schedule.at.getHours(), 9);
  assert.equal(notification.schedule.at.getMinutes(), 45);
});

test('uses the due time when the reminder lead time has already passed', () => {
  const [notification] = buildNotificationPlan([
    { id: 2, title: 'Pay bill', dueDate: '2026-12-04', dueTime: '09:05', completed: false },
  ], [], [], now);
  assert.equal(notification.schedule.at.getTime(), new Date(2026, 11, 4, 9, 5).getTime());
});

test('skips completed tasks and tasks with past due times', () => {
  const plan = buildNotificationPlan([
    { id: 3, title: 'Finished', dueDate: '2026-12-04', dueTime: '10:00', completed: true },
    { id: 4, title: 'Past task', dueDate: '2026-12-03', dueTime: '10:00', completed: false },
  ], [], [], now);
  assert.equal(plan.length, 0);
});

test('schedules an event ten minutes before its start and includes location', () => {
  const [notification] = buildNotificationPlan([], [
    { id: 5, title: 'Project meeting', date: '2026-12-04', time: '11:00', location: 'Room 2' },
  ], [], now);
  assert.equal(notification.schedule.at.getHours(), 10);
  assert.equal(notification.schedule.at.getMinutes(), 50);
  assert.match(notification.body, /Room 2/);
});

test('schedules weekly class reminders ten minutes before class start', () => {
  const [notification] = buildNotificationPlan([], [], [
    { id: 6, title: 'Database Systems', dayOfWeek: 1, startTime: '08:00', room: 'Lab 1' },
  ], now);
  assert.deepEqual(notification.schedule, { kind: 'weekly', weekday: 2, hour: 7, minute: 50 });
});

test('moves a class reminder to the previous weekday when start time is shortly after midnight', () => {
  const [notification] = buildNotificationPlan([], [], [
    { id: 7, title: 'Early class', dayOfWeek: 0, startTime: '00:05', room: '' },
  ], now);
  assert.deepEqual(notification.schedule, { kind: 'weekly', weekday: 7, hour: 23, minute: 55 });
});

test('uses separate stable ID ranges for tasks, events and classes', () => {
  const plan = buildNotificationPlan(
    [{ id: 8, title: 'Task', dueDate: '2026-12-04', dueTime: '10:00', completed: false }],
    [{ id: 8, title: 'Event', date: '2026-12-04', time: '11:00' }],
    [{ id: 8, title: 'Class', dayOfWeek: 1, startTime: '12:00' }],
    now,
  );
  assert.equal(new Set(plan.map((item) => item.id)).size, 3);
  assert.ok(plan[0].id >= 1_000_000_000 && plan[0].id < 1_100_000_000);
});


test('recurring events create distinct upcoming reminders through their end date', () => {
  const now = new Date(2026, 11, 1, 8, 0, 0);
  const planned = buildNotificationPlan([], [{ id: 71, title: 'Daily review', date: '2026-12-01', time: '09:00', recurrenceType: 'daily', recurrenceEndDate: '2026-12-03' }], [], now);
  assert.equal(planned.length, 3);
  assert.equal(new Set(planned.map((item) => item.id)).size, 3);
});


test('Week B classes receive dated reminders only on Week B occurrences', () => {
  const start = new Date(2026, 11, 1, 8, 0, 0);
  const plan = buildNotificationPlan([], [], [{ id: 91, title: 'Week B lecture', dayOfWeek: 1, startTime: '09:00', weekType: 'B' }], start, '2026-11-30');
  assert.equal(plan.length, 1);
  assert.equal(plan[0].schedule.kind, 'at');
  assert.equal(plan[0].schedule.at.getTime(), new Date(2026, 11, 7, 8, 50).getTime());
});

test('Week A classes are excluded from Week B dates in the same rotation', () => {
  const start = new Date(2026, 11, 1, 8, 0, 0);
  const plan = buildNotificationPlan([], [], [{ id: 92, title: 'Week A lab', dayOfWeek: 1, startTime: '09:00', weekType: 'A' }], start, '2026-11-30');
  assert.equal(plan.length, 1);
  assert.equal(plan[0].schedule.kind, 'at');
  assert.equal(plan[0].schedule.at.getTime(), new Date(2026, 11, 14, 8, 50).getTime());
});
