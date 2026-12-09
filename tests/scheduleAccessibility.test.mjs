import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const schedule = readFileSync(new URL('../src/features/schedule/pages/ScheduleScreen.tsx', import.meta.url), 'utf8');

test('schedule agenda actions expose item-specific accessible names', () => {
  assert.match(schedule, /aria-label=\{item\.completed \? \x60Reopen \$\{item\.title\}\x60 : \x60Complete \$\{item\.title\}\x60\}/);
  assert.match(schedule, /aria-label=\{\x60Edit \$\{item\.title\}\x60\}/);
  assert.match(schedule, /aria-label=\{\x60Delete \$\{item\.title\}\x60\}/);
  assert.match(schedule, /aria-label=\{\x60Open class timetable for \$\{item\.title\}\x60\}/);
});

test('agenda date strip and weekly grid expose dates and item context', () => {
  assert.match(schedule, /aria-label=\{\x60Select \$\{d\.full\}.*scheduled items/);
  assert.match(schedule, /aria-label=\{\x60Select \$\{day\.full\}.*\x60\}/);
  assert.match(schedule, /const dayTasks = tasks[\s\S]*const agendaItems = \[\.\.\.dayClasses, \.\.\.dayTasks, \.\.\.dayEvents\]/);
  assert.match(schedule, /const weeklyColumns = weekDays\.map/);
  assert.doesNotMatch(schedule, /const weeklyColumns[\s\S]*?tasks\.map/);
  assert.match(schedule, /const orderedWeeklyColumns = isCurrentWeek/);
  assert.match(schedule, /day\.full === todayStr \? 'Today' : day\.full < todayStr \? 'Passed'/);
  assert.match(schedule, /day\.full < todayStr \? 'opacity-45'/);
  assert.match(schedule, /aria-label=\{\x60Open \$\{item\.kind\} \$\{item\.title\}, \$\{day\.full\}/);
  assert.match(schedule, /loadFromDatabase\(true\)/);
  assert.match(schedule, /sticky left-0 z-20/);
});


test('week grid keeps the time gutter sticky and does not include task indicators or task cards', () => {
  assert.match(schedule, /className="sticky left-0 z-30 border-r/);
  assert.doesNotMatch(schedule, /sticky left-0 z-30 relative/);
  assert.match(schedule, /const dayItemDates = new Set\(\[\.\.\.recurringEventDates, \.\.\.classDates\]/);
  assert.doesNotMatch(schedule, /dayItemDates = new Set\(\[\.\.\.recurringEventDates, \.\.\.classDates, \.\.\.tasks/);
  assert.match(schedule, /const dayTasks = tasks[\s\S]*const agendaItems = \[\.\.\.dayClasses, \.\.\.dayTasks, \.\.\.dayEvents\]/);
});
