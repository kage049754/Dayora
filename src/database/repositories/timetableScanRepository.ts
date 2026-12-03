import { executeQuery, transaction } from "../connection";
import type { TimetableScan, TimetableScanEntry, TimetableScanStatus } from "../models";

const SCAN_COLUMNS = "id, source_image_id, status, recognized_text, raw_blocks_json, error_message, created_at, completed_at";
const ENTRY_COLUMNS = "id, scan_id, subject_title, day_of_week, start_time, end_time, location, original_text, confidence, bounding_box, needs_review, user_edited, created_at";

export async function createTimetableScan(sourceImageId: number): Promise<TimetableScan> {
  const result = await executeQuery({
    query: "INSERT INTO timetable_scans (source_image_id, status) VALUES (?, 'scanning')",
    params: [sourceImageId],
  });
  if (!result.lastId || !result.changes) throw new Error("The scan session could not be saved.");
  const scan = await getTimetableScan(result.lastId);
  if (!scan) throw new Error("The scan session could not be read back.");
  return scan;
}

export async function getTimetableScan(id: number): Promise<TimetableScan | undefined> {
  const result = await executeQuery({ query: `SELECT ${SCAN_COLUMNS} FROM timetable_scans WHERE id = ?`, params: [id] });
  return result.results?.[0] as TimetableScan | undefined;
}

export interface RecentTimetableScan extends TimetableScan {
  display_name: string | null;
  candidate_count: number;
}

export async function getRecentTimetableScans(limit = 8): Promise<RecentTimetableScan[]> {
  const result = await executeQuery({
    query: `SELECT s.id, s.source_image_id, s.status, s.recognized_text, s.raw_blocks_json, s.error_message, s.created_at, s.completed_at,
      i.display_name, COUNT(e.id) AS candidate_count
      FROM timetable_scans s
      LEFT JOIN timetable_images i ON i.id = s.source_image_id
      LEFT JOIN timetable_scan_entries e ON e.scan_id = s.id
      WHERE s.status != 'cancelled'
      GROUP BY s.id ORDER BY s.id DESC LIMIT ?`,
    params: [limit],
  });
  return (result.results ?? []).map((row: any) => ({ ...row, candidate_count: Number(row.candidate_count) })) as RecentTimetableScan[];
}

export async function getTimetableScanEntries(scanId: number): Promise<TimetableScanEntry[]> {
  const result = await executeQuery({
    query: `SELECT ${ENTRY_COLUMNS} FROM timetable_scan_entries WHERE scan_id = ? ORDER BY day_of_week IS NULL, day_of_week, start_time, id`,
    params: [scanId],
  });
  return (result.results ?? []).map((row: any) => ({
    ...row,
    day_of_week: row.day_of_week === null ? null : Number(row.day_of_week),
    confidence: row.confidence === null ? null : Number(row.confidence),
    needs_review: Boolean(row.needs_review),
    user_edited: Boolean(row.user_edited),
  })) as TimetableScanEntry[];
}

export interface NewTimetableScanEntry {
  subject_title: string | null;
  day_of_week: number | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  original_text: string;
  confidence: number | null;
  bounding_box: string | null;
  needs_review: boolean;
}

export async function completeTimetableScan(
  id: number,
  recognizedText: string,
  rawBlocksJson: string,
  entries: NewTimetableScanEntry[],
): Promise<void> {
  const queries: Array<{ query: string; params: any[] }> = [
    { query: "UPDATE timetable_scans SET status = 'completed', recognized_text = ?, raw_blocks_json = ?, error_message = NULL, completed_at = datetime('now') WHERE id = ?", params: [recognizedText, rawBlocksJson, id] },
    ...entries.map((entry) => ({
      query: `INSERT INTO timetable_scan_entries (scan_id, subject_title, day_of_week, start_time, end_time, location, original_text, confidence, bounding_box, needs_review)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
      params: [id, entry.subject_title, entry.day_of_week, entry.start_time, entry.end_time, entry.location, entry.original_text, entry.confidence, entry.bounding_box, entry.needs_review ? 1 : 0],
    })),
  ];
  await transaction(queries);
  const scan = await getTimetableScan(id);
  if (!scan || scan.status !== "completed") throw new Error("Scan results could not be verified in the database.");
}

export async function updateTimetableScanStatus(id: number, status: Exclude<TimetableScanStatus, "completed">, message?: string): Promise<void> {
  const result = await executeQuery({
    query: "UPDATE timetable_scans SET status = ?, error_message = ?, completed_at = datetime('now') WHERE id = ?",
    params: [status, message ?? null, id],
  });
  if (!result.changes) throw new Error("The scan status could not be saved.");
}

export async function recordTimetableScanFailure(
  id: number,
  message: string,
  recognizedText?: string,
  rawBlocksJson?: string,
): Promise<void> {
  const result = await executeQuery({
    query: "UPDATE timetable_scans SET status = 'failed', error_message = ?, recognized_text = ?, raw_blocks_json = ?, completed_at = datetime('now') WHERE id = ?",
    params: [message, recognizedText ?? null, rawBlocksJson ?? null, id],
  });
  if (!result.changes) throw new Error("The failed scan could not be recorded.");
}

export async function updateTimetableScanEntry(
  id: number,
  updates: Pick<TimetableScanEntry, "subject_title" | "day_of_week" | "start_time" | "end_time" | "location" | "needs_review">,
): Promise<void> {
  const result = await executeQuery({
    query: `UPDATE timetable_scan_entries SET subject_title = ?, day_of_week = ?, start_time = ?, end_time = ?, location = ?, needs_review = ?, user_edited = 1 WHERE id = ?`,
    params: [updates.subject_title, updates.day_of_week, updates.start_time, updates.end_time, updates.location, updates.needs_review ? 1 : 0, id],
  });
  if (!result.changes) throw new Error("The extracted entry could not be updated.");
}
