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

async function* toSegments(content: string | AsyncIterable<string>): AsyncGenerator<string> {
  if (typeof content === 'string') {
    yield content;
    return;
  }
  yield* content;
}

/**
 * Transfers JSON segments through small, sequential native bridge calls.
 * Accepts an async generator so large backups never need one giant JSON string.
 * The native finish step re-reads the selected document and verifies SHA-256.
 */
export async function writeBackupInChunks(
  plugin: ChunkedBackupFilePlugin,
  filename: string,
  content: string | AsyncIterable<string>,
): Promise<SavedChunkedBackup> {
  if (typeof content === 'string' && !content.length) throw new Error('The backup contains no data and was not saved.');
  const session = await plugin.start({ filename });
  let finished = false;
  let expectedBytes = 0;
  const encoder = new TextEncoder();

  try {
    for await (const segment of toSegments(content)) {
      let offset = 0;
      while (offset < segment.length) {
        let end = Math.min(offset + BACKUP_TRANSFER_CHUNK_CHARACTERS, segment.length);
        // Never split a UTF-16 surrogate pair between native bridge calls.
        if (end < segment.length) {
          const last = segment.charCodeAt(end - 1);
          const next = segment.charCodeAt(end);
          if (last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end -= 1;
        }
        const chunk = segment.slice(offset, end);
        await plugin.writeChunk({ sessionId: session.sessionId, chunk });
        expectedBytes += encoder.encode(chunk).byteLength;
        offset = end;
      }
    }

    if (expectedBytes === 0) throw new Error('The backup contains no data and was not saved.');
    const saved = await plugin.finish({ sessionId: session.sessionId });
    finished = true;
    if (!saved.uri || !saved.sha256 || saved.size !== expectedBytes) {
      throw new Error('The backup file did not pass its final size verification.');
    }
    return { ...saved, path: session.path };
  } catch (error) {
    if (!finished) await plugin.cancel({ sessionId: session.sessionId }).catch(() => undefined);
    throw error;
  }
}
