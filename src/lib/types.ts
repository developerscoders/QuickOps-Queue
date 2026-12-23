import type { UnassignedReason } from './assignment/engine';

export type { UnassignedReason };

export type Skill = 'api' | 'ui' | 'data' | 'security';

export const SKILLS: readonly Skill[] = ['api', 'ui', 'data', 'security'];
export const PRIORITIES = [1, 2, 3] as const;

export type Priority = (typeof PRIORITIES)[number];

export const UNASSIGNED_REASON_LABELS: Record<UnassignedReason, string> = {
  no_matching_skill: 'No agent has this skill',
  no_capacity: 'No agent has enough capacity left',
};

export type AgentDto = {
  id: string;
  name: string;
  skills: Skill[];
  capacity: number;
  usedCapacity: number;
  remainingCapacity: number;
};

export type RequestDto = {
  id: string;
  title: string;
  priority: number;
  createdAt: string;
  skill: Skill;
  effortPoints: number;
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  unassignedReason: UnassignedReason | null;
};

export type AssignSummaryDto = {
  newlyAssignedCount: number;
  newlyAssigned: Array<{
    requestId: string;
    agentId: string;
    agentName: string;
    effortPoints: number;
    agentRemainingAfter: number;
  }>;
  unassigned: Array<{ requestId: string; reason: UnassignedReason }>;
  remainingUnassignedIds: string[];
  agents: AgentDto[];
};

export type ApiFailure = {
  ok: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string>;
  };
};
