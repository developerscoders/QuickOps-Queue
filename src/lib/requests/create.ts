import type { DbHandle } from '@/lib/db/client';
import { requests } from '@/lib/db/schema';
import type { RequestDto } from '@/lib/types';
import type { CreateRequestInput } from '@/lib/validation';

/**
 * Creates an unassigned request. The ID and timestamp come from the server.
 * The next ID continues after the highest existing `R<n>` number.
 */
export function createRequest(handle: DbHandle, input: CreateRequestInput): RequestDto {
  const { db, sqlite } = handle;

  const run = sqlite.transaction((): RequestDto => {
    const rows = db.select({ id: requests.id }).from(requests).all();

    let highest = 100;
    for (const row of rows) {
      const match = /^R(\d+)$/.exec(row.id);
      if (match) highest = Math.max(highest, Number(match[1]));
    }

    const id = `R${highest + 1}`;
    const createdAt = new Date().toISOString();

    db.insert(requests)
      .values({
        id,
        title: input.title,
        priority: input.priority,
        createdAt,
        skill: input.skill,
        effortPoints: input.effortPoints,
        assignedAgentId: null,
        unassignedReason: null,
      })
      .run();

    return {
      id,
      title: input.title,
      priority: input.priority,
      createdAt,
      skill: input.skill,
      effortPoints: input.effortPoints,
      assignedAgentId: null,
      assignedAgentName: null,
      unassignedReason: null,
    };
  });

  return run();
}
