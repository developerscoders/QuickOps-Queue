import { describe, expect, it } from 'vitest';
import { loadSeedFile } from '@/lib/seed';
import {
  compareQueueOrder,
  planAssignment,
  sortRequestsForQueue,
  summarizeAgents,
  type AssignmentAgent,
  type AssignmentRequest,
} from './engine';

function agent(id: string, skills: string[], capacity: number, name = `Agent ${id}`): AssignmentAgent {
  return { id, name, skills, capacity };
}

function request(
  id: string,
  skill: string,
  effortPoints: number,
  options: { priority?: number; createdAt?: string; assignedAgentId?: string | null } = {},
): AssignmentRequest {
  return {
    id,
    priority: options.priority ?? 2,
    createdAt: options.createdAt ?? '2026-01-01T00:00:00Z',
    skill,
    effortPoints,
    assignedAgentId: options.assignedAgentId ?? null,
  };
}

describe('planAssignment', () => {
  it('returns no_matching_skill when no agent has the required skill', () => {
    const plan = planAssignment(
      [agent('A1', ['api', 'ui'], 4), agent('A2', ['data'], 5)],
      [request('R1', 'security', 1, { priority: 1 })],
    );

    expect(plan.assigned).toEqual([]);
    expect(plan.unassigned).toEqual([{ requestId: 'R1', reason: 'no_matching_skill' }]);
  });

  it('returns no_capacity when agents have the skill but not enough remaining capacity', () => {
    const plan = planAssignment(
      [agent('A1', ['api'], 2), agent('A2', ['api'], 1)],
      [request('R1', 'api', 3)],
    );

    expect(plan.assigned).toEqual([]);
    expect(plan.unassigned).toEqual([{ requestId: 'R1', reason: 'no_capacity' }]);
  });

  it('chooses the eligible agent with the highest remaining capacity after the assignment', () => {
    const plan = planAssignment(
      [agent('A1', ['api'], 5), agent('A2', ['api'], 4), agent('A3', ['ui'], 9)],
      [request('R1', 'api', 2)],
    );

    // A1: 5 - 2 = 3 left, A2: 4 - 2 = 2 left. A1 wins. A3 has no api skill.
    expect(plan.assigned).toEqual([
      { requestId: 'R1', agentId: 'A1', agentName: 'Agent A1', effortPoints: 2, agentRemainingAfter: 3 },
    ]);
    expect(plan.agents.find((a) => a.id === 'A1')).toMatchObject({ usedCapacity: 2, remainingCapacity: 3 });
    expect(plan.agents.find((a) => a.id === 'A3')).toMatchObject({ usedCapacity: 0, remainingCapacity: 9 });
  });

  it('breaks ties by the lowest agent id', () => {
    const equalCapacity = planAssignment(
      [agent('A2', ['api'], 4), agent('A1', ['api'], 4)],
      [request('R1', 'api', 2)],
    );
    expect(equalCapacity.assigned[0]).toMatchObject({ agentId: 'A1', agentRemainingAfter: 2 });

    // Both agents end with 2 remaining after the request, even though their
    // starting capacities differ. A1 has the lower id and must win.
    const equalRemainingAfter = planAssignment(
      [
        agent('A1', ['api'], 5),
        agent('A2', ['api'], 4),
        agent('A3', ['ui'], 10),
      ],
      [request('R0', 'api', 1, { priority: 1 }), request('R1', 'api', 2, { priority: 2 })],
    );
    // R0: A1 goes 5->4, A2 stays 4. After R0: A1 4 left, A2 4 left.
    // R1: A1 4-2=2, A2 4-2=2. Tie -> A1.
    // But wait: R0 alone would pick A1 (after 4 > after 3). Confirm both steps.
    expect(equalRemainingAfter.assigned).toEqual([
      { requestId: 'R0', agentId: 'A1', agentName: 'Agent A1', effortPoints: 1, agentRemainingAfter: 4 },
      { requestId: 'R1', agentId: 'A1', agentName: 'Agent A1', effortPoints: 2, agentRemainingAfter: 2 },
    ]);
  });

  it('breaks ties using the lowest agent id when remaining capacity after assignment is equal', () => {
    const plan = planAssignment(
      [agent('A2', ['api'], 4), agent('A1', ['api'], 4)],
      [request('R1', 'api', 2)],
    );
    expect(plan.assigned[0].agentId).toBe('A1');
  });

  it('sorts requests by priority, then createdAt, then request id', () => {
    const singleSlot = [agent('A1', ['api'], 1)];
    const requests = [
      request('R-low', 'api', 1, { priority: 3, createdAt: '2026-01-01T00:00:00Z' }),
      request('R-new', 'api', 1, { priority: 1, createdAt: '2026-01-02T00:00:00Z' }),
      request('R-old', 'api', 1, { priority: 1, createdAt: '2026-01-01T00:00:00Z' }),
    ];
    const plan = planAssignment(singleSlot, requests);
    // Priority 1 beats priority 3. Between the two priority 1 requests, the
    // older one wins and takes the only capacity.
    expect(plan.assigned.map((a) => a.requestId)).toEqual(['R-old']);
    expect(plan.unassigned).toEqual([
      { requestId: 'R-new', reason: 'no_capacity' },
      { requestId: 'R-low', reason: 'no_capacity' },
    ]);

    // Same priority and createdAt: lowest request id first.
    const sorted = sortRequestsForQueue([
      request('R2', 'api', 1, { priority: 1, createdAt: '2026-01-01T00:00:00Z' }),
      request('R1', 'api', 1, { priority: 1, createdAt: '2026-01-01T00:00:00Z' }),
    ]);
    expect(sorted.map((r) => r.id)).toEqual(['R1', 'R2']);
    expect(compareQueueOrder(request('R1', 'api', 1, { priority: 2 }), request('R2', 'api', 1, { priority: 1 }))).toBeGreaterThan(0);
  });

  it('never changes existing assignments and counts their capacity', () => {
    const agents = [agent('A1', ['api'], 10), agent('A2', ['api'], 2)];
    const requests = [
      // Already assigned to the weaker agent A2. Must stay on A2.
      request('R1', 'api', 2, { priority: 1, assignedAgentId: 'A2' }),
      // A2 is now full. A1 has 10 left, so this request goes to A1.
      request('R2', 'api', 3, { priority: 2 }),
    ];

    const plan = planAssignment(agents, requests);

    expect(plan.assigned).toEqual([
      { requestId: 'R2', agentId: 'A1', agentName: 'Agent A1', effortPoints: 3, agentRemainingAfter: 7 },
    ]);
    expect(plan.unassigned).toEqual([]);
    expect(plan.assigned.some((a) => a.requestId === 'R1')).toBe(false);
    expect(plan.agents.find((a) => a.id === 'A2')).toMatchObject({ usedCapacity: 2, remainingCapacity: 0 });
    expect(plan.agents.find((a) => a.id === 'A1')).toMatchObject({ usedCapacity: 3, remainingCapacity: 7 });
  });

  it('does not change state when run again without new requests', () => {
    const agents = [agent('A1', ['api'], 3), agent('A2', ['data'], 3)];
    const requests = [
      request('R1', 'api', 2, { priority: 1 }),
      request('R2', 'api', 2, { priority: 2 }),
      request('R3', 'security', 1, { priority: 1 }),
    ];

    const first = planAssignment(agents, requests);
    expect(first.assigned.map((a) => a.requestId)).toEqual(['R1']);
    expect(first.unassigned).toEqual([
      { requestId: 'R3', reason: 'no_matching_skill' },
      { requestId: 'R2', reason: 'no_capacity' },
    ]);

    const afterRequests = requests.map((r) => {
      const assignment = first.assigned.find((a) => a.requestId === r.id);
      const unassigned = first.unassigned.find((u) => u.requestId === r.id);
      return {
        ...r,
        assignedAgentId: assignment ? assignment.agentId : r.assignedAgentId,
        unassignedReason: unassigned ? unassigned.reason : undefined,
      };
    });

    const second = planAssignment(agents, afterRequests);
    expect(second.assigned).toEqual([]);
    expect(second.unassigned).toEqual(first.unassigned);
    expect(second.agents).toEqual(first.agents);
  });

  it('never lets capacity become negative and shares capacity across requests', () => {
    const agents = [agent('A1', ['api'], 5)];
    const requests = [
      request('R1', 'api', 3, { priority: 1 }),
      request('R2', 'api', 2, { priority: 2 }),
      request('R3', 'api', 1, { priority: 3 }),
      request('R4', 'api', 5, { priority: 4 }),
    ];

    const plan = planAssignment(agents, requests);

    expect(plan.assigned.map((a) => a.requestId)).toEqual(['R1', 'R2']);
    expect(plan.unassigned).toEqual([
      { requestId: 'R3', reason: 'no_capacity' },
      { requestId: 'R4', reason: 'no_capacity' },
    ]);
    const workload = plan.agents[0];
    expect(workload).toMatchObject({ usedCapacity: 5, remainingCapacity: 0 });
    expect(workload.remainingCapacity).toBeGreaterThanOrEqual(0);
    for (const assignment of plan.assigned) {
      expect(assignment.agentRemainingAfter).toBeGreaterThanOrEqual(0);
    }
  });

  it('clamps remaining capacity at zero when existing assignments already exceed capacity', () => {
    const agents = [agent('A1', ['api'], 3)];
    const requests = [
      request('R1', 'api', 3, { priority: 1, assignedAgentId: 'A1' }),
      request('R2', 'api', 2, { assignedAgentId: 'A1' }),
      request('R3', 'api', 1, { priority: 1 }),
    ];

    const plan = planAssignment(agents, requests);

    expect(plan.assigned).toEqual([]);
    expect(plan.unassigned).toEqual([{ requestId: 'R3', reason: 'no_capacity' }]);
    expect(plan.agents[0].remainingCapacity).toBe(0);
  });

  it('matches the expected result for the supplied seed data', () => {
    const seed = loadSeedFile();
    const agents = seed.agents.map((a) => ({ id: a.id, name: a.name, skills: a.skills, capacity: a.capacityPoints }));
    const requests = seed.requests.map((r) => ({
      id: r.id,
      priority: r.priority,
      createdAt: r.createdAt,
      skill: r.skill,
      effortPoints: r.effortPoints,
      assignedAgentId: null,
    }));

    const plan = planAssignment(agents, requests);

    expect(plan.assigned.map((a) => [a.requestId, a.agentId])).toEqual([
      ['R101', 'A2'],
      ['R103', 'A3'],
      ['R102', 'A1'],
      ['R107', 'A1'],
      ['R104', 'A2'],
      ['R109', 'A2'],
    ]);
    expect(plan.unassigned).toEqual([
      { requestId: 'R105', reason: 'no_matching_skill' },
      { requestId: 'R106', reason: 'no_capacity' },
      { requestId: 'R108', reason: 'no_capacity' },
    ]);
    expect(plan.agents).toEqual([
      {
        id: 'A1',
        name: 'Anika',
        skills: ['api', 'ui'],
        capacity: 4,
        usedCapacity: 4,
        remainingCapacity: 0,
      },
      {
        id: 'A2',
        name: 'Dev',
        skills: ['api', 'data'],
        capacity: 5,
        usedCapacity: 5,
        remainingCapacity: 0,
      },
      {
        id: 'A3',
        name: 'Mira',
        skills: ['ui', 'data'],
        capacity: 3,
        usedCapacity: 2,
        remainingCapacity: 1,
      },
    ]);
  });
});

describe('summarizeAgents', () => {
  it('computes used and remaining capacity from assigned requests only', () => {
    const summaries = summarizeAgents(
      [agent('A1', ['api'], 4), agent('A2', ['ui'], 3)],
      [
        request('R1', 'api', 3, { assignedAgentId: 'A1' }),
        request('R2', 'api', 1),
        request('R3', 'ui', 2, { assignedAgentId: 'A2' }),
      ],
    );

    expect(summaries).toEqual([
      { id: 'A1', name: 'Agent A1', skills: ['api'], capacity: 4, usedCapacity: 3, remainingCapacity: 1 },
      { id: 'A2', name: 'Agent A2', skills: ['ui'], capacity: 3, usedCapacity: 2, remainingCapacity: 1 },
    ]);
  });
});
