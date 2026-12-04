import assert from 'node:assert/strict';
import test from 'node:test';
import { classMatchesRotationWeek, getDefaultRotationAnchorDate, getRotationWeekType, isValidDateKey } from '../src/utils/rotation.ts';
test('default rotation anchor is Monday of the current week', () => assert.equal(getDefaultRotationAnchorDate(new Date(2026, 11, 4, 12)), '2026-11-30'));
test('alternating week type follows Monday-based cycles', () => { const anchor='2026-11-30'; assert.equal(getRotationWeekType(new Date(2026,11,30),anchor),'A'); assert.equal(getRotationWeekType(new Date(2026,11,7),anchor),'B'); assert.equal(getRotationWeekType(new Date(2026,11,14),anchor),'A'); assert.equal(getRotationWeekType(new Date(2026,11,21),anchor),'B'); });
test('week parity continues across year boundary', () => { const anchor='2026-12-28'; assert.equal(getRotationWeekType(new Date(2027,0,4),anchor),'B'); assert.equal(getRotationWeekType(new Date(2027,0,11),anchor),'A'); });
test('every-week classes match both cycles', () => { assert.equal(classMatchesRotationWeek('every','A'),true); assert.equal(classMatchesRotationWeek('every','B'),true); assert.equal(classMatchesRotationWeek('A','B'),false); assert.equal(classMatchesRotationWeek('B','B'),true); });
test('date keys reject impossible calendar dates', () => { assert.equal(isValidDateKey('2026-12-04'),true); assert.equal(isValidDateKey('2026-02-30'),false); });
