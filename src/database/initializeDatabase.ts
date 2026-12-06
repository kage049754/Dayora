import { CapacitorSQLite } from "@capacitor-community/sqlite";
import { transaction } from "./connection";

const DATABASE_VERSION = 10;
const DB_NAME = "dayflow_db";

const MIGRATION_SCHEMA = {
  version: DATABASE_VERSION,
  tables: {
    expenses: `
      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        amount INTEGER NOT NULL,
        category TEXT NOT NULL,
        date TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    savings_goals: `
      CREATE TABLE IF NOT EXISTS savings_goals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        target_amount INTEGER NOT NULL,
        current_amount INTEGER DEFAULT 0,
        target_date TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    tasks: `
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        due_date TEXT,
        due_time TEXT,
        priority TEXT NOT NULL DEFAULT 'Medium',
        completed BOOLEAN DEFAULT 0,
        recurrence_type TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekly', 'monthly')),
        recurrence_start_date TEXT,
        recurrence_end_date TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    schedule_activities: `
      CREATE TABLE IF NOT EXISTS schedule_activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        start_time TEXT,
        end_time TEXT,
        description TEXT,
        location TEXT,
        date TEXT NOT NULL,
        recurrence_type TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekly', 'monthly')),
        recurrence_end_date TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    class_schedule: `
      CREATE TABLE IF NOT EXISTS class_schedule (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        room TEXT,
        week_type TEXT NOT NULL DEFAULT 'every' CHECK (week_type IN ('every', 'A', 'B')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    class_schedule_index: `
      CREATE INDEX IF NOT EXISTS idx_class_schedule_day_time
      ON class_schedule(day_of_week, start_time)
    `,
    timetable_images: `
      CREATE TABLE IF NOT EXISTS timetable_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        display_name TEXT NOT NULL,
        relative_path TEXT NOT NULL UNIQUE,
        mime_type TEXT NOT NULL,
        image_width INTEGER NOT NULL CHECK (image_width > 0),
        image_height INTEGER NOT NULL CHECK (image_height > 0),
        file_size INTEGER NOT NULL CHECK (file_size > 0),
        file_checksum TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    timetable_scans: `
      CREATE TABLE IF NOT EXISTS timetable_scans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_image_id INTEGER,
        status TEXT NOT NULL CHECK (status IN ('scanning', 'completed', 'failed', 'cancelled')),
        recognized_text TEXT,
        raw_blocks_json TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        completed_at TEXT,
        FOREIGN KEY (source_image_id) REFERENCES timetable_images(id) ON DELETE SET NULL
      )
    `,
    timetable_scan_entries: `
      CREATE TABLE IF NOT EXISTS timetable_scan_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scan_id INTEGER NOT NULL,
        subject_title TEXT,
        day_of_week INTEGER CHECK (day_of_week BETWEEN 0 AND 6),
        start_time TEXT,
        end_time TEXT,
        location TEXT,
        original_text TEXT NOT NULL,
        confidence REAL,
        bounding_box TEXT,
        needs_review INTEGER NOT NULL DEFAULT 1 CHECK (needs_review IN (0, 1)),
        user_edited INTEGER NOT NULL DEFAULT 0 CHECK (user_edited IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (scan_id) REFERENCES timetable_scans(id) ON DELETE CASCADE
      )
    `,
    timetable_scan_entries_index: `
      CREATE INDEX IF NOT EXISTS idx_timetable_scan_entries_scan_day
      ON timetable_scan_entries(scan_id, day_of_week, start_time)
    `,
    application_preferences: `
      CREATE TABLE IF NOT EXISTS application_preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    activity_log: `
      CREATE TABLE IF NOT EXISTS activity_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT,
        timestamp TEXT NOT NULL,
        related_id INTEGER,
        activity_date TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    monthly_budgets: `
      CREATE TABLE IF NOT EXISTS monthly_budgets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        month TEXT NOT NULL CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]' AND substr(month, 6, 2) BETWEEN '01' AND '12'),
        category TEXT NOT NULL CHECK (category IN ('Overall', 'Food & Drinks', 'Transport', 'Others')),
        amount INTEGER NOT NULL CHECK (amount > 0),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(month, category)
      )
    `,
    monthly_budgets_index: `
      CREATE INDEX IF NOT EXISTS idx_monthly_budgets_month ON monthly_budgets(month)
    `,
  },
};

export async function initializeDatabase(): Promise<void> {
  try {
    const exists = await CapacitorSQLite.isDatabase({ database: DB_NAME });

    if (exists.result) {
      const version = await getDbVersion();
      if (version === 0) {
        await createInitialSchema();
        await ensureCurrentColumns();
      } else if (version < DATABASE_VERSION) {
        await runMigrations(version);
      }
    } else {
      await createInitialSchema();
    }

    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Database initialization error:", error);
    throw error;
  }
}

async function getDbVersion(): Promise<number> {
  try {
    const result = await CapacitorSQLite.query({
      database: DB_NAME,
      statement: "PRAGMA user_version;",
      values: [],
    });
    const version = result.values?.[0]?.user_version ?? 0;
    return Number.parseInt(String(version), 10) || 0;
  } catch (error) {
    console.error("Unable to read SQLite schema version", error);
    throw error;
  }
}

async function runMigrations(fromVersion: number): Promise<void> {
  await ensureCurrentColumns(fromVersion);

  if (fromVersion < 4) {
    await transaction([
      { query: MIGRATION_SCHEMA.tables.class_schedule, params: [] },
      { query: MIGRATION_SCHEMA.tables.class_schedule_index, params: [] },
    ]);
  }

  if (fromVersion < 5) {
    await transaction([
      { query: MIGRATION_SCHEMA.tables.timetable_images, params: [] },
    ]);
  }

  if (fromVersion < 6) {
    await transaction([
      { query: MIGRATION_SCHEMA.tables.timetable_scans, params: [] },
      { query: MIGRATION_SCHEMA.tables.timetable_scan_entries, params: [] },
      { query: MIGRATION_SCHEMA.tables.timetable_scan_entries_index, params: [] },
    ]);
  }

  if (fromVersion < 7) {
    await transaction([
      { query: MIGRATION_SCHEMA.tables.monthly_budgets, params: [] },
      { query: MIGRATION_SCHEMA.tables.monthly_budgets_index, params: [] },
    ]);
  }

  await CapacitorSQLite.run({
    database: DB_NAME,
    statement: `PRAGMA user_version = ${DATABASE_VERSION}`,
    values: [],
  });
}

async function ensureCurrentColumns(_fromVersion = 0): Promise<void> {
  const additions: Array<{ table: string; column: string; definition: string }> = [
    { table: "activity_log", column: "subtitle", definition: "TEXT" },
    { table: "tasks", column: "due_time", definition: "TEXT" },
    { table: "schedule_activities", column: "description", definition: "TEXT" },
    { table: "schedule_activities", column: "location", definition: "TEXT" },
    { table: "tasks", column: "recurrence_type", definition: "TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekly', 'monthly'))" },
    { table: "tasks", column: "recurrence_start_date", definition: "TEXT" },
    { table: "tasks", column: "recurrence_end_date", definition: "TEXT" },
    { table: "schedule_activities", column: "recurrence_type", definition: "TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekly', 'monthly'))" },
    { table: "schedule_activities", column: "recurrence_end_date", definition: "TEXT" },
    { table: "class_schedule", column: "week_type", definition: "TEXT NOT NULL DEFAULT 'every' CHECK (week_type IN ('every', 'A', 'B'))" },
  ];
  const queries: Array<{ query: string; params: any[] }> = [];

  for (const addition of additions) {
    const info = await CapacitorSQLite.query({
      database: DB_NAME,
      statement: `PRAGMA table_info(${addition.table})`,
      values: [],
    });
    const columns = (info.values ?? []) as Array<{ name: string }>;
    if (columns.length === 0) continue;
    if (!columns.some((column) => column.name === addition.column)) {
      queries.push({
        query: `ALTER TABLE ${addition.table} ADD COLUMN ${addition.column} ${addition.definition}`,
        params: [],
      });
    }
  }

  if (queries.length) await transaction(queries);
}

async function createInitialSchema(): Promise<void> {
  const tableQueries: string[] = Object.values(MIGRATION_SCHEMA.tables);

  const queriesWithParams: Array<{ query: string; params: any[] }> = tableQueries.map((query) => ({
    query,
    params: [],
  }));

  await transaction(queriesWithParams);

  await CapacitorSQLite.run({
    database: DB_NAME,
    statement: `PRAGMA user_version = ${DATABASE_VERSION}`,
    values: [],
  });

  console.log(`Initial schema created, version: ${DATABASE_VERSION}`);
}

export async function verifySchema(): Promise<boolean> {
  try {
    const version: number = await getDbVersion();
    return version === DATABASE_VERSION;
  } catch {
    return false;
  }
}

export default { initializeDatabase, verifySchema };
