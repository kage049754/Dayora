import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const dashboard = readFileSync(new URL('../src/features/dashboard/pages/DashboardScreen.tsx', import.meta.url), 'utf8');

test('home distinguishes an empty day from a day with no remaining classes or events', () => {
  assert.match(dashboard, /const hasFinishedTodaySchedule = todayItems\.length > 0 && !currentItem && !nextItem/);
  assert.match(dashboard, /No more classes or events today/);
  assert.match(dashboard, /Your scheduled activities for today are finished/);
  assert.match(dashboard, /No classes or events scheduled today/);
  assert.match(dashboard, /Your day is open\. Add a class or event whenever you need to\./);
});
