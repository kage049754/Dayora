import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const plugin = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/backup/BackupFilePlugin.kt', import.meta.url), 'utf8');
const main = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/MainActivity.java', import.meta.url), 'utf8');
const settings = readFileSync(new URL('../src/features/profile/pages/SettingsScreen.tsx', import.meta.url), 'utf8');

test('registers the native backup file plugin with Capacitor', () => {
  assert.match(main, /registerPlugin\\(BackupFilePlugin\\.class\\)/);
  assert.match(plugin, /@CapacitorPlugin\\(name = "BackupFile"\\)/);
});

test('opens the Android system save picker so users choose the backup destination', () => {
  assert.match(plugin, /Intent\\.ACTION_CREATE_DOCUMENT/);
  assert.match(plugin, /Intent\\.CATEGORY_OPENABLE/);
  assert.match(plugin, /type = "application\\/json"/);
  assert.match(plugin, /Intent\\.EXTRA_TITLE, filename/);
  assert.match(plugin, /startActivityForResult/);
  assert.match(plugin, /openOutputStream\\(uri, "w"\\)/);
});

test('writes to the selected URI and verifies the saved file size', () => {
  const writeIndex = plugin.indexOf('output.write(bytes)');
  const verifyIndex = plugin.indexOf('OpenableColumns.SIZE');
  assert.ok(writeIndex >= 0 && verifyIndex > writeIndex);
  assert.match(plugin, /storedSize >= 0 && storedSize < bytes\\.size/);
});

test('validates filenames and handles cancellation without reporting success', () => {
  assert.match(plugin, /Invalid backup filename/);
  assert.match(plugin, /Backup export was cancelled/);
});

test('Settings uses the native Android writer and reports the chosen filename', () => {
  assert.match(settings, /registerPlugin<BackupFilePlugin>\\('BackupFile'\\)/);
  assert.match(settings, /BackupFile\\.save\\(\\{ filename, content: json \\}\\)/);
  assert.match(settings, /Backup saved: \\{saved\\.path\\}/);
});

test('does not require broad external storage permission', () => {
  const manifest = readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.doesNotMatch(manifest, /WRITE_EXTERNAL_STORAGE/);
  assert.match(plugin, /Intent\\.ACTION_CREATE_DOCUMENT/);
});
