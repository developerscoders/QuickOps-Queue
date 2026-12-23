import type { AgentDto, ApiFailure, AssignSummaryDto, RequestDto } from '@/lib/types';
import type { CreateRequestInput } from '@/lib/validation';

export class ApiRequestError extends Error {
  code: string;
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, code: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type SuccessEnvelope = { ok: true } & Record<string, unknown>;

async function apiFetch<T extends SuccessEnvelope>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      cache: 'no-store',
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiRequestError(
      'Cannot reach the server. Check that the app is running, then try again.',
      'network_error',
      0,
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || typeof payload !== 'object' || (payload as { ok?: unknown }).ok !== true) {
    const failure = payload as Partial<ApiFailure> | null;
    throw new ApiRequestError(
      failure?.error?.message ?? `The request failed (status ${response.status}).`,
      failure?.error?.code ?? 'request_failed',
      response.status,
      failure?.error?.fieldErrors,
    );
  }

  return payload as T;
}

export const api = {
  getAgents: () => apiFetch<{ ok: true; agents: AgentDto[] }>('/api/agents').then((r) => r.agents),

  getRequests: () =>
    apiFetch<{ ok: true; requests: RequestDto[] }>('/api/requests').then((r) => r.requests),

  createRequest: (input: CreateRequestInput) =>
    apiFetch<{ ok: true; request: RequestDto }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((r) => r.request),

  runAssignment: () =>
    apiFetch<{ ok: true } & AssignSummaryDto>('/api/assign', { method: 'POST' }).then(
      ({ ok: _ok, ...summary }) => summary,
    ),
};
