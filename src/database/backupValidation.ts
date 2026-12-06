export const BACKUP_FORMAT = 'dayora-backup';
export const BACKUP_VERSION = 2;
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
export const MAX_TOTAL_MEDIA_BYTES = 120 * 1024 * 1024;

export const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

export const TABLE_COLUMNS_V1 = {
  expenses: ['id', 'title', 'amount', 'category', 'date', 'created_at', 'updated_at'],
  savings_goals: ['id', 'name', 'target_amount', 'current_amount', 'target_date', 'created_at', 'updated_at'],
  tasks: ['id', 'title', 'description', 'due_date', 'due_time', 'priority', 'completed', 'created_at', 'updated_at'],
  schedule_activities: ['id', 'title', 'start_time', 'end_time', 'description', 'location', 'date', 'created_at', 'updated_at'],
  class_schedule: ['id', 'title', 'day_of_week', 'start_time', 'end_time', 'room', 'created_at', 'updated_at'],
  application_preferences: ['key', 'value', 'updated_at'],
  activity_log: ['id', 'type', 'title', 'timestamp', 'related_id', 'activity_date', 'created_at'],
} as const;

export const TABLE_COLUMNS_V2 = {
  ...TABLE_COLUMNS_V1,
  activity_log: [...TABLE_COLUMNS_V1.activity_log, 'subtitle'],
  tasks: [...TABLE_COLUMNS_V1.tasks, 'recurrence_type', 'recurrence_start_date', 'recurrence_end_date'],
  schedule_activities: [...TABLE_COLUMNS_V1.schedule_activities, 'recurrence_type', 'recurrence_end_date'],
  class_schedule: [...TABLE_COLUMNS_V1.class_schedule, 'week_type'],
  timetable_images: ['id', 'display_name', 'relative_path', 'mime_type', 'image_width', 'image_height', 'file_size', 'file_checksum', 'created_at', 'updated_at'],
  timetable_scans: ['id', 'source_image_id', 'status', 'recognized_text', 'raw_blocks_json', 'error_message', 'created_at', 'completed_at'],
  timetable_scan_entries: ['id', 'scan_id', 'subject_title', 'day_of_week', 'start_time', 'end_time', 'location', 'original_text', 'confidence', 'bounding_box', 'needs_review', 'user_edited', 'created_at'],
  monthly_budgets: ['id', 'month', 'category', 'amount', 'created_at', 'updated_at'],
} as const;

export type BackupRow = Record<string, unknown>;
export type TableNameV1 = keyof typeof TABLE_COLUMNS_V1;
export type TableNameV2 = keyof typeof TABLE_COLUMNS_V2;
export type BackupDataV1 = { [K in TableNameV1]: BackupRow[] };
export type BackupDataV2 = { [K in TableNameV2]: BackupRow[] };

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

const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateData(value: unknown, columns: Record<string, readonly string[]>): value is Record<string, BackupRow[]> {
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

function validateV2Media(data: Record<string, BackupRow[]>, value: unknown): value is TimetableMediaBackup[] {
  if (!Array.isArray(value)) return false;
  const images = data.timetable_images;
  const imagesById = new Map<number, BackupRow>();
  for (const image of images) {
    const id = Number(image.id);
    const path = image.relative_path;
    if (!Number.isSafeInteger(id) || id <= 0 || imagesById.has(id)) return false;
    if (typeof path !== 'string' || !path.startsWith('timetable-images/') || path.includes('..') || path.includes('\\')) return false;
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
    if (typeof imageId !== 'number' || !Number.isSafeInteger(imageId) || imageId <= 0 || seen.has(imageId)) return false;
    if (typeof mimeType !== 'string' || !MIME_EXTENSIONS[mimeType]) return false;
    if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0 || size > MAX_IMAGE_BYTES) return false;
    if (typeof checksum !== 'string' || !/^[a-f0-9]{64}$/i.test(checksum)) return false;
    if (typeof dataBase64 !== 'string' || !BASE64_PATTERN.test(dataBase64) || dataBase64.length !== Math.ceil(size / 3) * 4) return false;
    const image = imagesById.get(imageId);
    if (!image || String(image.mime_type) !== mimeType) return false;
    if (Number(image.file_size) !== size || String(image.file_checksum).toLowerCase() !== checksum.toLowerCase()) return false;
    totalBytes += size;
    if (totalBytes > MAX_TOTAL_MEDIA_BYTES) return false;
    seen.add(imageId);
  }
  return seen.size === images.length;
}

export function validateBackup(value: unknown): value is DayoraBackup {
  if (!isRecord(value) || value.format !== BACKUP_FORMAT || value.app !== 'Dayora' || typeof value.exportedAt !== 'string') return false;
  if (value.version === 1) return validateData(value.data, TABLE_COLUMNS_V1);
  if (value.version !== 2 || !validateData(value.data, TABLE_COLUMNS_V2)) return false;
  return validateV2Media(value.data, value.media);
}
