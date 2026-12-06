export interface StagedRestoreFile<TFile> {
  file: TFile;
  key: number;
  path: string;
}

/**
 * Stages media before replacing database rows. Old media is only deleted after
 * the database transaction succeeds; staged files are removed on any failure.
 */
export async function stageMediaAndCommit<TFile>(options: {
  files: readonly TFile[];
  oldPaths: readonly string[];
  getKey: (file: TFile) => number;
  stage: (file: TFile) => Promise<string>;
  commit: (staged: ReadonlyMap<number, string>) => Promise<void>;
  remove: (path: string) => Promise<void>;
}): Promise<ReadonlyMap<number, string>> {
  const staged = new Map<number, string>();
  try {
    for (const file of options.files) {
      const key = options.getKey(file);
      if (staged.has(key)) throw new Error('Duplicate restore media identifier.');
      staged.set(key, await options.stage(file));
    }
    await options.commit(staged);
  } catch (error) {
    await Promise.all(Array.from(staged.values()).map((path) => options.remove(path).catch(() => undefined)));
    throw error;
  }

  const retainedPaths = new Set(staged.values());
  await Promise.all(options.oldPaths
    .filter((path) => !retainedPaths.has(path))
    .map((path) => options.remove(path).catch(() => undefined)));
  return staged;
}
