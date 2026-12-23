import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

/**
 * Drizzle table definitions. The matching CHECK constraints and indexes are
 * created by the idempotent SQL in `client.ts`, because Drizzle's SQLite
 * builder does not emit CHECK constraints.
 */

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** JSON array of skill names, for example ["api","ui"]. */
  skills: text('skills').notNull(),
  capacity: integer('capacity').notNull(),
});

export const requests = sqliteTable('requests', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  priority: integer('priority').notNull(),
  createdAt: text('created_at').notNull(),
  skill: text('skill').notNull(),
  effortPoints: integer('effort_points').notNull(),
  assignedAgentId: text('assigned_agent_id').references(() => agents.id, {
    onDelete: 'restrict',
    onUpdate: 'cascade',
  }),
  unassignedReason: text('unassigned_reason'),
});

export const appMeta = sqliteTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
