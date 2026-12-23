'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  Gauge,
  Inbox,
  LoaderCircle,
  Play,
  Plus,
  RefreshCw,
  Users,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { AgentCard } from '@/components/dashboard/AgentCard';
import { AssignmentRules } from '@/components/dashboard/AssignmentRules';
import { CreateRequestDialog } from '@/components/dashboard/CreateRequestDialog';
import { LastRunSummary, type LastRun } from '@/components/dashboard/LastRunSummary';
import { RequestQueue, type QueueFilters } from '@/components/dashboard/RequestQueue';
import { api } from '@/lib/client-api';
import type { AgentDto, RequestDto } from '@/lib/types';

type LoadStatus = 'loading' | 'ready' | 'error';

const ALL_FILTERS: QueueFilters = { priority: 'all', assignment: 'all', skill: 'all', query: '' };

function pageError(error: unknown): string {
  return error instanceof Error ? error.message : 'Cannot load the queue.';
}

export function Dashboard() {
  const [agents, setAgents] = useState<AgentDto[]>([]);
  const [requests, setRequests] = useState<RequestDto[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filters, setFilters] = useState<QueueFilters>(ALL_FILTERS);
  const [lastRun, setLastRun] = useState<LastRun | null>(null);

  const loadIdRef = useRef(0);

  const fetchLists = useCallback(async () => {
    const [nextAgents, nextRequests] = await Promise.all([api.getAgents(), api.getRequests()]);
    return { nextAgents, nextRequests };
  }, []);

  const load = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    setStatus('loading');
    setErrorMessage('');
    try {
      const { nextAgents, nextRequests } = await fetchLists();
      if (loadId !== loadIdRef.current) return;
      setAgents(nextAgents);
      setRequests(nextRequests);
      setStatus('ready');
    } catch (error) {
      if (loadId !== loadIdRef.current) return;
      setErrorMessage(pageError(error));
      setStatus('error');
    }
  }, [fetchLists]);

  const refresh = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    try {
      const { nextAgents, nextRequests } = await fetchLists();
      if (loadId !== loadIdRef.current) return;
      setAgents(nextAgents);
      setRequests(nextRequests);
    } catch (error) {
      toast.error('Could not refresh the queue', { description: pageError(error) });
    }
  }, [fetchLists]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRunAssignment() {
    if (assigning || status !== 'ready') return;
    setAssigning(true);
    try {
      const titles = Object.fromEntries(requests.map((request) => [request.id, request.title]));
      const skills = Object.fromEntries(requests.map((request) => [request.id, request.skill]));
      const summary = await api.runAssignment();
      setLastRun({ summary, titles, skills, at: new Date().toISOString() });
      await refresh();

      if (summary.newlyAssignedCount === 0) {
        toast.info('No new requests were assigned', {
          description:
            summary.remainingUnassignedIds.length > 0
              ? 'Existing assignments did not change. The unassigned requests still need a matching agent or more capacity.'
              : 'Existing assignments did not change.',
        });
      } else {
        toast.success(
          `${summary.newlyAssignedCount} ${summary.newlyAssignedCount === 1 ? 'request' : 'requests'} assigned`,
          {
            description:
              summary.remainingUnassignedIds.length > 0
                ? `${summary.remainingUnassignedIds.length} still unassigned. See the reasons in the summary.`
                : 'Every request now has an agent.',
          },
        );
      }
    } catch (error) {
      toast.error('Assignment did not run', {
        description: error instanceof Error ? error.message : 'Try again.',
      });
    } finally {
      setAssigning(false);
    }
  }

  function handleCreated(request: RequestDto) {
    setLastRun(null);
    toast.success(`Request ${request.id} added`, {
      description: 'It is unassigned. Run assignment to give it to an agent.',
    });
    if (filters.assignment === 'assigned') setFilters(ALL_FILTERS);
    void refresh();
  }

  const filteredRequests = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    return requests.filter((request) => {
      if (filters.priority !== 'all' && request.priority !== Number(filters.priority)) return false;
      if (filters.assignment === 'assigned' && request.assignedAgentId === null) return false;
      if (filters.assignment === 'unassigned' && request.assignedAgentId !== null) return false;
      if (filters.skill !== 'all' && request.skill !== filters.skill) return false;
      if (
        query &&
        !`${request.id} ${request.title} ${request.skill} ${request.assignedAgentName ?? ''}`
          .toLowerCase()
          .includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [requests, filters]);

  const stats = useMemo(() => {
    const total = requests.length;
    const assigned = requests.filter((request) => request.assignedAgentId !== null).length;
    const remaining = agents.reduce((sum, agent) => sum + agent.remainingCapacity, 0);
    const capacity = agents.reduce((sum, agent) => sum + agent.capacity, 0);
    return { total, assigned, unassigned: total - assigned, remaining, capacity };
  }, [requests, agents]);

  const isInitialLoading = status === 'loading' && agents.length === 0 && requests.length === 0;
  const filtersActive =
    filters.priority !== 'all' ||
    filters.assignment !== 'all' ||
    filters.skill !== 'all' ||
    filters.query.trim().length > 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              className="flex size-9 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent shadow-[0_0_24px_-6px_rgba(56,189,248,0.6)]"
              aria-hidden="true"
            >
              <Zap className="size-4.5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">QuickOps</p>
              <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Operations Queue
              </h1>
            </div>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-soft">
            Route incoming work to the right agent. Requests wait in the queue until you run assignment.
            Each request goes to the eligible agent with the most capacity left.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => void handleRunAssignment()}
            disabled={assigning || status !== 'ready'}
          >
            {assigning ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="size-4" aria-hidden="true" />
            )}
            {assigning ? 'Assigning…' : 'Run Assignment'}
          </Button>
          <Button onClick={() => setDialogOpen(true)} disabled={status === 'loading' || status === 'error'}>
            <Plus className="size-4" aria-hidden="true" />
            Add Request
          </Button>
        </div>
      </header>

      {status === 'error' ? (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-4 rounded-2xl border border-critical/35 bg-critical/10 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-critical" aria-hidden="true" />
            <div>
              <p className="font-medium text-ink">The queue could not be loaded</p>
              <p className="mt-1 text-sm text-soft">{errorMessage}</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => void load()} className="w-fit shrink-0">
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : null}

      {isInitialLoading ? (
        <LoadingSkeleton />
      ) : status === 'ready' || agents.length > 0 || requests.length > 0 ? (
        <>
          <section aria-label="Queue summary" className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard
              label="Total requests"
              value={stats.total}
              hint={stats.total === 1 ? '1 in the queue' : `${stats.total} in the queue`}
              icon={<Inbox className="size-4" aria-hidden="true" />}
              tone="accent"
            />
            <StatCard
              label="Assigned"
              value={stats.assigned}
              hint={stats.total === 0 ? 'None yet' : `${Math.round((stats.assigned / stats.total) * 100)}% of the queue`}
              icon={<CircleCheck className="size-4" aria-hidden="true" />}
              tone="positive"
            />
            <StatCard
              label="Unassigned"
              value={stats.unassigned}
              hint={
                stats.unassigned === 0
                  ? 'Nothing waiting'
                  : agents.some((agent) => agent.remainingCapacity > 0)
                    ? 'Run assignment to route them'
                    : 'Waiting for capacity'
              }
              icon={<CircleDashed className="size-4" aria-hidden="true" />}
              tone={stats.unassigned === 0 ? 'muted' : 'warning'}
            />
            <StatCard
              label="Remaining capacity"
              value={stats.remaining}
              hint={`of ${stats.capacity} points across ${agents.length} ${agents.length === 1 ? 'agent' : 'agents'}`}
              icon={<Gauge className="size-4" aria-hidden="true" />}
              tone={stats.remaining === 0 ? 'critical' : 'accent'}
            />
          </section>

          {lastRun ? (
            <div className="mt-6">
              <LastRunSummary lastRun={lastRun} onDismiss={() => setLastRun(null)} />
            </div>
          ) : null}

          <section aria-labelledby="agents-heading" className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="agents-heading" className="text-lg font-semibold text-ink">
                  Agent workload
                </h2>
                <p className="mt-1 text-sm text-soft">
                  Capacity is shared across every request assigned to an agent.
                </p>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Users className="size-3.5" aria-hidden="true" />
                {agents.length} {agents.length === 1 ? 'agent' : 'agents'}
              </p>
            </div>
            {agents.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line bg-panel/60 px-5 py-8 text-center text-sm text-muted">
                No agents found.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {agents.map((agent) => (
                  <AgentCard key={agent.id} agent={agent} />
                ))}
              </div>
            )}
          </section>

          <div className="mt-8">
            <RequestQueue
              requests={filteredRequests}
              totalCount={requests.length}
              filters={filters}
              onFiltersChange={setFilters}
              onClearFilters={() => setFilters(ALL_FILTERS)}
              onAddRequest={() => setDialogOpen(true)}
            />
          </div>

          <div className="mt-8">
            <AssignmentRules />
          </div>

          {filtersActive ? (
            <p className="mt-4 text-center text-xs text-muted">
              Filters are active. The numbers above always show the full queue.
            </p>
          ) : null}
        </>
      ) : null}

      <CreateRequestDialog open={dialogOpen} onOpenChange={setDialogOpen} onCreated={handleCreated} />
    </div>
  );
}

type StatTone = 'accent' | 'positive' | 'warning' | 'critical' | 'muted';

const STAT_TONE: Record<StatTone, string> = {
  accent: 'border-line bg-panel text-accent',
  positive: 'border-line bg-panel text-positive',
  warning: 'border-line bg-panel text-warning',
  critical: 'border-line bg-panel text-critical',
  muted: 'border-line bg-panel text-muted',
};

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  tone: StatTone;
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${STAT_TONE[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold leading-none tracking-tight text-ink sm:text-4xl">{value}</p>
      <p className="mt-2 text-xs text-soft">{hint}</p>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="mt-8">
      <span className="sr-only">Loading the queue…</span>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="rounded-2xl border border-line bg-panel p-5">
            <div className="animate-ops-pulse h-3 w-24 rounded bg-line" />
            <div className="animate-ops-pulse mt-4 h-8 w-14 rounded bg-line" />
            <div className="animate-ops-pulse mt-3 h-3 w-32 rounded bg-line" />
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="rounded-2xl border border-line bg-panel p-5">
            <div className="flex items-center gap-3">
              <div className="animate-ops-pulse size-10 rounded-xl bg-line" />
              <div className="flex-1">
                <div className="animate-ops-pulse h-4 w-24 rounded bg-line" />
                <div className="animate-ops-pulse mt-2 h-3 w-10 rounded bg-line" />
              </div>
            </div>
            <div className="animate-ops-pulse mt-5 h-2 w-full rounded-full bg-line" />
            <div className="animate-ops-pulse mt-3 h-3 w-40 rounded bg-line" />
          </div>
        ))}
      </div>
      <div className="mt-8 rounded-2xl border border-line bg-panel p-5">
        <div className="animate-ops-pulse h-5 w-36 rounded bg-line" />
        <div className="mt-5 flex flex-col gap-3">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="animate-ops-pulse h-11 w-full rounded-lg bg-line" />
          ))}
        </div>
      </div>
    </div>
  );
}
