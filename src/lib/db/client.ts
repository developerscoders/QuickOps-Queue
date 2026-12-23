import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

export type DbHandle = {
  sqlite: Database.Database;
  db: BetterSQLite3Database<typeof schema>;
};

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  skills TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity >= 0)
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 120),
  priority INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
  created_at TEXT NOT NULL,
  skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
  effort_points INTEGER NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
  assigned_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  unassigned_reason TEXT CHECK (unassigned_reason IN ('no_matching_skill', 'no_capacity')),
  CHECK (assigned_agent_id IS NULL OR unassigned_reason IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_requests_assigned_agent ON requests (assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_requests_queue ON requests (priority, created_at, id);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

/**
 * Opens a SQLite database and makes sure the tables exist. Safe to call on an
 * existing database: nothing is dropped or rewritten.
 */
export function createDatabase(dbPath: string): DbHandle {
  const isMemory = dbPath === ':memory:';
  if (!isMemory) fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const sqlite = new Database(dbPath);
  sqlite.pragma('foreign_keys = ON');
  if (!isMemory) sqlite.pragma('journal_mode = WAL');
  sqlite.exec(SCHEMA_SQL);

  return { sqlite, db: drizzle(sqlite, { schema }) };
}
