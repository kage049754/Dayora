export interface SqlStatement {
  query: string;
  params: unknown[];
}

export interface AtomicBatchAdapter {
  begin: () => Promise<void>;
  run: (statement: SqlStatement) => Promise<void>;
  commit: () => Promise<void>;
  rollback: () => Promise<void>;
}

/** Executes a batch atomically and never masks the original failure with a rollback error. */
export async function runAtomicBatch(statements: readonly SqlStatement[], adapter: AtomicBatchAdapter): Promise<void> {
  let began = false;
  try {
    await adapter.begin();
    began = true;
    for (const statement of statements) await adapter.run(statement);
    await adapter.commit();
  } catch (error) {
    if (began) {
      try {
        await adapter.rollback();
      } catch {
        // Preserve the operation/commit error; callers can log rollback diagnostics separately.
      }
    }
    throw error;
  }
}
