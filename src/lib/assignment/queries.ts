import type { DbHandle } from '@/lib/db/client';
import { agents, requests } from '@/lib/db/schema';
import type { AgentDto, RequestDto, Skill, UnassignedReason } from '@/lib/types';
import { compareQueueOrder, summarizeAgents } from './engine';
import { parseSkills, toEngineAgent, toEngineRequest } from './mappers';

export function countAgents(handle: DbHandle): number {
  return handle.db.select({ id: agents.id }).from(agents).all().length;
}

export function countRequests(handle: DbHandle): number {
  return handle.db.select({ id: requests.id }).from(requests).all().length;
}

/** Agents with live workload, computed from the assigned requests. */
export function listAgents(handle: DbHandle): AgentDto[] {
  const agentRows = handle.db.select().from(agents).all();
  const requestRows = handle.db.select().from(requests).all();

  return summarizeAgents(agentRows.map(toEngineAgent), requestRows.map(toEngineRequest)).map((agent) => ({
    ...agent,
    skills: agent.skills as Skill[],
  }));
}

/** Requests in queue order: priority, createdAt, ID. */
export function listRequests(handle: DbHandle): RequestDto[] {
  const agentRows = handle.db.select().from(agents).all();
  const requestRows = handle.db.select().from(requests).all();
  const names = new Map(agentRows.map((agent) => [agent.id, agent.name]));

  return requestRows
    .map(
      (row): RequestDto => ({
        id: row.id,
        title: row.title,
        priority: row.priority,
        createdAt: row.createdAt,
        skill: row.skill as Skill,
        effortPoints: row.effortPoints,
        assignedAgentId: row.assignedAgentId ?? null,
        assignedAgentName: row.assignedAgentId ? names.get(row.assignedAgentId) ?? row.assignedAgentId : null,
        unassignedReason: (row.unassignedReason as UnassignedReason | null) ?? null,
      }),
    )
    .sort(compareQueueOrder);
}

export function getAgentSkills(handle: DbHandle, agentId: string): Skill[] {
  const row = handle.db.select().from(agents).all().find((agent) => agent.id === agentId);
  return (row ? parseSkills(row.skills) : []) as Skill[];
}
