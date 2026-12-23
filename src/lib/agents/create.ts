import { eq } from "drizzle-orm";
import type { DbHandle } from "@/lib/db/client";
import { agents } from "@/lib/db/schema";
import type { AgentDto, Skill } from "@/lib/types";
import type { CreateAgentInput } from "@/lib/validation";

export class AgentExistsError extends Error {
  constructor(id: string) {
    super(`Agent ${id} already exists.`);
    this.name = "AgentExistsError";
  }
}

/**
 * Adds an agent with the supplied id (or the next `A<n>` id when omitted).
 * New agents start with no assigned work.
 */
export function createAgent(handle: DbHandle, input: CreateAgentInput): AgentDto {
  const { db, sqlite } = handle;

  const run = sqlite.transaction((): AgentDto => {
    let id = input.id;

    if (!id) {
      const rows = db.select({ id: agents.id }).from(agents).all();
      let highest = 0;
      for (const row of rows) {
        const match = /^A(\d+)$/.exec(row.id);
        if (match) highest = Math.max(highest, Number(match[1]));
      }
      id = `A${highest + 1}`;
    } else {
      const existing = db.select({ id: agents.id }).from(agents).where(eq(agents.id, id)).get();
      if (existing) throw new AgentExistsError(id);
    }

    db.insert(agents)
      .values({
        id,
        name: input.name,
        skills: JSON.stringify(input.skills),
        capacity: input.capacity,
      })
      .run();

    return {
      id,
      name: input.name,
      skills: input.skills as Skill[],
      capacity: input.capacity,
      usedCapacity: 0,
      remainingCapacity: input.capacity,
    };
  });

  return run();
}
