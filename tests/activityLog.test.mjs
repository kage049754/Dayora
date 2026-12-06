import assert from 'node:assert/strict';
import test from 'node:test';
import { formatActivityAmount } from '../src/utils/activityFormatting.ts';
import { ACTIVITY_LOG_RETENTION_LIMIT } from '../src/database/activityLogPolicy.ts';
import { TABLE_COLUMNS_V1, TABLE_COLUMNS_V2 } from '../src/database/backupValidation.ts';

test('activity amounts display pesos without centavo rescaling', () => {
  assert.equal(formatActivityAmount(205), '₱205');
  assert.equal(formatActivityAmount(20), '₱20');
});

test('activity amounts support savings context labels', () => {
  assert.equal(formatActivityAmount(1200, 'target'), '₱1,200 target');
  assert.equal(formatActivityAmount(350, 'saved'), '₱350 saved');
});

test('activity history is capped at 500 entries', () => {
  assert.equal(ACTIVITY_LOG_RETENTION_LIMIT, 500);
});

test('activity subtitles are backed up in v2 without changing v1', () => {
  assert.equal(TABLE_COLUMNS_V1.activity_log.includes('subtitle'), false);
  assert.equal(TABLE_COLUMNS_V2.activity_log.includes('subtitle'), true);
});
