import { and, eq, isNull } from "drizzle-orm";
import type { DbHandle } from "@/lib/db/client";
import { agents as agentsTable, requests as requestsTable } from "@/lib/db/schema";
import type { AgentDto, AssignSummaryDto, Skill } from "@/lib/types";
import { planAssignment } from "./engine";
import { toEngineAgent, toEngineRequest } from "./mappers";

/**
 * Runs the assignment engine against the database inside one transaction.
 * Only rows that are still unassigned are written, so existing assignments
 * can never be reassigned. The whole run rolls back if any write fails.
 */
export function runAssignment(handle: DbHandle): AssignSummaryDto {
  const { db, sqlite } = handle;

  const execute = sqlite.transaction((): AssignSummaryDto => {
    const agentRows = db.select().from(agentsTable).orderBy(agentsTable.id).all();
    const requestRows = db.select().from(requestsTable).orderBy(requestsTable.id).all();

    const plan = planAssignment(agentRows.map(toEngineAgent), requestRows.map(toEngineRequest));

    for (const item of plan.assigned) {
      db.update(requestsTable)
        .set({ assignedAgentId: item.agentId, unassignedReason: null })
        .where(
          and(eq(requestsTable.id, item.requestId), isNull(requestsTable.assignedAgentId)),
        )
        .run();
    }

    for (const item of plan.unassigned) {
      db.update(requestsTable)
        .set({ unassignedReason: item.reason })
        .where(
          and(eq(requestsTable.id, item.requestId), isNull(requestsTable.assignedAgentId)),
        )
        .run();
    }

    return {
      newlyAssignedCount: plan.assigned.length,
      newlyAssigned: plan.assigned,
      unassigned: plan.unassigned,
      remainingUnassignedIds: plan.unassigned.map((item) => item.requestId),
      agents: plan.agents.map(
        (agent): AgentDto => ({ ...agent, skills: agent.skills as Skill[] }),
      ),
    };
  });

  return execute();
}
