import assert from 'node:assert/strict';
import test from 'node:test';
import { parseBackupFileContent } from '../src/database/backupFileParser.ts';

test('parses a complete JSON backup document', () => {
  const backup = { format: 'dayora-backup', version: 1 };
  assert.deepEqual(parseBackupFileContent(JSON.stringify(backup)), backup);
});

test('reports an empty selected backup clearly', () => {
  assert.throws(
    () => parseBackupFileContent('  \n '),
    /selected backup file is empty.*Create a new backup/i,
  );
});

test('reports truncated or malformed JSON as an incomplete backup', () => {
  assert.throws(
    () => parseBackupFileContent('{"format":"dayora-backup","data":'),
    /incomplete or corrupted.*Create a new backup/i,
  );
});
