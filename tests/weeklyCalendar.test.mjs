import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TIME_GRID_HEIGHT,
  getTimeGridPosition,
  formatCalendarTime,
  formatGridHourRange,
} from '../src/features/schedule/utils/weeklyCalendar.ts';

test('positions a timed item at the correct hour and duration', () => {
  assert.deepEqual(getTimeGridPosition('09:30', '11:00', 0, 24), {
    top: 494, height: 78, startLabel: '9:30 AM', endLabel: '11:00 AM',
  });
});

test('shows early morning classes in the full-day grid', () => {
  assert.deepEqual(getTimeGridPosition('05:30', '07:00', 0, 24), {
    top: 286, height: 78, startLabel: '5:30 AM', endLabel: '7:00 AM',
  });
});

test('clips items only when they extend past midnight', () => {
  const item = getTimeGridPosition('21:00', '23:00', 0, 24);
  assert.equal(item?.top, 1092);
  assert.equal(item?.height, 104);
  assert.equal(item?.endLabel, '11:00 PM');
});

test('uses a one-hour default duration when no end time is provided', () => {
  const item = getTimeGridPosition('13:15', undefined, 0, 24);
  assert.equal(item?.top, 689);
  assert.equal(item?.height, 52);
  assert.equal(item?.endLabel, '2:15 PM');
});

test('rejects invalid and reversed time intervals', () => {
  assert.equal(getTimeGridPosition('25:00', '26:00'), null);
  assert.equal(getTimeGridPosition('10:00', '09:00'), null);
  assert.equal(getTimeGridPosition('24:00', '25:00'), null);
  assert.equal(getTimeGridPosition('04:00', '05:00', 0, 24)?.top, 208);
});

test('formats 24-hour times for display', () => {
  assert.equal(formatCalendarTime('00:00'), '12:00 AM');
  assert.equal(formatCalendarTime('12:05'), '12:05 PM');
  assert.equal(formatCalendarTime('18:45'), '6:45 PM');
  assert.equal(TIME_GRID_HEIGHT, 624);
});

test('defaults to a 7 AM–7 PM grid and clips items to custom hours', () => {
  assert.deepEqual(getTimeGridPosition('08:00', '09:00'), {
    top: 52, height: 52, startLabel: '8:00 AM', endLabel: '9:00 AM',
  });
  assert.equal(getTimeGridPosition('06:00', '07:00'), null);
  assert.equal(getTimeGridPosition('06:00', '08:00', 6, 19)?.height, 104);
});

test('formats each weekly grid row as a one-hour interval', () => {
  assert.equal(formatGridHourRange(7), '7AM-8AM');
  assert.equal(formatGridHourRange(11), '11AM-12PM');
  assert.equal(formatGridHourRange(12), '12PM-1PM');
  assert.equal(formatGridHourRange(23), '11PM-12AM');
});
