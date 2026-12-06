import assert from 'node:assert/strict';
import test from 'node:test';
import { stageMediaAndCommit } from '../src/database/restoreMediaTransaction.ts';

test('commits restored records before deleting replaced media', async () => {
  const events = [];
  const staged = await stageMediaAndCommit({
    files: [{ id: 1 }, { id: 2 }],
    oldPaths: ['old/one.jpg', 'old/two.jpg'],
    getKey: (file) => file.id,
    stage: async (file) => { events.push('stage:' + file.id); return 'new/' + file.id + '.jpg'; },
    commit: async (paths) => {
      assert.equal(paths.size, 2);
      events.push('commit');
    },
    remove: async (path) => { events.push('remove:' + path); },
  });

  assert.equal(staged.get(1), 'new/1.jpg');
  assert.deepEqual(events, [
    'stage:1', 'stage:2', 'commit',
    'remove:old/one.jpg', 'remove:old/two.jpg',
  ]);
});

test('keeps old media and removes staged media when the database commit fails', async () => {
  const removed = [];
  const originalError = new Error('simulated SQLite constraint failure');
  await assert.rejects(stageMediaAndCommit({
    files: [{ id: 4 }, { id: 5 }],
    oldPaths: ['old/keep.jpg'],
    getKey: (file) => file.id,
    stage: async (file) => 'staged/' + file.id + '.jpg',
    commit: async () => { throw originalError; },
    remove: async (path) => { removed.push(path); },
  }), (error) => error === originalError);

  assert.deepEqual(removed, ['staged/4.jpg', 'staged/5.jpg']);
  assert.equal(removed.includes('old/keep.jpg'), false);
});

test('removes already staged media when a later file fails to stage', async () => {
  const removed = [];
  await assert.rejects(stageMediaAndCommit({
    files: [{ id: 1 }, { id: 2 }],
    oldPaths: ['old/keep.jpg'],
    getKey: (file) => file.id,
    stage: async (file) => {
      if (file.id === 2) throw new Error('simulated filesystem write failure');
      return 'staged/1.jpg';
    },
    commit: async () => { assert.fail('commit must not run'); },
    remove: async (path) => { removed.push(path); },
  }), /filesystem write failure/);

  assert.deepEqual(removed, ['staged/1.jpg']);
  assert.equal(removed.includes('old/keep.jpg'), false);
});

test('rejects duplicate media identifiers without committing', async () => {
  const removed = [];
  await assert.rejects(stageMediaAndCommit({
    files: [{ id: 7 }, { id: 7 }],
    oldPaths: [],
    getKey: (file) => file.id,
    stage: async (file) => 'staged/' + file.id + '.jpg',
    commit: async () => { assert.fail('commit must not run'); },
    remove: async (path) => { removed.push(path); },
  }), /Duplicate restore media identifier/);

  assert.deepEqual(removed, ['staged/7.jpg']);
});
