import os from 'node:os';
import path from 'node:path';
import { loadSeedFile } from '@/lib/seed';
import { createDatabase, type DbHandle } from './client';
import { seedDatabase } from './seed';

export type { DbHandle };

const globalForDb = globalThis as unknown as { __opsQueueDb?: DbHandle };

/**
 * Where the SQLite file lives.
 *
 * - `DATABASE_PATH` wins when set (use an absolute path on serverless hosts).
 * - On Vercel the deployment filesystem is read-only and only the OS temp
 *   directory is writable, so the database goes to `/tmp`.
 * - Locally it stays in `data/ops-queue.db` inside the project.
 */
export function resolveDatabasePath(): string {
  const fromEnv = process.env.DATABASE_PATH?.trim();
  if (fromEnv) return fromEnv;

  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'ops-queue.db');
  }

  return path.join(process.cwd(), 'data', 'ops-queue.db');
}

/**
 * One shared database handle per server process. The schema is created and
 * the seed is applied only when the marker is missing.
 */
export function getDbHandle(): DbHandle {
  if (!globalForDb.__opsQueueDb) {
    const handle = createDatabase(resolveDatabasePath());
    seedDatabase(handle, loadSeedFile());
    globalForDb.__opsQueueDb = handle;
  }
  return globalForDb.__opsQueueDb;
}
