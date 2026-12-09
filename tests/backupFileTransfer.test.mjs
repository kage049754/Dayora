import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKUP_TRANSFER_CHUNK_CHARACTERS, writeBackupInChunks } from '../src/database/backupFileTransfer.ts';

test('writes large backup JSON sequentially in bounded chunks and verifies final byte size', async () => {
  const calls = [];
  const plugin = {
    async start(options) { calls.push(['start', options]); return { sessionId: 'session-1', path: 'dayflow-backup.json' }; },
    async writeChunk(options) { calls.push(['chunk', options.chunk]); },
    async finish(options) { calls.push(['finish', options]); return { uri: 'content://backup', size: new TextEncoder().encode(content).byteLength, sha256: 'verified-hash' }; },
    async cancel(options) { calls.push(['cancel', options]); },
  };
  const content = ('backup-data-😀-'.repeat(9000));
  const saved = await writeBackupInChunks(plugin, 'dayflow-backup.json', content);
  const chunks = calls.filter(([kind]) => kind === 'chunk').map(([, chunk]) => chunk);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= BACKUP_TRANSFER_CHUNK_CHARACTERS));
  assert.equal(chunks.join(''), content);
  assert.equal(calls[0][0], 'start');
  assert.equal(calls.at(-1)[0], 'finish');
  assert.equal(saved.path, 'dayflow-backup.json');
});

test('cancels the native session when a chunk write fails', async () => {
  const calls = [];
  const plugin = {
    async start() { return { sessionId: 'session-2', path: 'backup.json' }; },
    async writeChunk() { throw new Error('bridge write failed'); },
    async finish() { throw new Error('must not finish'); },
    async cancel(options) { calls.push(options.sessionId); },
  };
  await assert.rejects(() => writeBackupInChunks(plugin, 'backup.json', 'some backup'), /bridge write failed/);
  assert.deepEqual(calls, ['session-2']);
});

test('rejects an empty backup before opening the save picker', async () => {
  let started = false;
  const plugin = {
    async start() { started = true; return { sessionId: 'x', path: 'x' }; },
    async writeChunk() {}, async finish() { return { uri: '', size: 0, sha256: '' }; }, async cancel() {},
  };
  await assert.rejects(() => writeBackupInChunks(plugin, 'backup.json', ''), /contains no data/);
  assert.equal(started, false);
});

test('rejects a saved file whose byte count does not match the backup', async () => {
  const plugin = {
    async start() { return { sessionId: 'session-3', path: 'backup.json' }; },
    async writeChunk() {},
    async finish() { return { uri: 'content://backup', size: 1, sha256: 'hash' }; },
    async cancel() {},
  };
  await assert.rejects(() => writeBackupInChunks(plugin, 'backup.json', 'backup-data'), /size verification/);
});

test('streams async JSON segments without joining them into one backup string', async () => {
  const parts = ['{"format":"dayora-backup",', '"version":2,', '"data":{"expenses":[]}}'];
  const received = [];
  const expected = parts.join('');
  const plugin = {
    async start() { return { sessionId: 'stream-session', path: 'stream.json' }; },
    async writeChunk({ chunk }) { received.push(chunk); },
    async finish() { return { uri: 'content://stream', size: new TextEncoder().encode(expected).byteLength, sha256: 'stream-hash' }; },
    async cancel() {},
  };
  async function* segments() { for (const part of parts) yield part; }
  await writeBackupInChunks(plugin, 'stream.json', segments());
  assert.equal(received.join(''), expected);
});

test('cancels the save session if an async generator produces no data', async () => {
  const calls = [];
  const plugin = {
    async start() { calls.push('start'); return { sessionId: 'empty-stream', path: 'empty.json' }; },
    async writeChunk() {},
    async finish() { throw new Error('must not finish'); },
    async cancel() { calls.push('cancel'); },
  };
  async function* emptySegments() {}
  await assert.rejects(() => writeBackupInChunks(plugin, 'empty.json', emptySegments()), /contains no data/);
  assert.deepEqual(calls, ['start', 'cancel']);
});
