import { Badge } from '@/components/ui/badge';
import type { AgentDto } from '@/lib/types';
import { cn } from '@/lib/utils';

export function AgentCard({ agent }: { agent: AgentDto }) {
  const usedPercent = agent.capacity > 0 ? Math.min(100, Math.round((agent.usedCapacity / agent.capacity) * 100)) : 0;
  const isFull = agent.remainingCapacity === 0;

  return (
    <article className="rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 text-sm font-semibold text-accent"
            aria-hidden="true"
          >
            {agent.name.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <h3 className="text-base font-semibold leading-tight text-ink">{agent.name}</h3>
            <p className="font-mono text-xs text-muted">{agent.id}</p>
          </div>
        </div>
        <div className="text-right">
          <p className={cn('text-xl font-semibold leading-none', isFull ? 'text-critical' : 'text-accent')}>
            {agent.remainingCapacity}
          </p>
          <p className="mt-1 text-xs text-muted">of {agent.capacity} pts left</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {agent.skills.map((skill) => (
          <Badge key={skill} tone="neutral" className="font-mono">
            {skill}
          </Badge>
        ))}
        {isFull ? <Badge tone="critical">Full</Badge> : null}
      </div>

      <div className="mt-4">
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={`${agent.name} capacity used`}
          aria-valuemin={0}
          aria-valuemax={agent.capacity}
          aria-valuenow={agent.usedCapacity}
          aria-valuetext={`${agent.usedCapacity} of ${agent.capacity} points used, ${agent.remainingCapacity} remaining`}
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-500',
              isFull
                ? 'bg-gradient-to-r from-critical to-warning'
                : 'bg-gradient-to-r from-accent-strong to-accent',
            )}
            style={{ width: `${usedPercent}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span>
            {agent.usedCapacity} of {agent.capacity} points used
          </span>
          <span>{usedPercent}%</span>
        </div>
      </div>
    </article>
  );
}
