export const ACTIVITY_LOG_RETENTION_LIMIT = 500;

export const ACTIVITY_LOG_RETENTION_SQL = `
DELETE FROM activity_log
WHERE id NOT IN (
  SELECT id FROM activity_log
  ORDER BY timestamp DESC, id DESC
  LIMIT ?
)
`.trim();
