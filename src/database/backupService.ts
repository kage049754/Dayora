import { executeQuery, transaction } from "./connection";

export const BACKUP_FORMAT = "dayora-backup";
export const BACKUP_VERSION = 1;

const TABLE_COLUMNS = {
  expenses: ["id", "title", "amount", "category", "date", "created_at", "updated_at"],
  savings_goals: ["id", "name", "target_amount", "current_amount", "target_date", "created_at", "updated_at"],
  tasks: ["id", "title", "description", "due_date", "due_time", "priority", "completed", "created_at", "updated_at"],
  schedule_activities: ["id", "title", "start_time", "end_time", "description", "location", "date", "created_at", "updated_at"],
  class_schedule: ["id", "title", "day_of_week", "start_time", "end_time", "room", "created_at", "updated_at"],
  application_preferences: ["key", "value", "updated_at"],
  activity_log: ["id", "type", "title", "timestamp", "related_id", "activity_date", "created_at"],
} as const;

type TableName = keyof typeof TABLE_COLUMNS;
type BackupData = { [K in TableName]: Array<Record<string, unknown>> };

export interface DayoraBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  app: "Dayora";
  exportedAt: string;
  data: BackupData;
}

async function readTable(table: TableName): Promise<Array<Record<string, unknown>>> {
  const result = await executeQuery({ query: `SELECT * FROM ${table}`, params: [] });
  return (result.results ?? []) as Array<Record<string, unknown>>;
}

export async function createBackup(): Promise<DayoraBackup> {
  const names = Object.keys(TABLE_COLUMNS) as TableName[];
  const entries = await Promise.all(names.map(async (name) => [name, await readTable(name)] as const));
  const data = Object.fromEntries(entries) as BackupData;
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: "Dayora",
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function validateBackup(value: unknown): value is DayoraBackup {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<DayoraBackup>;
  if (candidate.format !== BACKUP_FORMAT || candidate.version !== BACKUP_VERSION) return false;
  if (!candidate.data || typeof candidate.data !== "object") return false;
  return (Object.keys(TABLE_COLUMNS) as TableName[]).every((table) => {
    const rows = candidate.data?.[table];
    if (!Array.isArray(rows)) return false;
    return rows.every((row) =>
      row !== null && typeof row === "object" && !Array.isArray(row)
      && Object.keys(row).every((key) => (TABLE_COLUMNS[table] as readonly string[]).includes(key))
    );
  });
}

/**
 * Replaces backed-up app records atomically. The caller must obtain explicit
 * confirmation before invoking this destructive operation.
 */
export async function restoreBackup(backup: DayoraBackup): Promise<void> {
  if (!validateBackup(backup)) throw new Error("This is not a supported Dayora backup file.");

  const order: TableName[] = [
    "activity_log",
    "application_preferences",
    "class_schedule",
    "schedule_activities",
    "tasks",
    "savings_goals",
    "expenses",
  ];
  const statements: Array<{ query: string; params: any[] }> = [];

  for (const table of order) {
    statements.push({ query: `DELETE FROM ${table}`, params: [] });
  }

  for (const table of [...order].reverse()) {
    const columns = TABLE_COLUMNS[table] as readonly string[];
    for (const row of backup.data[table]) {
      const present = columns.filter((column) => Object.prototype.hasOwnProperty.call(row, column));
      if (!present.length) continue;
      const quotedColumns = present.map((column) => `"${column}"`).join(", ");
      const placeholders = present.map(() => "?").join(", ");
      statements.push({
        query: `INSERT INTO ${table} (${quotedColumns}) VALUES (${placeholders})`,
        params: present.map((column) => row[column]),
      });
    }
  }

  await transaction(statements);
}
