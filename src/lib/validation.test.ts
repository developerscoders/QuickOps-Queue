import { describe, expect, it } from 'vitest';
import { loadSeedFile, parseSeed } from '@/lib/seed';
import { collectFieldErrors, createRequestSchema } from '@/lib/validation';

const validInput = {
  title: 'Fix login redirect',
  priority: 2,
  skill: 'api',
  effortPoints: 3,
};

function errorFields(input: unknown): string[] {
  const result = createRequestSchema.safeParse(input);
  if (result.success) return [];
  return Object.keys(collectFieldErrors(result.error));
}

describe('createRequestSchema', () => {
  it('accepts a valid request and trims the title', () => {
    const result = createRequestSchema.safeParse({ ...validInput, title: '  Fix login redirect  ' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ ...validInput, title: 'Fix login redirect' });
    }
  });

  it('accepts priority values 1, 2 and 3', () => {
    for (const priority of [1, 2, 3]) {
      expect(createRequestSchema.safeParse({ ...validInput, priority }).success).toBe(true);
    }
  });

  it('accepts all four skills', () => {
    for (const skill of ['api', 'ui', 'data', 'security']) {
      expect(createRequestSchema.safeParse({ ...validInput, skill }).success).toBe(true);
    }
  });

  it('accepts effort points at the boundaries 1 and 5', () => {
    expect(createRequestSchema.safeParse({ ...validInput, effortPoints: 1 }).success).toBe(true);
    expect(createRequestSchema.safeParse({ ...validInput, effortPoints: 5 }).success).toBe(true);
  });

  it('rejects a title shorter than 3 characters or longer than 120 characters', () => {
    expect(createRequestSchema.safeParse({ ...validInput, title: 'ab' }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validInput, title: '  ab  ' }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validInput, title: 'a'.repeat(121) }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validInput, title: 'a'.repeat(120) }).success).toBe(true);
    expect(createRequestSchema.safeParse({ ...validInput, title: '' }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validInput, title: undefined }).success).toBe(false);
    expect(createRequestSchema.safeParse({ ...validInput, title: 12345 }).success).toBe(false);
  });

  it('rejects invalid priorities', () => {
    for (const priority of [0, 4, -1, 1.5, 'high', null, undefined]) {
      expect(createRequestSchema.safeParse({ ...validInput, priority }).success).toBe(false);
    }
  });

  it('rejects invalid skills', () => {
    for (const skill of ['API', 'design', '', null, undefined]) {
      expect(createRequestSchema.safeParse({ ...validInput, skill }).success).toBe(false);
    }
  });

  it('rejects effort points outside 1..5 and non-integers', () => {
    for (const effortPoints of [0, 6, -2, 2.5, 'abc', null, undefined]) {
      expect(createRequestSchema.safeParse({ ...validInput, effortPoints }).success).toBe(false);
    }
  });

  it('reports errors on the matching field names', () => {
    expect(errorFields({ ...validInput, title: 'x', priority: 9, skill: 'nope', effortPoints: 0 })).toEqual([
      'title',
      'priority',
      'skill',
      'effortPoints',
    ]);
    expect(errorFields({})).toEqual(['title', 'priority', 'skill', 'effortPoints']);
    expect(errorFields(null)).toEqual(['_form']);
  });
});

describe('seed schema', () => {
  it('loads and validates the supplied seed.json', () => {
    const seed = loadSeedFile();
    expect(seed.agents.map((a) => a.id)).toEqual(['A1', 'A2', 'A3']);
    expect(seed.requests.map((r) => r.id)).toEqual([
      'R101',
      'R102',
      'R103',
      'R104',
      'R105',
      'R106',
      'R107',
      'R108',
      'R109',
    ]);
    expect(seed.agents[0]).toEqual({ id: 'A1', name: 'Anika', skills: ['api', 'ui'], capacityPoints: 4 });
    expect(seed.requests[0]).toEqual({
      id: 'R101',
      title: 'Production API timeout',
      priority: 1,
      createdAt: '2026-11-10T09:00:00Z',
      skill: 'api',
      effortPoints: 3,
    });
  });

  it('rejects duplicate ids and invalid records', () => {
    const seed = loadSeedFile();
    expect(() => parseSeed({ ...seed, agents: [...seed.agents, seed.agents[0]] })).toThrow();
    expect(() => parseSeed({ ...seed, requests: [...seed.requests, seed.requests[0]] })).toThrow();
    expect(() => parseSeed({ ...seed, requests: [{ ...seed.requests[0], priority: 5 }] })).toThrow();
    expect(() => parseSeed({ ...seed, requests: [{ ...seed.requests[0], effortPoints: 9 }] })).toThrow();
    expect(() => parseSeed({ ...seed, requests: [{ ...seed.requests[0], skill: 'ops' }] })).toThrow();
    expect(() => parseSeed({ ...seed, requests: [{ ...seed.requests[0], createdAt: 'not-a-date' }] })).toThrow();
    expect(() => parseSeed({ ...seed, agents: [{ ...seed.agents[0], capacityPoints: -1 }] })).toThrow();
    expect(() => parseSeed({ agents: seed.agents, requests: [] })).toThrow();
  });
});
