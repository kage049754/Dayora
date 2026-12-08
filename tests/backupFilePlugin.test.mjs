import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const plugin = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/backup/BackupFilePlugin.kt', import.meta.url), 'utf8');
const main = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/MainActivity.java', import.meta.url), 'utf8');
const settings = readFileSync(new URL('../src/features/profile/pages/SettingsScreen.tsx', import.meta.url), 'utf8');

test('registers the native backup file plugin with Capacitor', () => {
  assert.match(main, /registerPlugin\(BackupFilePlugin\.class\)/);
  assert.match(plugin, /@CapacitorPlugin\(name = "BackupFile"\)/);
});

test('exports Android backups into the shared Documents/DayFlow folder', () => {
  assert.match(plugin, /MediaStore\.Files\.getContentUri\("external"\)/);
  assert.match(plugin, /Environment\.DIRECTORY_DOCUMENTS \+ "\/DayFlow"/);
  assert.match(plugin, /MediaStore\.MediaColumns\.MIME_TYPE, "application\/json"/);
});

test('writes the complete UTF-8 file before publishing and verifies stored size', () => {
  const writeIndex = plugin.indexOf('output.write(bytes)');
  const publishIndex = plugin.indexOf('contentResolver.update(uri, publish');
  const verifyIndex = plugin.indexOf('MediaStore.MediaColumns.SIZE');
  assert.ok(writeIndex >= 0 && publishIndex > writeIndex && verifyIndex > publishIndex);
  assert.match(plugin, /savedSize < bytes\.size/);
});

test('validates generated backup filenames and removes partial files on failure', () => {
  assert.match(plugin, /FILENAME_PATTERN = Regex\("\^dayflow-backup-/);
  assert.match(plugin, /createdUri\?\.let \{ uri -> context\.contentResolver\.delete\(uri, null, null\) \}/);
});

test('Settings uses the native Android writer and verifies returned file size', () => {
  assert.match(settings, /registerPlugin<BackupFilePlugin>\('BackupFile'\)/);
  assert.match(settings, /BackupFile\.save\(\{ filename, content: json \}\)/);
  assert.match(settings, /saved\.size < expectedBytes/);
});
