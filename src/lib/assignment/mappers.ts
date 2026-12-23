import type { AssignmentAgent, AssignmentRequest } from './engine';

export function parseSkills(value: string | string[]): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function toEngineAgent(row: {
  id: string;
  name: string;
  skills: string | string[];
  capacity: number;
}): AssignmentAgent {
  return {
    id: row.id,
    name: row.name,
    skills: parseSkills(row.skills),
    capacity: row.capacity,
  };
}

export function toEngineRequest(row: {
  id: string;
  title?: string;
  priority: number;
  createdAt: string;
  skill: string;
  effortPoints: number;
  assignedAgentId: string | null;
  unassignedReason?: string | null;
}): AssignmentRequest {
  return {
    id: row.id,
    title: row.title,
    priority: row.priority,
    createdAt: row.createdAt,
    skill: row.skill,
    effortPoints: row.effortPoints,
    assignedAgentId: row.assignedAgentId ?? null,
    unassignedReason: row.unassignedReason ?? null,
  };
}
