'use client';

import { CircleCheck, CircleDashed, Inbox, Search, TriangleAlert, X } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SKILLS, UNASSIGNED_REASON_LABELS, type RequestDto, type Skill } from '@/lib/types';
import { cn } from '@/lib/utils';

export type QueueFilters = {
  priority: 'all' | '1' | '2' | '3';
  assignment: 'all' | 'assigned' | 'unassigned';
  skill: 'all' | Skill;
  query: string;
};

type Props = {
  requests: RequestDto[];
  totalCount: number;
  filters: QueueFilters;
  onFiltersChange: (next: QueueFilters) => void;
  onClearFilters: () => void;
  onAddRequest: () => void;
};

const PRIORITY_META: Record<number, { label: string; short: string; tone: BadgeProps['tone'] }> = {
  1: { label: 'Priority 1 · Urgent', short: 'P1', tone: 'critical' },
  2: { label: 'Priority 2 · Normal', short: 'P2', tone: 'warning' },
  3: { label: 'Priority 3 · Low', short: 'P3', tone: 'muted' },
};

const SKILL_LABEL: Record<string, string> = {
  api: 'API',
  ui: 'UI',
  data: 'Data',
  security: 'Security',
};

function PriorityBadge({ priority }: { priority: number }) {
  const meta = PRIORITY_META[priority] ?? { label: `Priority ${priority}`, short: `P${priority}`, tone: 'neutral' as const };
  return (
    <Badge tone={meta.tone} title={meta.label}>
      {meta.short}
    </Badge>
  );
}

function StatusCell({ request }: { request: RequestDto }) {
  if (request.assignedAgentId) {
    return (
      <div className="flex flex-col gap-1">
        <Badge tone="positive" className="w-fit">
          <CircleCheck className="size-3.5" aria-hidden="true" />
          {request.assignedAgentName ?? request.assignedAgentId}
        </Badge>
        <span className="text-xs text-muted">
          Agent <span className="font-mono">{request.assignedAgentId}</span>
        </span>
      </div>
    );
  }

  if (request.unassignedReason) {
    return (
      <div className="flex flex-col gap-1">
        <Badge tone="warning" className="w-fit whitespace-normal text-left">
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {UNASSIGNED_REASON_LABELS[request.unassignedReason]}
        </Badge>
        <span className="text-xs text-muted">Unassigned</span>
      </div>
    );
  }

  return (
    <Badge tone="muted" className="w-fit">
      <CircleDashed className="size-3.5" aria-hidden="true" />
      Awaiting assignment run
    </Badge>
  );
}

const selectClass =
  'h-10 w-full rounded-lg border border-line-strong bg-raised px-3 text-sm text-ink transition-colors hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto';

export function RequestQueue({
  requests,
  totalCount,
  filters,
  onFiltersChange,
  onClearFilters,
  onAddRequest,
}: Props) {
  const filtersActive =
    filters.priority !== 'all' ||
    filters.assignment !== 'all' ||
    filters.skill !== 'all' ||
    filters.query.trim().length > 0;
  const visibleCount = requests.length;

  return (
    <section aria-labelledby="queue-heading" className="rounded-2xl border border-line bg-panel">
      <div className="flex flex-col gap-4 border-b border-line p-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 id="queue-heading" className="text-lg font-semibold text-ink">
            Request queue
          </h2>
          <p className="mt-1 text-sm text-soft">
            Ordered by priority, then age, then request ID. Filters only change what you see.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
          <div>
            <label htmlFor="filter-search" className="mb-1 block text-xs font-medium text-muted">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={filters.query}
                onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
                placeholder="ID, title or agent…"
                className="h-10 w-full rounded-lg border border-line-strong bg-raised pl-9 pr-3 text-sm text-ink placeholder:text-muted transition-colors hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-52"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-priority" className="mb-1 block text-xs font-medium text-muted">
              Priority
            </label>
            <select
              id="filter-priority"
              className={selectClass}
              value={filters.priority}
              onChange={(event) =>
                onFiltersChange({ ...filters, priority: event.target.value as QueueFilters['priority'] })
              }
            >
              <option value="all">All priorities</option>
              <option value="1">Priority 1 · Urgent</option>
              <option value="2">Priority 2 · Normal</option>
              <option value="3">Priority 3 · Low</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-skill" className="mb-1 block text-xs font-medium text-muted">
              Skill
            </label>
            <select
              id="filter-skill"
              className={selectClass}
              value={filters.skill}
              onChange={(event) =>
                onFiltersChange({ ...filters, skill: event.target.value as QueueFilters['skill'] })
              }
            >
              <option value="all">All skills</option>
              {SKILLS.map((skill) => (
                <option key={skill} value={skill}>
                  {SKILL_LABEL[skill] ?? skill}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-assignment" className="mb-1 block text-xs font-medium text-muted">
              Assignment
            </label>
            <select
              id="filter-assignment"
              className={selectClass}
              value={filters.assignment}
              onChange={(event) =>
                onFiltersChange({ ...filters, assignment: event.target.value as QueueFilters['assignment'] })
              }
            >
              <option value="all">All requests</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </div>

          {filtersActive ? (
            <Button variant="ghost" size="md" onClick={onClearFilters}>
              <X className="size-4" aria-hidden="true" />
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-raised text-accent">
            <Inbox className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-medium text-ink">No requests yet</p>
            <p className="mt-1 text-sm text-soft">Add a request to start the queue.</p>
          </div>
          <Button className="mt-1" onClick={onAddRequest}>
            Add request
          </Button>
        </div>
      ) : visibleCount === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-raised text-muted">
            <Inbox className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-medium text-ink">No requests match these filters</p>
            <p className="mt-1 text-sm text-soft">
              {totalCount === 1 ? '1 request is hidden.' : `${totalCount} requests are hidden.`} Clear the
              filters to see the full queue.
            </p>
          </div>
          <Button variant="secondary" className="mt-1" onClick={onClearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <p className="px-5 pt-4 text-xs text-muted" aria-live="polite">
            Showing {visibleCount} of {totalCount} {totalCount === 1 ? 'request' : 'requests'}
          </p>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto px-5 pb-5 pt-2 md:block">
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-muted">
                  <th scope="col" className="border-b border-line py-2.5 pr-4 font-medium">
                    Request
                  </th>
                  <th scope="col" className="border-b border-line px-4 py-2.5 font-medium">
                    Priority
                  </th>
                  <th scope="col" className="border-b border-line px-4 py-2.5 font-medium">
                    Skill
                  </th>
                  <th scope="col" className="border-b border-line px-4 py-2.5 font-medium">
                    Effort
                  </th>
                  <th scope="col" className="border-b border-line py-2.5 pl-4 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id} className="align-top transition-colors hover:bg-raised/60">
                    <td className="border-b border-line/70 py-3.5 pr-4">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-accent">{request.id}</span>
                        <span className="font-medium text-ink">{request.title}</span>
                      </div>
                    </td>
                    <td className="border-b border-line/70 px-4 py-3.5">
                      <PriorityBadge priority={request.priority} />
                    </td>
                    <td className="border-b border-line/70 px-4 py-3.5">
                      <Badge tone="neutral">{SKILL_LABEL[request.skill] ?? request.skill}</Badge>
                    </td>
                    <td className="border-b border-line/70 px-4 py-3.5 whitespace-nowrap">
                      <span className="font-mono text-ink">{request.effortPoints}</span>
                      <span className="text-muted"> {request.effortPoints === 1 ? 'pt' : 'pts'}</span>
                    </td>
                    <td className="border-b border-line/70 py-3.5 pl-4">
                      <StatusCell request={request} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="flex flex-col gap-3 p-4 md:hidden">
            {requests.map((request) => (
              <li key={request.id} className="rounded-xl border border-line bg-raised/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-accent">{request.id}</p>
                    <p className="mt-0.5 font-medium text-ink">{request.title}</p>
                  </div>
                  <PriorityBadge priority={request.priority} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge tone="neutral">{SKILL_LABEL[request.skill] ?? request.skill}</Badge>
                  <span>
                    <span className="font-mono text-ink">{request.effortPoints}</span>{' '}
                    {request.effortPoints === 1 ? 'pt' : 'pts'}
                  </span>
                </div>
                <div className={cn('mt-3 border-t border-line pt-3')}>
                  <StatusCell request={request} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
