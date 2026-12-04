import { executeQuery } from "../connection";
import { ClassSchedule } from "../models";

export async function getAllClasses(): Promise<ClassSchedule[]> {
  const result: any = await executeQuery({
    query: "SELECT id, title, day_of_week, start_time, end_time, room, week_type, created_at, updated_at FROM class_schedule ORDER BY day_of_week ASC, start_time ASC",
    params: [],
  });
  return (result?.results ?? []) as ClassSchedule[];
}

export async function getClassById(id: number): Promise<ClassSchedule | undefined> {
  const result: any = await executeQuery({
    query: "SELECT id, title, day_of_week, start_time, end_time, room, week_type, created_at, updated_at FROM class_schedule WHERE id = ?",
    params: [id],
  });
  return (result?.results?.[0] ?? undefined) as ClassSchedule | undefined;
}

export async function createClass(
  item: Omit<ClassSchedule, "id" | "created_at" | "updated_at">,
): Promise<ClassSchedule> {
  const result = await executeQuery({
    query: "INSERT INTO class_schedule (title, day_of_week, start_time, end_time, room, week_type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))",
    params: [item.title, item.day_of_week, item.start_time, item.end_time, item.room ?? null, item.week_type ?? 'every'],
  });
  if (!result.lastId || !result.changes) throw new Error("Class insert was not confirmed");
  const created = await getClassById(result.lastId);
  if (!created) throw new Error("Inserted class could not be read back");
  return created;
}

export async function updateClass(
  id: number,
  updates: Partial<Omit<ClassSchedule, "id" | "created_at" | "updated_at">>,
): Promise<boolean> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (updates.title !== undefined) { sets.push("title = ?"); params.push(updates.title); }
  if (updates.day_of_week !== undefined) { sets.push("day_of_week = ?"); params.push(updates.day_of_week); }
  if (updates.start_time !== undefined) { sets.push("start_time = ?"); params.push(updates.start_time); }
  if (updates.end_time !== undefined) { sets.push("end_time = ?"); params.push(updates.end_time); }
  if (updates.room !== undefined) { sets.push("room = ?"); params.push(updates.room || null); }
  if (updates.week_type !== undefined) { sets.push("week_type = ?"); params.push(updates.week_type); }
  if (sets.length === 0) return false;

  sets.push("updated_at = datetime('now')");
  params.push(id);
  const result: any = await executeQuery({
    query: `UPDATE class_schedule SET ${sets.join(", ")} WHERE id = ?`,
    params: params as any[],
  });
  return Boolean(result?.changes && result.changes > 0);
}

export async function deleteClass(id: number): Promise<boolean> {
  const result: any = await executeQuery({
    query: "DELETE FROM class_schedule WHERE id = ?",
    params: [id],
  });
  return Boolean(result?.changes && result.changes > 0);
}
