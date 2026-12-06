import { executeQuery } from "../connection";
import { ActivityLog } from "../models";
import { ACTIVITY_LOG_RETENTION_LIMIT, ACTIVITY_LOG_RETENTION_SQL } from "../activityLogPolicy";

type NewActivityLog = Pick<ActivityLog, "type" | "title" | "subtitle" | "related_id" | "activity_date">;

export async function pruneActivityLog(limit: number = ACTIVITY_LOG_RETENTION_LIMIT): Promise<void> {
  const safeLimit = Number.isFinite(limit) ? Math.min(5000, Math.max(1, Math.floor(limit))) : ACTIVITY_LOG_RETENTION_LIMIT;
  await executeQuery({ query: ACTIVITY_LOG_RETENTION_SQL, params: [safeLimit] });
}

export async function clearActivityLog(): Promise<number> {
  const result = await executeQuery({ query: "DELETE FROM activity_log", params: [] });
  return Number(result?.changes ?? 0);
}

export async function recordActivity(entry: NewActivityLog): Promise<ActivityLog> {
  const result = await executeQuery({
    query: "INSERT INTO activity_log (type, title, subtitle, timestamp, related_id, activity_date, created_at) VALUES (?, ?, ?, datetime('now'), ?, ?, datetime('now'))",
    params: [entry.type, entry.title, entry.subtitle ?? null, entry.related_id ?? null, entry.activity_date ?? new Date().toISOString().slice(0, 10)],
  });
  if (!result.lastId || !result.changes) throw new Error("Activity insert was not confirmed");
  const selected = await executeQuery({
    query: "SELECT id, type, title, subtitle, timestamp, related_id, activity_date, created_at FROM activity_log WHERE id = ?",
    params: [result.lastId],
  });
  const created = selected.results?.[0] as ActivityLog | undefined;
  if (!created) throw new Error("Inserted activity could not be read back");
  const preference = await executeQuery({
    query: "SELECT value FROM application_preferences WHERE key = ? LIMIT 1",
    params: ["activity_log_retention_limit"],
  }).catch(() => ({ results: [] }));
  const configuredLimit = Number(preference.results?.[0]?.value ?? ACTIVITY_LOG_RETENTION_LIMIT);
  await pruneActivityLog(configuredLimit).catch((error) => console.warn("Activity log cleanup deferred", error));
  return created;
}

export async function getRecentActivities(limit: number = 10): Promise<ActivityLog[]> {
  const result: any = await executeQuery({
    query: "SELECT id, type, title, subtitle, timestamp, related_id, activity_date, created_at FROM activity_log ORDER BY timestamp DESC, id DESC LIMIT ?",
    params: [Math.max(1, Math.floor(limit))],
  });
  return result?.results ? result.results as ActivityLog[] : [];
};

export async function getHistoricalActivities(): Promise<ActivityLog[]> {
  const result: any = await executeQuery({
    query: "SELECT id, type, title, subtitle, timestamp, related_id, activity_date, created_at FROM activity_log ORDER BY created_at ASC, id ASC",
    params: [],
  });
  return result?.results ? result.results as ActivityLog[] : [];
};

export async function getActivitiesByType(type: string): Promise<ActivityLog[]> {
  const result: any = await executeQuery({
    query: "SELECT id, type, title, subtitle, timestamp, related_id, activity_date, created_at FROM activity_log WHERE type = ? ORDER BY timestamp DESC, id DESC",
    params: [type],
  });
  return result?.results ? result.results as ActivityLog[] : [];
};

export async function getActivitiesByDateRange(startDate: string, endDate: string): Promise<ActivityLog[]> {
  const result: any = await executeQuery({
    query: "SELECT id, type, title, subtitle, timestamp, related_id, activity_date, created_at FROM activity_log WHERE activity_date BETWEEN ? AND ? ORDER BY created_at DESC, id DESC",
    params: [startDate, endDate],
  });
  return result?.results ? result.results as ActivityLog[] : [];
};
