import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { countAgents, countRequests, listAgents, listRequests } from '@/lib/assignment/queries';
import { runAssignment } from '@/lib/assignment/service';
import { createDatabase, type DbHandle } from '@/lib/db/client';
import { seedDatabase } from '@/lib/db/seed';
import { loadSeedFile } from '@/lib/seed';
import { createRequest } from '@/lib/requests/create';

let handle: DbHandle;

beforeEach(() => {
  handle = createDatabase(':memory:');
  seedDatabase(handle, loadSeedFile());
});

afterEach(() => {
  handle.sqlite.close();
});

function snapshot() {
  return {
    requests: handle.sqlite.prepare('SELECT * FROM requests ORDER BY id').all(),
    agents: handle.sqlite.prepare('SELECT * FROM agents ORDER BY id').all(),
  };
}

describe('seeding', () => {
  it('seeds the database exactly once', () => {
    expect(countAgents(handle)).toBe(3);
    expect(countRequests(handle)).toBe(9);

    const second = seedDatabase(handle, loadSeedFile());
    expect(second.seeded).toBe(false);
    expect(countAgents(handle)).toBe(3);
    expect(countRequests(handle)).toBe(9);
  });

  it('starts every seeded request as unassigned', () => {
    const requests = listRequests(handle);
    expect(requests).toHaveLength(9);
    for (const request of requests) {
      expect(request.assignedAgentId).toBeNull();
      expect(request.assignedAgentName).toBeNull();
      expect(request.unassignedReason).toBeNull();
    }
    for (const agent of listAgents(handle)) {
      expect(agent.usedCapacity).toBe(0);
      expect(agent.remainingCapacity).toBe(agent.capacity);
    }
  });

  it('does not overwrite existing data when seeding runs again', () => {
    handle.sqlite.prepare("UPDATE agents SET name = 'Renamed', capacity = 9 WHERE id = 'A1'").run();
    handle.sqlite.prepare("DELETE FROM requests WHERE id = 'R109'").run();

    expect(seedDatabase(handle, loadSeedFile()).seeded).toBe(false);

    const a1 = handle.sqlite.prepare("SELECT name, capacity FROM agents WHERE id = 'A1'").get() as {
      name: string;
      capacity: number;
    };
    expect(a1).toEqual({ name: 'Renamed', capacity: 9 });
    expect(countRequests(handle)).toBe(8);
  });
});

describe('runAssignment against SQLite', () => {
  it('applies the deterministic seed plan and stores it', () => {
    const summary = runAssignment(handle);

    expect(summary.newlyAssignedCount).toBe(6);
    expect(summary.newlyAssigned.map((a) => [a.requestId, a.agentId])).toEqual([
      ['R101', 'A2'],
      ['R103', 'A3'],
      ['R102', 'A1'],
      ['R107', 'A1'],
      ['R104', 'A2'],
      ['R109', 'A2'],
    ]);
    expect(summary.remainingUnassignedIds).toEqual(['R105', 'R106', 'R108']);
    expect(summary.unassigned).toEqual([
      { requestId: 'R105', reason: 'no_matching_skill' },
      { requestId: 'R106', reason: 'no_capacity' },
      { requestId: 'R108', reason: 'no_capacity' },
    ]);
    expect(summary.agents.map((a) => [a.id, a.usedCapacity, a.remainingCapacity])).toEqual([
      ['A1', 4, 0],
      ['A2', 5, 0],
      ['A3', 2, 1],
    ]);

    const stored = new Map(listRequests(handle).map((r) => [r.id, r]));
    expect(stored.get('R101')).toMatchObject({ assignedAgentId: 'A2', assignedAgentName: 'Dev', unassignedReason: null });
    expect(stored.get('R105')).toMatchObject({ assignedAgentId: null, unassignedReason: 'no_matching_skill' });
    expect(stored.get('R106')).toMatchObject({ assignedAgentId: null, unassignedReason: 'no_capacity' });
    expect(stored.get('R108')).toMatchObject({ assignedAgentId: null, unassignedReason: 'no_capacity' });

    const agents = listAgents(handle);
    expect(agents).toEqual(summary.agents);
  });

  it('is idempotent: a second run without new requests changes nothing', () => {
    runAssignment(handle);
    const before = snapshot();

    const second = runAssignment(handle);

    expect(second.newlyAssignedCount).toBe(0);
    expect(second.newlyAssigned).toEqual([]);
    expect(second.remainingUnassignedIds).toEqual(['R105', 'R106', 'R108']);
    expect(snapshot()).toEqual(before);
  });

  it('keeps existing assignments when new requests are added', () => {
    runAssignment(handle);
    const before = new Map(listRequests(handle).map((r) => [r.id, r]));

    // A3 (Mira) still has 1 capacity point and has the ui skill.
    const created = createRequest(handle, {
      title: 'Fix button spacing',
      priority: 3,
      skill: 'ui',
      effortPoints: 1,
    });
    expect(created).toMatchObject({
      id: 'R110',
      assignedAgentId: null,
      assignedAgentName: null,
      unassignedReason: null,
    });

    const summary = runAssignment(handle);

    expect(summary.newlyAssigned).toEqual([
      { requestId: 'R110', agentId: 'A3', agentName: 'Mira', effortPoints: 1, agentRemainingAfter: 0 },
    ]);
    expect(summary.newlyAssignedCount).toBe(1);

    const after = new Map(listRequests(handle).map((r) => [r.id, r]));
    for (const [id, request] of before) {
      expect(after.get(id)).toEqual(request);
    }
    expect(after.get('R110')).toMatchObject({ assignedAgentId: 'A3', unassignedReason: null });
    expect(listAgents(handle).find((a) => a.id === 'A3')).toMatchObject({ usedCapacity: 3, remainingCapacity: 0 });
  });

  it('rolls back every change when a write fails inside the transaction', () => {
    handle.sqlite.exec(`
      CREATE TRIGGER fail_assignment BEFORE UPDATE ON requests
      WHEN NEW.assigned_agent_id = 'A2'
      BEGIN
        SELECT RAISE(ABORT, 'simulated write failure');
      END;
    `);

    expect(() => runAssignment(handle)).toThrow(/simulated write failure/);

    for (const request of listRequests(handle)) {
      expect(request.assignedAgentId).toBeNull();
      expect(request.unassignedReason).toBeNull();
    }
  });
});

describe('createRequest', () => {
  it('generates sequential ids and an ISO timestamp on the server', () => {
    const first = createRequest(handle, { title: 'First new request', priority: 1, skill: 'api', effortPoints: 2 });
    const second = createRequest(handle, { title: 'Second new request', priority: 3, skill: 'ui', effortPoints: 1 });

    expect(first.id).toBe('R110');
    expect(second.id).toBe('R111');
    expect(first.title).toBe('First new request');
    expect(first.assignedAgentId).toBeNull();
    expect(first.unassignedReason).toBeNull();
    expect(Number.isNaN(Date.parse(first.createdAt))).toBe(false);
    expect(first.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(second.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(second.createdAt >= first.createdAt).toBe(true);
    expect(countRequests(handle)).toBe(11);
  });

  it('continues numbering after the highest existing id', () => {
    handle.sqlite.prepare("DELETE FROM requests WHERE id = 'R109'").run();
    const created = createRequest(handle, { title: 'After deletion', priority: 2, skill: 'data', effortPoints: 1 });
    expect(created.id).toBe('R109');
  });
});

describe('database constraints', () => {
  it('rejects invalid rows at the database level', () => {
    const insert = handle.sqlite.prepare(
      `INSERT INTO requests (id, title, priority, created_at, skill, effort_points, assigned_agent_id, unassigned_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const base = ['R900', 'Valid title', 1, '2026-01-01T00:00:00Z', 'api', 2, null, null];

    // Invalid effort points.
    expect(() => insert.run(...base.slice(0, 5), 6, null, null)).toThrow(/CHECK/);
    // Invalid priority.
    expect(() => insert.run(...base.slice(0, 2), 4, ...base.slice(3))).toThrow(/CHECK/);
    // Invalid skill.
    expect(() => insert.run(...base.slice(0, 4), 'ops', ...base.slice(5))).toThrow(/CHECK/);
    // Invalid unassigned reason.
    expect(() => insert.run(...base.slice(0, 7), 'busy')).toThrow(/CHECK/);
    // Assigned and unassigned at the same time.
    expect(() => insert.run(...base.slice(0, 6), 'A1', 'no_capacity')).toThrow(/CHECK/);
    // Unknown agent id (foreign key).
    expect(() => insert.run(...base.slice(0, 6), 'A99', null)).toThrow(/FOREIGN KEY/);
    // Negative agent capacity.
    expect(() => handle.sqlite.prepare("INSERT INTO agents (id, name, skills, capacity) VALUES ('A9', 'Bad', '[]', -1)").run()).toThrow(
      /CHECK/,
    );
  });
});
