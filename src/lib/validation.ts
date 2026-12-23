import { z } from 'zod';

export const SKILL_VALUES = ['api', 'ui', 'data', 'security'] as const;

const titleField = z
  .string({ error: 'Enter a title.' })
  .trim()
  .min(3, 'Use at least 3 characters.')
  .max(120, 'Use 120 characters or fewer.');

const priorityField = z
  .number({ error: 'Choose a priority.' })
  .int('Choose priority 1, 2 or 3.')
  .min(1, 'Choose priority 1, 2 or 3.')
  .max(3, 'Choose priority 1, 2 or 3.');

const skillField = z.enum(SKILL_VALUES, { error: 'Choose a skill.' });

const effortField = z
  .number({ error: 'Enter effort points.' })
  .int('Use a whole number from 1 to 5.')
  .min(1, 'Use a whole number from 1 to 5.')
  .max(5, 'Use a whole number from 1 to 5.');

export const createRequestSchema = z.object({
  title: titleField,
  priority: priorityField,
  skill: skillField,
  effortPoints: effortField,
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;

export function collectFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : '_form';
    if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

// ---------------------------------------------------------------------------
// Seed schema (seed.json is the source of truth)
// ---------------------------------------------------------------------------

const seedDateField = z
  .string({ error: 'Use an ISO date string.' })
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Use an ISO date string.');

export const seedAgentSchema = z
  .object({
    id: z.string().trim().min(1),
    name: z.string().trim().min(1),
    skills: z.array(skillField).min(1),
    capacityPoints: z.number().int().min(0),
  })
  .strict();

export const seedRequestSchema = z
  .object({
    id: z.string().trim().min(1),
    title: titleField,
    priority: priorityField,
    createdAt: seedDateField,
    skill: skillField,
    effortPoints: effortField,
  })
  .strict();

export const seedSchema = z
  .object({
    agents: z.array(seedAgentSchema).min(1),
    requests: z.array(seedRequestSchema).min(1),
  })
  .strict()
  .superRefine((seed, ctx) => {
    const agentIds = new Set<string>();
    seed.agents.forEach((agent, index) => {
      if (agentIds.has(agent.id)) {
        ctx.addIssue({ code: 'custom', path: ['agents', index, 'id'], message: `Duplicate agent id: ${agent.id}` });
      }
      agentIds.add(agent.id);
    });

    const requestIds = new Set<string>();
    seed.requests.forEach((request, index) => {
      if (requestIds.has(request.id)) {
        ctx.addIssue({ code: 'custom', path: ['requests', index, 'id'], message: `Duplicate request id: ${request.id}` });
      }
      requestIds.add(request.id);
    });
  });

export type SeedData = z.infer<typeof seedSchema>;

export function parseSeed(input: unknown): SeedData {
  const result = seedSchema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'seed'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid seed data: ${details}`);
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// Agent creation
// ---------------------------------------------------------------------------

export const createAgentSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,20}$/, 'Use 1-20 letters, digits, dashes or underscores.')
    .optional(),
  name: z.string().trim().min(1, 'Enter a name.').max(60, 'Use 60 characters or fewer.'),
  skills: z.array(skillField).min(1, 'Choose at least one skill.'),
  capacity: z
    .number({ error: 'Enter a capacity.' })
    .int('Use a whole number.')
    .min(0, 'Capacity cannot be negative.')
    .max(100, 'Capacity must be 100 or less.'),
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
