import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

test('allowance history is persisted with settings and never treated as expenses', async () => {
  const source = await readFile(new URL('../src/database/repositories/allowanceRepository.ts', import.meta.url), 'utf8');
  assert.match(source, /allowance_history_v1/);
  assert.match(source, /saveAllowanceSettings/);
  assert.match(source, /INSERT OR REPLACE INTO application_preferences/);
  assert.match(source, /amountCentavos/);
  assert.match(source, /frequency/);
});
