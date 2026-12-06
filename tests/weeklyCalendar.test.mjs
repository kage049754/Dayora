import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TIME_GRID_HEIGHT,
  getTimeGridPosition,
  formatCalendarTime,
} from '../src/features/schedule/utils/weeklyCalendar.ts';

test('positions a timed item at the correct hour and duration', () => {
  assert.deepEqual(getTimeGridPosition('09:30', '11:00'), {
    top: 182, height: 78, startLabel: '9:30 AM', endLabel: '11:00 AM',
  });
});

test('clips items that begin before the visible grid', () => {
  assert.deepEqual(getTimeGridPosition('05:30', '07:00'), {
    top: 0, height: 52, startLabel: '6:00 AM', endLabel: '7:00 AM',
  });
});

test('clips items that finish after the visible grid', () => {
  const item = getTimeGridPosition('21:00', '23:00');
  assert.equal(item?.top, 780);
  assert.equal(item?.height, 52);
  assert.equal(item?.endLabel, '10:00 PM');
});

test('uses a one-hour default duration when no end time is provided', () => {
  const item = getTimeGridPosition('13:15');
  assert.equal(item?.top, 377);
  assert.equal(item?.height, 52);
  assert.equal(item?.endLabel, '2:15 PM');
});

test('rejects invalid, reversed and out-of-range time intervals', () => {
  assert.equal(getTimeGridPosition('25:00', '26:00'), null);
  assert.equal(getTimeGridPosition('10:00', '09:00'), null);
  assert.equal(getTimeGridPosition('22:00', '23:00'), null);
  assert.equal(getTimeGridPosition('04:00', '05:00'), null);
});

test('formats 24-hour times for display', () => {
  assert.equal(formatCalendarTime('00:00'), '12:00 AM');
  assert.equal(formatCalendarTime('12:05'), '12:05 PM');
  assert.equal(formatCalendarTime('18:45'), '6:45 PM');
  assert.equal(TIME_GRID_HEIGHT, 832);
});
