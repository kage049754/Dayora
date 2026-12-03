import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKUP_FORMAT, validateBackup } from '../src/database/backupValidation.ts';

const coreData = {
  expenses: [],
  savings_goals: [],
  tasks: [],
  schedule_activities: [],
  class_schedule: [],
  application_preferences: [],
  activity_log: [],
};

const base = {
  format: BACKUP_FORMAT,
  app: 'Dayora',
  exportedAt: '2026-12-04T00:00:00.000Z',
};

function versionOne(overrides = {}) {
  return { ...base, version: 1, data: structuredClone(coreData), ...overrides };
}

function versionTwo(imageOverrides = {}, mediaOverrides = {}) {
  const image = {
    id: 7,
    display_name: 'Weekly timetable',
    relative_path: 'timetable-images/old.jpg',
    mime_type: 'image/jpeg',
    image_width: 100,
    image_height: 100,
    file_size: 1,
    file_checksum: 'a'.repeat(64),
    created_at: '2026-12-01 00:00:00',
    updated_at: '2026-12-01 00:00:00',
    ...imageOverrides,
  };
  return {
    ...base,
    version: 2,
    data: {
      ...structuredClone(coreData),
      timetable_images: [image],
      timetable_scans: [],
      timetable_scan_entries: [],
      monthly_budgets: [],
    },
    media: [{
      imageId: 7,
      mimeType: 'image/jpeg',
      size: 1,
      checksum: 'a'.repeat(64),
      dataBase64: 'AA==',
      ...mediaOverrides,
    }],
  };
}

test('accepts legacy version-1 core backups', () => {
  assert.equal(validateBackup(versionOne()), true);
});

test('rejects version-1 backups missing a required table', () => {
  const backup = versionOne();
  delete backup.data.tasks;
  assert.equal(validateBackup(backup), false);
});

test('rejects rows containing unrecognized columns', () => {
  const backup = versionOne();
  backup.data.expenses.push({ id: 1, unexpected_sql: 'DROP TABLE expenses' });
  assert.equal(validateBackup(backup), false);
});

test('accepts version-2 backups with timetable media, OCR and budgets', () => {
  assert.equal(validateBackup(versionTwo()), true);
});

test('accepts version-2 backups with no timetable photos', () => {
  const backup = versionTwo();
  backup.data.timetable_images = [];
  backup.media = [];
  assert.equal(validateBackup(backup), true);
});

test('rejects a version-2 backup missing a photo payload', () => {
  const backup = versionTwo();
  backup.media = [];
  assert.equal(validateBackup(backup), false);
});

test('rejects photo metadata that does not match its payload', () => {
  assert.equal(validateBackup(versionTwo({}, { checksum: 'b'.repeat(64) })), false);
  assert.equal(validateBackup(versionTwo({}, { mimeType: 'image/tiff' })), false);
});

test('rejects invalid base64 and invalid image storage paths', () => {
  assert.equal(validateBackup(versionTwo({}, { dataBase64: 'not-base64!' })), false);
  assert.equal(validateBackup(versionTwo({ relative_path: '../outside.jpg' })), false);
});

test('rejects unsupported backup versions', () => {
  assert.equal(validateBackup({ ...versionOne(), version: 99 }), false);
});
