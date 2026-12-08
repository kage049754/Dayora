export interface BackupFileStat {
  size: number;
}

export interface BackupFileWriter {
  writeFile(options: { path: string; data: string; directory: string; recursive: true }): Promise<{ uri?: string }>;
  stat(options: { path: string; directory: string }): Promise<BackupFileStat>;
}

/** Writes a complete JSON backup and verifies the persisted byte count. */
export async function writeAndVerifyBackupFile(options: {
  writer: BackupFileWriter;
  path: string;
  data: string;
  directory: string;
}): Promise<string> {
  const { writer, path, data, directory } = options;
  const saved = await writer.writeFile({ path, data, directory, recursive: true });
  const verified = await writer.stat({ path, directory });
  const expectedBytes = new TextEncoder().encode(data).byteLength;
  if (typeof saved.uri !== 'string' || saved.uri.length === 0
      || !Number.isSafeInteger(verified.size) || verified.size < expectedBytes) {
    throw new Error('The backup file could not be verified after saving.');
  }
  return path;
}
