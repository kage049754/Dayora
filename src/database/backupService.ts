import { Directory, Filesystem } from '@capacitor/filesystem';
import { executeQuery, transaction } from './connection';
import { stageMediaAndCommit } from './restoreMediaTransaction';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  MAX_IMAGE_BYTES,
  MAX_TOTAL_MEDIA_BYTES,
  MIME_EXTENSIONS,
  TABLE_COLUMNS_V1,
  TABLE_COLUMNS_V2,
  validateBackup,
} from './backupValidation';
import type {
  BackupDataV2,
  BackupRow,
  DayoraBackup,
  DayoraBackupV2,
  TableNameV1,
  TableNameV2,
  TimetableMediaBackup,
} from './backupValidation';

export { BACKUP_FORMAT, BACKUP_VERSION, validateBackup } from './backupValidation';
export type { DayoraBackup, DayoraBackupV1, DayoraBackupV2, TimetableMediaBackup } from './backupValidation';

const IMAGE_DIRECTORY = 'timetable-images';
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
type Row = BackupRow;

async function readTable(table: TableNameV2): Promise<Row[]> {
  const result = await executeQuery({ query: 'SELECT * FROM ' + table, params: [] });
  return (result.results ?? []) as Row[];
}

function base64ToBytes(value: string): Uint8Array {
  if (!BASE64_PATTERN.test(value)) throw new Error('The backup contains invalid image data.');
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes.buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function safeImagePath(path: string): boolean {
  return path.startsWith(IMAGE_DIRECTORY + '/') && !path.includes('..') && !path.includes('\\');
}

function createUuid(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
}

async function readStoredImageAsBase64(path: string): Promise<string> {
  if (!safeImagePath(path)) throw new Error('A saved timetable image has an invalid storage path.');
  const file = await Filesystem.readFile({ path, directory: Directory.Data });
  if (typeof file.data === 'string') {
    const value = file.data.replace(/^data:[^;]+;base64,/, '');
    if (!BASE64_PATTERN.test(value)) throw new Error('A saved timetable image could not be read.');
    return value;
  }
  return bytesToBase64(new Uint8Array(await file.data.arrayBuffer()));
}

async function readImageBackup(image: Row): Promise<TimetableMediaBackup> {
  const imageId = Number(image.id);
  const mimeType = String(image.mime_type ?? '');
  const path = String(image.relative_path ?? '');
  const size = Number(image.file_size);
  const checksum = String(image.file_checksum ?? '').toLowerCase();

  if (!Number.isSafeInteger(imageId) || imageId <= 0) throw new Error('A timetable image has invalid metadata.');
  if (!safeImagePath(path)) throw new Error('A timetable image has an invalid storage path.');
  if (!MIME_EXTENSIONS[mimeType]) throw new Error('A timetable image uses an unsupported format.');
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
    throw new Error('A timetable image exceeds the 30 MB backup limit.');
  }
  if (!/^[a-f0-9]{64}$/.test(checksum)) throw new Error('A timetable image checksum is invalid.');

  const dataBase64 = await readStoredImageAsBase64(path);
  const bytes = base64ToBytes(dataBase64);
  if (bytes.length !== size || await sha256(bytes) !== checksum) {
    throw new Error('A saved timetable image failed its integrity check. The backup was not created.');
  }
  return { imageId, mimeType, size, checksum, dataBase64 };
}

export async function createBackup(): Promise<DayoraBackupV2> {
  const tableNames = Object.keys(TABLE_COLUMNS_V2) as TableNameV2[];
  const entries = await Promise.all(tableNames.map(async (name) => [name, await readTable(name)] as const));
  const data = Object.fromEntries(entries) as BackupDataV2;

  const media: TimetableMediaBackup[] = [];
  let totalBytes = 0;
  for (const image of data.timetable_images) {
    const file = await readImageBackup(image);
    totalBytes += file.size;
    if (totalBytes > MAX_TOTAL_MEDIA_BYTES) {
      throw new Error('Timetable photos exceed the 120 MB total backup limit. Remove unused photos or export them separately.');
    }
    media.push(file);
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: 'Dayora',
    exportedAt: new Date().toISOString(),
    data,
    media,
  };
}

/**
 * Streams a version 2 backup document in small JSON segments. Android uses this
 * path so table rows and timetable photos are not all duplicated into one
 * enormous object and JSON string in WebView memory.
 */
export async function* createBackupJsonChunks(): AsyncGenerator<string> {
  const tableNames = Object.keys(TABLE_COLUMNS_V2) as TableNameV2[];
  const exportedAt = new Date().toISOString();
  let imageRows: Row[] = [];

  yield '{"format":' + JSON.stringify(BACKUP_FORMAT)
    + ',"version":' + BACKUP_VERSION
    + ',"app":"Dayora","exportedAt":' + JSON.stringify(exportedAt)
    + ',"data":{';

  for (let tableIndex = 0; tableIndex < tableNames.length; tableIndex += 1) {
    const table = tableNames[tableIndex];
    const rows = await readTable(table);
    if (table === 'timetable_images') imageRows = rows;

    if (tableIndex > 0) yield ',';
    yield JSON.stringify(table) + ':[';
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
      if (rowIndex > 0) yield ',';
      yield JSON.stringify(rows[rowIndex]);
    }
    yield ']';
  }

  yield '},"media":[';
  let totalBytes = 0;
  for (let index = 0; index < imageRows.length; index += 1) {
    const file = await readImageBackup(imageRows[index]);
    totalBytes += file.size;
    if (totalBytes > MAX_TOTAL_MEDIA_BYTES) {
      throw new Error('Timetable photos exceed the 120 MB total backup limit. Remove unused photos or export them separately.');
    }
    if (index > 0) yield ',';
    // dataBase64 is already JSON-safe; yield it in pieces instead of creating
    // another full-size JSON string for each photo.
    yield '{"imageId":' + file.imageId
      + ',"mimeType":' + JSON.stringify(file.mimeType)
      + ',"size":' + file.size
      + ',"checksum":' + JSON.stringify(file.checksum)
      + ',"dataBase64":"';
    for (let offset = 0; offset < file.dataBase64.length; offset += 48 * 1024) {
      yield file.dataBase64.slice(offset, offset + 48 * 1024);
    }
    yield '"}';
  }
  yield ']}';
}

async function replaceTables<T extends string>(
  data: Record<T, Row[]>,
  columns: Record<T, readonly string[]>,
  deleteOrder: readonly T[],
  insertOrder: readonly T[],
): Promise<void> {
  const statements: Array<{ query: string; params: unknown[] }> = [];
  for (const table of deleteOrder) {
    statements.push({ query: 'DELETE FROM ' + table, params: [] });
  }
  for (const table of insertOrder) {
    for (const row of data[table]) {
      const present = columns[table].filter((column) => Object.prototype.hasOwnProperty.call(row, column));
      if (!present.length) continue;
      const quotedColumns = present.map((column) => '"' + column + '"').join(', ');
      const placeholders = present.map(() => '?').join(', ');
      statements.push({
        query: 'INSERT INTO ' + table + ' (' + quotedColumns + ') VALUES (' + placeholders + ')',
        params: present.map((column) => row[column]),
      });
    }
  }
  await transaction(statements);
}

const DELETE_ORDER_V1: TableNameV1[] = [
  'activity_log',
  'application_preferences',
  'class_schedule',
  'schedule_activities',
  'tasks',
  'savings_goals',
  'expenses',
];

const INSERT_ORDER_V1: TableNameV1[] = [
  'expenses',
  'savings_goals',
  'tasks',
  'schedule_activities',
  'class_schedule',
  'application_preferences',
  'activity_log',
];

const DELETE_ORDER_V2: TableNameV2[] = [
  'timetable_scan_entries',
  'timetable_scans',
  'timetable_images',
  'monthly_budgets',
  'activity_log',
  'application_preferences',
  'class_schedule',
  'schedule_activities',
  'tasks',
  'savings_goals',
  'expenses',
];

const INSERT_ORDER_V2: TableNameV2[] = [
  'expenses',
  'savings_goals',
  'tasks',
  'schedule_activities',
  'class_schedule',
  'timetable_images',
  'timetable_scans',
  'timetable_scan_entries',
  'monthly_budgets',
  'application_preferences',
  'activity_log',
];

/**
 * Permanently removes all locally stored DayFlow records and timetable media.
 * The database schema remains installed so the app can be used as a fresh install.
 */
export async function deleteAllLocalData(): Promise<void> {
  const mediaResult = await executeQuery({
    query: 'SELECT relative_path FROM timetable_images',
    params: [],
  });
  const mediaPaths: string[] = (mediaResult.results ?? [])
    .map((row: { relative_path?: unknown }) => row.relative_path)
    .filter((path: unknown): path is string => typeof path === 'string' && safeImagePath(path));

  await transaction(DELETE_ORDER_V2.map((table) => ({
    query: 'DELETE FROM ' + table,
    params: [],
  })));

  await Promise.all(mediaPaths.map(async (path) => {
    await Filesystem.deleteFile({ path, directory: Directory.Data }).catch((error) => {
      console.warn('Could not remove a timetable image during data reset:', path, error);
    });
  }));
}

/**
 * Replaces backed-up app records atomically. Version 1 restores core planner
 * records only and leaves newer timetable media and budgets untouched.
 */
export async function restoreBackup(backup: DayoraBackup): Promise<void> {
  if (!validateBackup(backup)) throw new Error('This is not a supported Dayora backup file.');

  if (backup.version === 1) {
    await replaceTables(backup.data, TABLE_COLUMNS_V1, DELETE_ORDER_V1, INSERT_ORDER_V1);
    return;
  }

  const existingImages = await readTable('timetable_images');
  await stageMediaAndCommit({
    files: backup.media,
    oldPaths: existingImages.map((image) => String(image.relative_path ?? '')).filter(safeImagePath),
    getKey: (file) => file.imageId,
    stage: async (file) => {
      const bytes = base64ToBytes(file.dataBase64);
      if (bytes.length !== file.size || await sha256(bytes) !== file.checksum.toLowerCase()) {
        throw new Error('A timetable photo in this backup failed its integrity check.');
      }
      const relativePath = IMAGE_DIRECTORY + '/' + createUuid() + '.' + MIME_EXTENSIONS[file.mimeType];
      try {
        await Filesystem.writeFile({
          path: relativePath,
          data: file.dataBase64,
          directory: Directory.Data,
          recursive: true,
        });
        const stat = await Filesystem.stat({ path: relativePath, directory: Directory.Data });
        const storedBytes = base64ToBytes(await readStoredImageAsBase64(relativePath));
        if (Number(stat.size) !== file.size || storedBytes.length !== file.size || await sha256(storedBytes) !== file.checksum.toLowerCase()) {
          throw new Error('A timetable photo could not be restored safely.');
        }
        return relativePath;
      } catch (error) {
        await Filesystem.deleteFile({ path: relativePath, directory: Directory.Data }).catch(() => undefined);
        throw error;
      }
    },
    commit: async (stagedPaths) => {
      const restoredImages = backup.data.timetable_images.map((image) => {
        const relativePath = stagedPaths.get(Number(image.id));
        if (!relativePath) throw new Error('A timetable photo is missing from this backup.');
        return { ...image, relative_path: relativePath };
      });
      const restoredData: BackupDataV2 = { ...backup.data, timetable_images: restoredImages };
      await replaceTables(restoredData, TABLE_COLUMNS_V2, DELETE_ORDER_V2, INSERT_ORDER_V2);
    },
    remove: async (path) => {
      if (safeImagePath(path)) await Filesystem.deleteFile({ path, directory: Directory.Data });
    },
  });
}
