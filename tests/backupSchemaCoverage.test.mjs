import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const schema = readFileSync(new URL('../src/database/initializeDatabase.ts', import.meta.url), 'utf8');
const validation = readFileSync(new URL('../src/database/backupValidation.ts', import.meta.url), 'utf8');
const service = readFileSync(new URL('../src/database/backupService.ts', import.meta.url), 'utf8');

function tableKeys(name) {
  const match = validation.match(new RegExp('export const ' + name + ' = \\{([\\s\\S]*?)\\n\\} as const;'));
  assert.ok(match, 'Backup table allowlist ' + name + ' must exist');
  return [...match[1].matchAll(/^\\s*([A-Za-z_][A-Za-z0-9_]*):/gm)].map((entry) => entry[1]);
}

test('backup allowlists cover every application SQLite table', () => {
  const databaseTables = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS\\s+([a-z_]+)/g)].map((entry) => entry[1]);
  const covered = new Set([...tableKeys('TABLE_COLUMNS_V1'), ...tableKeys('TABLE_COLUMNS_V2')]);
  assert.ok(databaseTables.length > 0, 'Database schema tables must be discoverable');
  assert.deepEqual(databaseTables.filter((table) => !covered.has(table)), []);
});

test('version-2 backup includes preferences, activity history, budgets and timetable media', () => {
  const covered = new Set([...tableKeys('TABLE_COLUMNS_V1'), ...tableKeys('TABLE_COLUMNS_V2')]);
  for (const table of ['application_preferences', 'activity_log', 'monthly_budgets', 'timetable_images', 'timetable_scans', 'timetable_scan_entries']) {
    assert.ok(covered.has(table), 'Backup must include ' + table);
  }
});

test('backup export reads every version-2 table rather than a hard-coded module subset', () => {
  assert.match(service, /Object\\.keys\\(TABLE_COLUMNS_V2\\)/);
  assert.match(service, /tableNames\\.map\\(async \\(name\\) => \\[name, await readTable\\(name\\)\\]/);
  assert.match(service, /media\\.push\\(file\\)/);
});
