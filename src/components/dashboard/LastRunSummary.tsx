'use client';

import { ArrowRight, CircleCheck, Sparkles, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AssignSummaryDto } from '@/lib/types';
import { UNASSIGNED_REASON_LABELS } from '@/lib/types';
import { formatTime, pluralize } from '@/lib/utils';

export type LastRun = {
  summary: AssignSummaryDto;
  titles: Record<string, string>;
  skills: Record<string, string>;
  at: string;
};

type Props = {
  lastRun: LastRun;
  onDismiss: () => void;
};

export function LastRunSummary({ lastRun, onDismiss }: Props) {
  const { summary, titles, skills, at } = lastRun;
  const nothingNew = summary.newlyAssignedCount === 0;

  return (
    <section
      aria-labelledby="last-run-heading"
      aria-live="polite"
      className="rounded-2xl border border-accent/25 bg-[linear-gradient(180deg,rgba(56,189,248,0.08),rgba(12,20,36,0.6))] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="last-run-heading" className="text-base font-semibold text-ink">
              Last assignment run
            </h2>
            <p className="text-xs text-muted">Finished at {formatTime(at)}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onDismiss} aria-label="Dismiss last run summary">
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <p className="mt-4 text-sm text-soft">
        {nothingNew
          ? 'There were no new requests to assign. Existing assignments did not change.'
          : `${pluralize(summary.newlyAssignedCount, 'request')} moved to an agent this run. Existing assignments did not change.`}
      </p>

      {summary.newlyAssigned.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-xs font-medium uppercase tracking-wider text-positive">Newly assigned</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {summary.newlyAssigned.map((item) => (
              <li
                key={item.requestId}
                className="flex flex-col gap-0.5 rounded-lg border border-line bg-panel/70 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CircleCheck className="size-4 shrink-0 text-positive" aria-hidden="true" />
                  <span className="font-mono text-xs text-accent">{item.requestId}</span>
                  <span className="truncate text-ink">{titles[item.requestId] ?? 'Request'}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 pl-6 text-xs text-soft sm:pl-0">
                  <ArrowRight className="size-3.5 text-muted" aria-hidden="true" />
                  <span className="font-medium text-ink">{item.agentName}</span>
                  <span className="font-mono text-muted">({item.agentId})</span>
                  <span className="text-muted">·</span>
                  <span>
                    {item.effortPoints} {item.effortPoints === 1 ? 'pt' : 'pts'} used
                  </span>
                  <span className="text-muted">·</span>
                  <span>{item.agentRemainingAfter} left</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {summary.unassigned.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-xs font-medium uppercase tracking-wider text-warning">
            Still unassigned ({summary.unassigned.length})
          </h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {summary.unassigned.map((item) => {
              const skill = skills[item.requestId] ?? '';
              const label = UNASSIGNED_REASON_LABELS[item.reason];
              const plain =
                item.reason === 'no_matching_skill'
                  ? `No agent has the ${skill || 'required'} skill.`
                  : `Agents with the ${skill || 'required'} skill have no capacity left.`;
              return (
                <li
                  key={item.requestId}
                  className="flex flex-col gap-1 rounded-lg border border-line bg-panel/70 px-3 py-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
                    <span className="font-mono text-xs text-accent">{item.requestId}</span>
                    <span className="truncate text-ink">{titles[item.requestId] ?? 'Request'}</span>
                  </span>
                  <span className="pl-6 text-xs text-soft">
                    {plain} <span className="text-muted">({label})</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-sm text-positive">Every request now has an agent.</p>
      )}
    </section>
  );
}
