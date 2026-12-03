import { executeQuery } from '../connection';
import type { TimetableImage } from '../models';

const COLUMNS = 'id, display_name, relative_path, mime_type, image_width, image_height, file_size, file_checksum, created_at, updated_at';

export async function getTimetableImages(): Promise<TimetableImage[]> {
  const result = await executeQuery({
    query: `SELECT ${COLUMNS} FROM timetable_images ORDER BY created_at DESC, id DESC`,
  });
  return (result.results ?? []) as TimetableImage[];
}

export async function getTimetableImage(id: number): Promise<TimetableImage | undefined> {
  const result = await executeQuery({
    query: `SELECT ${COLUMNS} FROM timetable_images WHERE id = ?`,
    params: [id],
  });
  return result.results?.[0] as TimetableImage | undefined;
}

export type NewTimetableImage = Omit<TimetableImage, 'id' | 'created_at' | 'updated_at'>;

export async function createTimetableImage(image: NewTimetableImage): Promise<TimetableImage> {
  const result = await executeQuery({
    query: `INSERT INTO timetable_images (display_name, relative_path, mime_type, image_width, image_height, file_size, file_checksum, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    params: [image.display_name, image.relative_path, image.mime_type, image.image_width, image.image_height, image.file_size, image.file_checksum],
  });
  if (!result.lastId || !result.changes) throw new Error('Picture metadata was not saved');
  const created = await getTimetableImage(result.lastId);
  if (!created) throw new Error('Saved picture metadata could not be read back');
  return created;
}

export async function updateTimetableImage(id: number, image: NewTimetableImage): Promise<TimetableImage> {
  const result = await executeQuery({
    query: `UPDATE timetable_images SET display_name = ?, relative_path = ?, mime_type = ?, image_width = ?, image_height = ?, file_size = ?, file_checksum = ?, updated_at = datetime('now') WHERE id = ?`,
    params: [image.display_name, image.relative_path, image.mime_type, image.image_width, image.image_height, image.file_size, image.file_checksum, id],
  });
  if (!result.changes) throw new Error('Picture metadata was not updated');
  const updated = await getTimetableImage(id);
  if (!updated) throw new Error('Updated picture metadata could not be read back');
  return updated;
}

export async function deleteTimetableImageRecord(id: number): Promise<boolean> {
  const result = await executeQuery({ query: 'DELETE FROM timetable_images WHERE id = ?', params: [id] });
  return Boolean(result.changes);
}
