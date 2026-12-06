import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const sourceRoot = new URL('../src/', import.meta.url);
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function collectSource(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...collectSource(path));
    else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) files.push(path);
  }
  return files;
}

const sourceFiles = collectSource(sourceRoot.pathname);
const source = sourceFiles.map((path) => readFileSync(path, 'utf8')).join('\n');
const connection = readFileSync(new URL('../src/database/connection.ts', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app/App.tsx', import.meta.url), 'utf8');
const backup = readFileSync(new URL('../src/database/backupService.ts', import.meta.url), 'utf8');

test('core application source contains no direct network clients or remote API calls', () => {
  const fetchCalls = [...source.matchAll(/\bfetch\s*\(([^)]*)\)/g)].map((match) => match[1].trim());
  // The only fetch call reads a local Camera/Photo Picker webPath or Capacitor URI.
  assert.equal(fetchCalls.length, 2);
  assert.ok(fetchCalls.some((call) => call === 'source.webPath ?? source.uri!'));
  assert.ok(fetchCalls.some((call) => call.startsWith('Capacitor.convertFileSrc(uri.uri')));
  assert.doesNotMatch(source, /\bfetch\s*\(\s*['"`]https?:\/\//i);
  assert.doesNotMatch(source, /\bXMLHttpRequest\b|\bWebSocket\b|axios\s*\./);
  assert.doesNotMatch(source, /firebase|supabase/i);
  for (const dependency of ['firebase', '@supabase/supabase-js', 'axios']) {
    assert.equal(packageJson.dependencies?.[dependency], undefined);
    assert.equal(packageJson.devDependencies?.[dependency], undefined);
  }
  assert.ok(sourceFiles.some((filePath) => relative(sourceRoot.pathname, filePath).startsWith('features/')));
});

test('planner persistence is backed by the local Capacitor SQLite database', () => {
  assert.match(connection, /const dbName\s*=\s*['"]dayflow_db['"]/);
  assert.match(connection, /CapacitorSQLite/);
  assert.match(app, /await loadFromDatabase\(\)/);
});

test('timetable backup media uses app-private local storage', () => {
  assert.match(backup, /Filesystem\.writeFile/);
  assert.match(backup, /Filesystem\.readFile|readStoredImageAsBase64/);
  assert.match(backup, /directory:\s*Directory\.Data/);
});
