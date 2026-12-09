export interface ChunkedBackupFilePlugin {
  start(options: { filename: string }): Promise<{ sessionId: string; path: string }>;
  writeChunk(options: { sessionId: string; chunk: string }): Promise<void>;
  finish(options: { sessionId: string }): Promise<{ uri: string; size: number; sha256: string }>;
  cancel(options: { sessionId: string }): Promise<void>;
}

export interface SavedChunkedBackup {
  uri: string;
  size: number;
  sha256: string;
  path: string;
}

export const BACKUP_TRANSFER_CHUNK_CHARACTERS = 48 * 1024;

/**
 * Transfers backup JSON through small, sequential native bridge calls.
 * The final native step re-reads the selected document and verifies its SHA-256.
 */
export async function writeBackupInChunks(
  plugin: ChunkedBackupFilePlugin,
  filename: string,
  content: string,
): Promise<SavedChunkedBackup> {
  if (!content.length) throw new Error('The backup contains no data and was not saved.');

  const session = await plugin.start({ filename });
  let finished = false;
  try {
    let offset = 0;
    while (offset < content.length) {
      let end = Math.min(offset + BACKUP_TRANSFER_CHUNK_CHARACTERS, content.length);
      // Never split a UTF-16 surrogate pair between native bridge calls.
      if (end < content.length) {
        const last = content.charCodeAt(end - 1);
        const next = content.charCodeAt(end);
        if (last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end -= 1;
      }
      await plugin.writeChunk({ sessionId: session.sessionId, chunk: content.slice(offset, end) });
      offset = end;
    }

    const saved = await plugin.finish({ sessionId: session.sessionId });
    finished = true;
    const expectedBytes = new TextEncoder().encode(content).byteLength;
    if (!saved.uri || !saved.sha256 || saved.size !== expectedBytes) {
      throw new Error('The backup file did not pass its final size verification.');
    }
    return { ...saved, path: session.path };
  } catch (error) {
    if (!finished) await plugin.cancel({ sessionId: session.sessionId }).catch(() => undefined);
    throw error;
  }
}
