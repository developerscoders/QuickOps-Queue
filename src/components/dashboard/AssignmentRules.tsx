import { ListOrdered } from 'lucide-react';

const RULES: Array<{ title: string; detail: string }> = [
  {
    title: 'Only unassigned requests are processed',
    detail: 'A request that already has an agent keeps that agent. An assignment never changes later.',
  },
  {
    title: 'Requests are handled in a fixed order',
    detail: 'Priority 1 comes first, then priority 2, then priority 3. Within the same priority, the oldest request goes first. If both are equal, the lower request ID goes first.',
  },
  {
    title: 'Only eligible agents are considered',
    detail: 'An agent is eligible when they have the needed skill and enough capacity points left for the full effort of the request.',
  },
  {
    title: 'The agent with the most room left wins',
    detail: 'Among eligible agents, the request goes to the agent with the highest remaining capacity after the assignment. If two agents end with the same capacity, the lower agent ID wins. Capacity is shared by all requests, and it never goes below zero.',
  },
  {
    title: 'Unassigned requests get a clear reason',
    detail: 'If no agent has the skill, the reason is "No agent has this skill". If an agent has the skill but not enough capacity, the reason is "No agent has enough capacity left".',
  },
  {
    title: 'Running again is safe',
    detail: 'A second run with no new requests changes nothing. New requests get the capacity that is still free.',
  },
];

export function AssignmentRules() {
  return (
    <section aria-labelledby="rules-heading" className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-lg border border-line-strong bg-raised text-accent">
          <ListOrdered className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="rules-heading" className="text-base font-semibold text-ink">
            How assignment works
          </h2>
          <p className="text-xs text-muted">The same rules run every time you press Run Assignment.</p>
        </div>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {RULES.map((rule, index) => (
          <li key={rule.title} className="flex gap-3 rounded-xl border border-line/70 bg-raised/40 p-3.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-accent/25 bg-accent/10 font-mono text-xs font-semibold text-accent">
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-medium text-ink">{rule.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-soft">{rule.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
