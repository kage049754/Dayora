import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const plugin = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/backup/BackupFilePlugin.kt', import.meta.url), 'utf8');
const main = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/MainActivity.java', import.meta.url), 'utf8');
const settings = readFileSync(new URL('../src/features/profile/pages/SettingsScreen.tsx', import.meta.url), 'utf8');

test('registers the native backup file plugin with Capacitor', () => {
  assert.ok(main.includes('registerPlugin(BackupFilePlugin.class)'));
  assert.ok(plugin.includes('@CapacitorPlugin(name = "BackupFile")'));
});

test('opens the Android system save picker so users choose the backup destination', () => {
  for (const expected of ['Intent.ACTION_CREATE_DOCUMENT', 'Intent.CATEGORY_OPENABLE', 'type = "application/json"', 'Intent.EXTRA_TITLE, filename', 'startActivityForResult', 'openOutputStream(uri, "w")']) {
    assert.ok(plugin.includes(expected), 'Missing Android save-picker behavior: ' + expected);
  }
});

test('writes to the selected URI and verifies the saved file size', () => {
  const writeIndex = plugin.indexOf('output.write(bytes)');
  const verifyIndex = plugin.indexOf('OpenableColumns.SIZE');
  assert.ok(writeIndex >= 0 && verifyIndex > writeIndex);
  assert.ok(plugin.includes('storedSize >= 0 && storedSize < bytes.size'));
  assert.ok(plugin.includes('openInputStream(uri)'));
  assert.ok(plugin.includes('savedBytes.contentEquals(bytes)'));
});

test('validates filenames and handles cancellation without reporting success', () => {
  assert.ok(plugin.includes('Invalid backup filename'));
  assert.ok(plugin.includes('Backup export was cancelled'));
});

test('Settings uses the native Android writer and reports the chosen filename', () => {
  assert.ok(settings.includes("registerPlugin<BackupFilePlugin>('BackupFile')"));
  assert.ok(settings.includes('BackupFile.save({ filename, content: json })'));
  assert.ok(settings.includes('Backup saved: ${saved.path}'));
});

test('does not require broad external storage permission', () => {
  const manifest = readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.doesNotMatch(manifest, /WRITE_EXTERNAL_STORAGE/);
  assert.ok(plugin.includes('Intent.ACTION_CREATE_DOCUMENT'));
});
