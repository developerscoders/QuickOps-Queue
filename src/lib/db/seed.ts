import { eq } from 'drizzle-orm';
import type { SeedData } from '@/lib/validation';
import type { DbHandle } from './client';
import { agents, appMeta, requests } from './schema';

const SEED_KEY = 'seed_version';
const SEED_VERSION = '1';

function count(sqlite: DbHandle['sqlite'], table: 'agents' | 'requests'): number {
  return (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

/**
 * Inserts the seed data once. Later calls do nothing, so a restart never
 * duplicates rows and never overwrites existing or edited data. Seeded
 * requests start unassigned.
 */
export function seedDatabase(handle: DbHandle, seed: SeedData): { seeded: boolean } {
  const { db, sqlite } = handle;

  const run = sqlite.transaction((): { seeded: boolean } => {
    const marker = db.select().from(appMeta).where(eq(appMeta.key, SEED_KEY)).get();
    if (marker) return { seeded: false };

    // The marker is missing but data exists (for example an older database).
    // Keep that data and only write the marker.
    if (count(sqlite, 'agents') > 0 || count(sqlite, 'requests') > 0) {
      db.insert(appMeta).values({ key: SEED_KEY, value: SEED_VERSION }).run();
      return { seeded: false };
    }

    for (const agent of seed.agents) {
      db.insert(agents)
        .values({
          id: agent.id,
          name: agent.name,
          skills: JSON.stringify(agent.skills),
          capacity: agent.capacityPoints,
        })
        .run();
    }

    for (const request of seed.requests) {
      db.insert(requests)
        .values({
          id: request.id,
          title: request.title,
          priority: request.priority,
          createdAt: request.createdAt,
          skill: request.skill,
          effortPoints: request.effortPoints,
          assignedAgentId: null,
          unassignedReason: null,
        })
        .run();
    }

    db.insert(appMeta).values({ key: SEED_KEY, value: SEED_VERSION }).run();
    return { seeded: true };
  });

  return run();
}
