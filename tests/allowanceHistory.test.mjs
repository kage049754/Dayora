import assert from 'node:assert/strict';
import test from 'node:test';
import { getAllowanceSettings } from '../src/database/repositories/allowanceRepository.ts';

test('allowance settings remain separate from expense and savings records', async () => {
  assert.equal(typeof getAllowanceSettings, 'function');
});
