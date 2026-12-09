import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const plugin = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/backup/BackupFilePlugin.kt', import.meta.url), 'utf8');
const writer = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/backup/BackupFileDocumentWriter.kt', import.meta.url), 'utf8');
const main = readFileSync(new URL('../android/app/src/main/java/com/dayflow/app/MainActivity.java', import.meta.url), 'utf8');
const settings = readFileSync(new URL('../src/features/profile/pages/SettingsScreen.tsx', import.meta.url), 'utf8');

test('registers the native backup file plugin with Capacitor', () => {
  assert.ok(main.includes('registerPlugin(BackupFilePlugin.class)'));
  assert.ok(plugin.includes('@CapacitorPlugin(name = "BackupFile")'));
});

test('opens the Android system save picker before creating a write session', () => {
  for (const expected of ['Intent.ACTION_CREATE_DOCUMENT', 'Intent.CATEGORY_OPENABLE', 'type = "application/json"', 'Intent.EXTRA_TITLE, filename', 'startActivityForResult']) {
    assert.ok(plugin.includes(expected), 'Missing Android save-picker behavior: ' + expected);
  }
});

test('writes bounded chunks and verifies the completed document by SHA-256', () => {
  for (const expected of ['fun start(call: PluginCall)', 'fun writeChunk(call: PluginCall)', 'fun finish(call: PluginCall)', 'MAX_CHUNK_CHARACTERS = 48 * 1024']) {
    assert.ok(plugin.includes(expected), 'Missing chunked backup protocol: ' + expected);
  }
  for (const expected of ['MessageDigest.getInstance("SHA-256")', 'expectedDigest.contentEquals(verifyDigest.digest())', 'verifiedBytes != bytesWritten', 'OpenableColumns.SIZE', 'openOutputStream(uri, "w")', 'fun writeChunk(chunk: String)', 'fun finish(): VerifiedBackupDocument']) {
    assert.ok(writer.includes(expected), 'Missing native file verification: ' + expected);
  }
  assert.doesNotMatch(plugin, /fun save\\(call: PluginCall\\)|getString\\("content"\\)/);
});

test('validates the exact generated filename and removes incomplete documents', () => {
  assert.ok(plugin.includes('Regex("""^dayflow-backup-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}-[0-9]{2}\\.json$""")'));
  assert.ok(plugin.includes('Invalid backup filename'));
  assert.ok(plugin.includes('Backup export was cancelled'));
  assert.ok(plugin.includes('contentResolver.delete(session.uri, null, null)'));
  assert.ok(plugin.includes('contentResolver.delete(uri, null, null)'));
});

test('Settings uses chunked native export and rejects empty restore files', () => {
  assert.ok(settings.includes("registerPlugin<BackupFilePlugin>('BackupFile')"));
  assert.ok(settings.includes('writeBackupInChunks(BackupFile, filename, createBackupJsonChunks())'));
  assert.ok(settings.includes('file.size === 0'));
  assert.ok(settings.includes('Backup saved and verified: ${saved.path}'));
});

test('does not require broad external storage permission', () => {
  const manifest = readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.doesNotMatch(manifest, /WRITE_EXTERNAL_STORAGE/);
  assert.ok(plugin.includes('Intent.ACTION_CREATE_DOCUMENT'));
});
