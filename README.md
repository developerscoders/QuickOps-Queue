# Ops Queue (QuickOps)

A Next.js 15 + TypeScript ops queue dashboard backed by SQLite (better-sqlite3) and
Drizzle ORM. Incoming requests are routed to agents using a deterministic,
skill- and capacity-aware assignment algorithm.

## Quick start

Requirements: Node.js 18.18+ (tested on Node 24), npm.

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:3000> (the dashboard is also served at `/dashboard`).

On the first request the server creates `data/ops-queue.db`, applies the schema
and seeds it from `seed.json`. Seeding is idempotent: restarts and repeated
requests never duplicate or overwrite data.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Next.js dev server with Turbopack on `http://127.0.0.1:3000` |
| `npm run build` | Production build (type-checks, compiles) |
| `npm start` | Serve the production build on `http://127.0.0.1:3000` |
| `npm test` | Run the Vitest suite (33 tests) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:init` | Create the SQLite file, apply schema, seed once |

Environment variables (optional):

- `DATABASE_PATH` — SQLite file path (default `data/ops-queue.db`).

> **Note:** `next dev` and `next build`/`next start` share the `.next` directory. Stop the
> dev server before running `npm run build`, and stop the production server before starting
> the dev server — otherwise requests can fail with `Cannot find module './<chunk>.js'`.
> Delete `.next` while no server is running if it ever gets into a mixed state.

## Deploying on Vercel

Vercel's serverless functions run on a **read-only filesystem** except for the OS temp
directory. The default `data/ops-queue.db` path therefore fails with
`EROFS: read-only file system, mkdir '/var/task/data'`. To handle this:

- When `VERCEL` is set, the database path automatically resolves to
  `os.tmpdir()/ops-queue.db` (`/tmp/ops-queue.db` on Vercel).
- `seed.json` is imported as a bundled module, so it is always present in the function
  even if file tracing misses it.
- `DATABASE_PATH` still overrides both when you have a writable path.

**Persistence caveat:** `/tmp` on Vercel is ephemeral and per-instance. Data (assignments,
new requests) lives only as long as that warm function instance — cold starts reseed the
queue and separate instances do not share state. For durable production data, deploy the
app on a host with a persistent disk (Railway, Render, Fly.io, a VPS) with `DATABASE_PATH`
set, or replace SQLite with a hosted database (Turso/libSQL, Neon Postgres, Supabase, etc.).

## Features

- **Seed data from `seed.json`**: 3 agents and 9 requests; every request starts unassigned.
- **Assignment engine**: priority/createdAt/id ordering, skill + remaining capacity eligibility,
  capacity balancing with lowest-id tie-break, `no_matching_skill` / `no_capacity` reasons.
- **Idempotent runs**: only unassigned rows are written; existing assignments never move and
  reruns without new requests are no-ops. Each run executes in a single SQLite transaction.
- **Persistence**: workload is derived from assigned requests, so it survives restarts.
- **Dashboard**: live stats, agent workload bars, filterable/searchable queue, new-request form,
  mobile card layout and desktop table.
- **API**: agents, requests, assignment and health endpoints with consistent validation errors.

## API

Successful responses are `{ "ok": true, ... }`. Failures are
`{ "ok": false, "error": { "code", "message", "fieldErrors?": { field: message } } }`.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Status, database type and row counts |
| GET | `/api/agents` | Agents ordered by id with `usedCapacity` / `remainingCapacity` |
| POST | `/api/agents` | Create an agent (`name`, `skills[]`, `capacity`, optional `id`) |
| GET | `/api/requests` | Requests in queue order with assigned agent names/reasons |
| POST | `/api/requests` | Create an unassigned request (`title`, `priority` 1-3, `skill`, `effortPoints` 1-5) |
| POST | `/api/assign` | Run the assignment algorithm and return the summary |

Example:

```bash
curl -X POST http://127.0.0.1:3000/api/assign
curl -X POST http://127.0.0.1:3000/api/requests \
  -H "Content-Type: application/json" \
  -d '{"title":"Checkout webhook timeout","priority":1,"skill":"ui","effortPoints":1}'
```

## Assignment algorithm

`src/lib/assignment/engine.ts` is pure (no DB/framework imports) and implements:

1. Process unassigned requests only; existing assignments are immutable.
2. Order requests by `priority` ascending (1 is highest), then `createdAt` ascending,
   then `id` ascending.
3. An agent is eligible when it has the required skill **and**
   `remainingCapacity >= effortPoints`.
4. Pick the eligible agent with the highest remaining capacity **after** the assignment;
   ties go to the lowest agent id.
5. If none is eligible: `no_matching_skill` when no agent has the skill at all,
   otherwise `no_capacity`.
6. Capacity is shared across the run and clamped at zero.

### Seed result

Agents: A1 Anika (`api, ui`, 4), A2 Dev (`api, data`, 5), A3 Mira (`ui, data`, 3).

After one run on the seed data:

| Request | Result |
| --- | --- |
| R101 (P1, api, 3) | A2 Dev (2 left) |
| R103 (P1, data, 2) | A3 Mira (1 left) |
| R102 (P2, ui, 2) | A1 Anika (2 left) |
| R107 (P2, ui, 2) | A1 Anika (0 left) |
| R104 (P3, api, 1) | A2 Dev (1 left) |
| R109 (P3, data, 1) | A2 Dev (0 left) |
| R105 (P1, security, 1) | unassigned — `no_matching_skill` |
| R106 (P2, api, 3) | unassigned — `no_capacity` |
| R108 (P2, data, 3) | unassigned — `no_capacity` |

Final workload: A1 4/4, A2 5/5, A3 2/3. Running assignment again assigns 0 requests.

## Tests

```bash
npm test
```

- `src/lib/assignment/engine.test.ts` — pure algorithm (12 tests)
- `src/lib/assignment/service.test.ts` — SQLite integration: seeding, transactions/rollback,
  idempotency, new-request flow, schema constraints, sequential ids (9 tests)
- `src/lib/validation.test.ts` — request input + seed validation (12 tests)

## Project layout

```
seed.json                     Source of truth for agents and requests
src/app/                      App Router: layout, /, /dashboard, /api/*
src/components/               Dashboard UI (agent cards, queue, add-request dialog, rules) + UI primitives
src/lib/assignment/           Pure engine, mappers, queries, transactional service, tests
src/lib/db/                   Drizzle schema, SQLite client with schema DDL, seeding, init CLI
src/lib/requests/create.ts    Sequential server-side request creation
src/lib/validation.ts         Zod schemas and field-error helper
src/lib/seed.ts               File loader for seed.json
src/api, src/db               Thin re-exports kept for compatibility
```
