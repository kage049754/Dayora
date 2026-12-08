import assert from 'node:assert/strict';
import test from 'node:test';
import { writeAndVerifyBackupFile } from '../src/database/backupFileWriter.ts';

const json = JSON.stringify({ format: 'dayora-backup', profile: 'Taylee JR', notes: 'class schedule' });

function fakeWriter({ uri = 'file:///Documents/DayFlow/backup.json', size = new TextEncoder().encode(json).byteLength, failStat = false } = {}) {
  const calls = [];
  return {
    calls,
    writer: {
      async writeFile(options) { calls.push(['writeFile', options]); return { uri }; },
      async stat(options) { calls.push(['stat', options]); if (failStat) throw new Error('stat failed'); return { size }; },
    },
  };
}

test('writes backup to Documents and verifies actual UTF-8 byte size', async () => {
  const fake = fakeWriter();
  const path = await writeAndVerifyBackupFile({ writer: fake.writer, path: 'DayFlow/dayflow-backup-2026-12-08.json', data: json, directory: 'DOCUMENTS' });
  assert.equal(path, 'DayFlow/dayflow-backup-2026-12-08.json');
  assert.deepEqual(fake.calls.map(([name]) => name), ['writeFile', 'stat']);
  assert.equal(fake.calls[0][1].recursive, true);
  assert.equal(fake.calls[1][1].path, path);
});

test('rejects a write that returns no file URI', async () => {
  const fake = fakeWriter({ uri: '' });
  await assert.rejects(writeAndVerifyBackupFile({ writer: fake.writer, path: 'DayFlow/backup.json', data: json, directory: 'DOCUMENTS' }), /could not be verified/);
});

test('rejects a truncated backup file', async () => {
  const fake = fakeWriter({ size: 1 });
  await assert.rejects(writeAndVerifyBackupFile({ writer: fake.writer, path: 'DayFlow/backup.json', data: json, directory: 'DOCUMENTS' }), /could not be verified/);
});

test('propagates filesystem stat failures instead of reporting success', async () => {
  const fake = fakeWriter({ failStat: true });
  await assert.rejects(writeAndVerifyBackupFile({ writer: fake.writer, path: 'DayFlow/backup.json', data: json, directory: 'DOCUMENTS' }), /stat failed/);
});
