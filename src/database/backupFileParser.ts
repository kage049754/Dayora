/** Parses a selected DayFlow backup and gives actionable errors for incomplete files. */
export function parseBackupFileContent(content: string): unknown {
  if (!content.trim()) {
    throw new Error('The selected backup file is empty. It may not have finished saving. Create a new backup and try again.');
  }

  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new Error('The selected backup file is incomplete or corrupted. Do not restore this file. Create a new backup and try again.');
  }
}
