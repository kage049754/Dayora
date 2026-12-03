import { Directory, Filesystem } from '@capacitor/filesystem';
import { executeQuery, transaction } from './connection';

export const BACKUP_FORMAT = 'dayora-backup';
export const BACKUP_VERSION = 2;

const IMAGE_DIRECTORY = 'timetable-images';
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
const MAX_TOTAL_MEDIA_BYTES = 120 * 1024 * 1024;
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

const TABLE_COLUMNS_V1 = {
  expenses: ['id', 'title', 'amount', 'category', 'date', 'created_at', 'updated_at'],
  savings_goals: ['id', 'name', 'target_amount', 'current_amount', 'target_date', 'created_at', 'updated_at'],
  tasks: ['id', 'title', 'description', 'due_date', 'due_time', 'priority', 'completed', 'created_at', 'updated_at'],
  schedule_activities: ['id', 'title', 'start_time', 'end_time', 'description', 'location', 'date', 'created_at', 'updated_at'],
  class_schedule: ['id', 'title', 'day_of_week', 'start_time', 'end_time', 'room', 'created_at', 'updated_at'],
  application_preferences: ['key', 'value', 'updated_at'],
  activity_log: ['id', 'type', 'title', 'timestamp', 'related_id', 'activity_date', 'created_at'],
} as const;

const TABLE_COLUMNS_V2 = {
  ...TABLE_COLUMNS_V1,
  timetable_images: ['id', 'display_name', 'relative_path', 'mime_type', 'image_width', 'image_height', 'file_size', 'file_checksum', 'created_at', 'updated_at'],
  timetable_scans: ['id', 'source_image_id', 'status', 'recognized_text', 'raw_blocks_json', 'error_message', 'created_at', 'completed_at'],
  timetable_scan_entries: ['id', 'scan_id', 'subject_title', 'day_of_week', 'start_time', 'end_time', 'location', 'original_text', 'confidence', 'bounding_box', 'needs_review', 'user_edited', 'created_at'],
  monthly_budgets: ['id', 'month', 'category', 'amount', 'created_at', 'updated_at'],
} as const;

type TableNameV1 = keyof typeof TABLE_COLUMNS_V1;
type TableNameV2 = keyof typeof TABLE_COLUMNS_V2;
type Row = Record<string, unknown>;
type BackupDataV1 = { [K in TableNameV1]: Row[] };
type BackupDataV2 = { [K in TableNameV2]: Row[] };

export interface TimetableMediaBackup {
  imageId: number;
  mimeType: string;
  size: number;
  checksum: string;
  dataBase64: string;
}

export interface DayoraBackupV1 {
  format: typeof BACKUP_FORMAT;
  version: 1;
  app: 'Dayora';
  exportedAt: string;
  data: BackupDataV1;
}

export interface DayoraBackupV2 {
  format: typeof BACKUP_FORMAT;
  version: 2;
  app: 'Dayora';
  exportedAt: string;
  data: BackupDataV2;
  media: TimetableMediaBackup[];
}

export type DayoraBackup = DayoraBackupV1 | DayoraBackupV2;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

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

function validateData(value: unknown, columns: Record<string, readonly string[]>): value is Record<string, Row[]> {
  if (!isRecord(value)) return false;
  const tableNames = Object.keys(columns);
  if (Object.keys(value).length !== tableNames.length) return false;
  return tableNames.every((table) => {
    const rows = value[table];
    if (!Array.isArray(rows)) return false;
    return rows.every((row) => isRecord(row)
      && Object.keys(row).every((key) => columns[table].includes(key)));
  });
}

function validateV2Media(data: Record<string, Row[]>, value: unknown): value is TimetableMediaBackup[] {
  if (!Array.isArray(value)) return false;
  const images = data.timetable_images;
  const imagesById = new Map<number, Row>();
  for (const image of images) {
    const id = Number(image.id);
    if (!Number.isSafeInteger(id) || id <= 0 || imagesById.has(id)) return false;
    imagesById.set(id, image);
  }

  const seen = new Set<number>();
  let totalBytes = 0;
  for (const item of value) {
    if (!isRecord(item)) return false;
    const imageId = item.imageId;
    const mimeType = item.mimeType;
    const size = item.size;
    const checksum = item.checksum;
    const dataBase64 = item.dataBase64;
    if (!Number.isSafeInteger(imageId) || (imageId as number) <= 0 || seen.has(imageId as number)) return false;
    if (typeof mimeType !== 'string' || !MIME_EXTENSIONS[mimeType]) return false;
    if (!Number.isSafeInteger(size) || (size as number) <= 0 || (size as number) > MAX_IMAGE_BYTES) return false;
    if (typeof checksum !== 'string' || !/^[a-f0-9]{64}$/i.test(checksum)) return false;
    if (typeof dataBase64 !== 'string' || !BASE64_PATTERN.test(dataBase64)) return false;
    const image = imagesById.get(imageId as number);
    if (!image || String(image.mime_type) !== mimeType) return false;
    if (Number(image.file_size) !== size || String(image.file_checksum).toLowerCase() !== checksum.toLowerCase()) return false;
    totalBytes += size as number;
    if (totalBytes > MAX_TOTAL_MEDIA_BYTES) return false;
    seen.add(imageId as number);
  }
  return seen.size === images.length;
}

export function validateBackup(value: unknown): value is DayoraBackup {
  if (!isRecord(value) || value.format !== BACKUP_FORMAT || value.app !== 'Dayora' || typeof value.exportedAt !== 'string') return false;

  if (value.version === 1) return validateData(value.data, TABLE_COLUMNS_V1);
  if (value.version !== 2 || !validateData(value.data, TABLE_COLUMNS_V2)) return false;
  return validateV2Media(value.data, value.media);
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
  const stagedPaths = new Map<number, string>();
  try {
    await Filesystem.mkdir({ path: IMAGE_DIRECTORY, directory: Directory.Data, recursive: true }).catch(() => undefined);
    for (const file of backup.media) {
      const bytes = base64ToBytes(file.dataBase64);
      if (bytes.length !== file.size || await sha256(bytes) !== file.checksum.toLowerCase()) {
        throw new Error('A timetable photo in this backup failed its integrity check.');
      }
      const relativePath = IMAGE_DIRECTORY + '/' + createUuid() + '.' + MIME_EXTENSIONS[file.mimeType];
      stagedPaths.set(file.imageId, relativePath);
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
    }

    const restoredImages = backup.data.timetable_images.map((image) => {
      const relativePath = stagedPaths.get(Number(image.id));
      if (!relativePath) throw new Error('A timetable photo is missing from this backup.');
      return { ...image, relative_path: relativePath };
    });
    const restoredData: BackupDataV2 = { ...backup.data, timetable_images: restoredImages };
    await replaceTables(restoredData, TABLE_COLUMNS_V2, DELETE_ORDER_V2, INSERT_ORDER_V2);
  } catch (error) {
    await Promise.all(Array.from(stagedPaths.values()).map((path) =>
      Filesystem.deleteFile({ path, directory: Directory.Data }).catch(() => undefined)
    ));
    throw error;
  }

  const newPaths = new Set(stagedPaths.values());
  await Promise.all(existingImages.map(async (image) => {
    const path = String(image.relative_path ?? '');
    if (safeImagePath(path) && !newPaths.has(path)) {
      await Filesystem.deleteFile({ path, directory: Directory.Data }).catch((error) => {
        console.warn('Old timetable image cleanup deferred after restore', error);
      });
    }
  }));
}
