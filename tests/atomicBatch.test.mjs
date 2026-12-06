import assert from 'node:assert/strict';
import test from 'node:test';
import { runAtomicBatch } from '../src/database/atomicBatch.ts';

function adapter(events, overrides = {}) {
  return {
    begin: async () => { events.push('begin'); },
    run: async (statement) => { events.push('run:' + statement.query); },
    commit: async () => { events.push('commit'); },
    rollback: async () => { events.push('rollback'); },
    ...overrides,
  };
}

const statements = [
  { query: 'DELETE FROM tasks', params: [] },
  { query: 'INSERT INTO tasks (id) VALUES (?)', params: [1] },
];

test('runs all restore statements between begin and commit', async () => {
  const events = [];
  await runAtomicBatch(statements, adapter(events));
  assert.deepEqual(events, ['begin', 'run:DELETE FROM tasks', 'run:INSERT INTO tasks (id) VALUES (?)', 'commit']);
});

test('rolls back the entire batch when a statement fails', async () => {
  const events = [];
  const failure = new Error('constraint failed');
  await assert.rejects(runAtomicBatch(statements, adapter(events, {
    run: async (statement) => {
      events.push('run:' + statement.query);
      if (statement.query.startsWith('INSERT')) throw failure;
    },
  })), (error) => error === failure);
  assert.deepEqual(events, ['begin', 'run:DELETE FROM tasks', 'run:INSERT INTO tasks (id) VALUES (?)', 'rollback']);
});

test('preserves commit failure when rollback also fails', async () => {
  const events = [];
  const failure = new Error('commit failed');
  await assert.rejects(runAtomicBatch(statements, adapter(events, {
    commit: async () => { events.push('commit'); throw failure; },
    rollback: async () => { events.push('rollback'); throw new Error('rollback failed'); },
  })), (error) => error === failure);
  assert.deepEqual(events, ['begin', 'run:DELETE FROM tasks', 'run:INSERT INTO tasks (id) VALUES (?)', 'commit', 'rollback']);
});

test('does not attempt rollback if opening the transaction fails', async () => {
  const events = [];
  const failure = new Error('begin failed');
  await assert.rejects(runAtomicBatch(statements, adapter(events, {
    begin: async () => { events.push('begin'); throw failure; },
  })), (error) => error === failure);
  assert.deepEqual(events, ['begin']);
});
