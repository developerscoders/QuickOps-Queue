/**
 * Deterministic assignment engine. This file is pure: it has no database,
 * network or framework imports, so it can be tested on its own.
 */

export type UnassignedReason = 'no_matching_skill' | 'no_capacity';

export interface AssignmentAgent {
  id: string;
  name: string;
  skills: string[];
  capacity: number;
}

export interface AssignmentRequest {
  id: string;
  title?: string;
  priority: number;
  createdAt: string;
  skill: string;
  effortPoints: number;
  assignedAgentId: string | null;
  unassignedReason?: string | null;
}

export interface AgentWorkload {
  id: string;
  name: string;
  skills: string[];
  capacity: number;
  usedCapacity: number;
  remainingCapacity: number;
}

export interface RequestAssignment {
  requestId: string;
  agentId: string;
  agentName: string;
  effortPoints: number;
  agentRemainingAfter: number;
}

export interface UnassignedResult {
  requestId: string;
  reason: UnassignedReason;
}

export interface AssignmentResult {
  assigned: RequestAssignment[];
  unassigned: UnassignedResult[];
  agents: AgentWorkload[];
}

/** Plain code-unit compare. It does not depend on the machine locale. */
function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function compareCreatedAt(a: string, b: string): number {
  const aTime = Date.parse(a);
  const bTime = Date.parse(b);
  if (!Number.isNaN(aTime) && !Number.isNaN(bTime) && aTime !== bTime) {
    return aTime - bTime;
  }
  return compareText(a, b);
}

/** Queue order: priority ascending (1 first), createdAt ascending, request ID ascending. */
export function compareQueueOrder(
  a: Pick<AssignmentRequest, 'id' | 'priority' | 'createdAt'>,
  b: Pick<AssignmentRequest, 'id' | 'priority' | 'createdAt'>,
): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  const byDate = compareCreatedAt(a.createdAt, b.createdAt);
  if (byDate !== 0) return byDate;
  return compareText(a.id, b.id);
}

export function sortRequestsForQueue<T extends Pick<AssignmentRequest, 'id' | 'priority' | 'createdAt'>>(
  requests: T[],
): T[] {
  return [...requests].sort(compareQueueOrder);
}

/**
 * Workload per agent. Only assigned requests count. Remaining capacity is
 * clamped at zero, so it can never be negative.
 */
export function summarizeAgents(
  agents: AssignmentAgent[],
  requests: Pick<AssignmentRequest, 'assignedAgentId' | 'effortPoints'>[],
): AgentWorkload[] {
  const used = new Map<string, number>();
  for (const agent of agents) used.set(agent.id, 0);

  for (const request of requests) {
    if (!request.assignedAgentId) continue;
    if (!used.has(request.assignedAgentId)) continue;
    used.set(request.assignedAgentId, used.get(request.assignedAgentId)! + Math.max(0, request.effortPoints));
  }

  return agents.map((agent) => {
    const usedCapacity = used.get(agent.id) ?? 0;
    return {
      id: agent.id,
      name: agent.name,
      skills: [...agent.skills],
      capacity: agent.capacity,
      usedCapacity,
      remainingCapacity: Math.max(0, agent.capacity - usedCapacity),
    };
  });
}

/**
 * Plans one assignment run without changing the input objects.
 *
 * Rules:
 *  A. Only unassigned requests are processed. Existing assignments stay as they are.
 *  B. Requests are handled in queue order (priority, createdAt, ID).
 *  C. An agent is eligible when it has the skill and enough remaining capacity.
 *  D. The eligible agent with the highest remaining capacity after the
 *     assignment wins. A tie goes to the lowest agent ID.
 *  E. Unassigned reasons are exactly `no_matching_skill` or `no_capacity`.
 *  F. Capacity is shared and never goes below zero.
 */
export function planAssignment(
  agents: AssignmentAgent[],
  requests: AssignmentRequest[],
): AssignmentResult {
  const agentById = new Map(agents.map((agent) => [agent.id, agent]));

  // Capacity already in use by requests that are assigned before this run.
  const assignedEffort = new Map<string, number>();
  for (const agent of agents) assignedEffort.set(agent.id, 0);
  for (const request of requests) {
    if (!request.assignedAgentId) continue;
    if (!agentById.has(request.assignedAgentId)) continue;
    assignedEffort.set(
      request.assignedAgentId,
      assignedEffort.get(request.assignedAgentId)! + Math.max(0, request.effortPoints),
    );
  }

  const remaining = new Map<string, number>();
  for (const agent of agents) {
    remaining.set(agent.id, Math.max(0, agent.capacity - (assignedEffort.get(agent.id) ?? 0)));
  }

  const assigned: RequestAssignment[] = [];
  const unassigned: UnassignedResult[] = [];

  for (const request of sortRequestsForQueue(requests)) {
    // Rule A: existing assignments are immutable.
    if (request.assignedAgentId) continue;

    const effort = request.effortPoints;

    // Rule C: eligible agents have the skill and enough remaining capacity.
    const eligible = agents.filter(
      (agent) => agent.skills.includes(request.skill) && (remaining.get(agent.id) ?? 0) >= effort,
    );

    if (eligible.length === 0) {
      // Rule E: no agent has the skill at all, or the skill exists but not enough capacity.
      const skillExists = agents.some((agent) => agent.skills.includes(request.skill));
      unassigned.push({ requestId: request.id, reason: skillExists ? 'no_capacity' : 'no_matching_skill' });
      continue;
    }

    // Rule D: highest remaining capacity after the assignment, then lowest ID.
    const winner = [...eligible].sort((a, b) => {
      const aAfter = (remaining.get(a.id) ?? 0) - effort;
      const bAfter = (remaining.get(b.id) ?? 0) - effort;
      if (aAfter !== bAfter) return bAfter - aAfter;
      return compareText(a.id, b.id);
    })[0];

    const after = Math.max(0, (remaining.get(winner.id) ?? 0) - effort);
    remaining.set(winner.id, after);
    assignedEffort.set(winner.id, (assignedEffort.get(winner.id) ?? 0) + effort);

    assigned.push({
      requestId: request.id,
      agentId: winner.id,
      agentName: winner.name,
      effortPoints: effort,
      agentRemainingAfter: after,
    });
  }

  // Rule F: workload is always derived from the assigned requests, clamped at zero.
  const workloads: AgentWorkload[] = agents.map((agent) => {
    const usedCapacity = assignedEffort.get(agent.id) ?? 0;
    return {
      id: agent.id,
      name: agent.name,
      skills: [...agent.skills],
      capacity: agent.capacity,
      usedCapacity,
      remainingCapacity: Math.max(0, agent.capacity - usedCapacity),
    };
  });

  return { assigned, unassigned, agents: workloads };
}
