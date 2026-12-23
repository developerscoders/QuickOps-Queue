# Ops Queue Application

## Overview

A functional Ops Queue application built with Next.js, TypeScript, SQLite, and Drizzle ORM that implements an assignment algorithm for routing requests to agents based on skills and capacity.

## Features

- **Seed data**: 3 agents (A1-Anika, A2-Dev, A3-Mira) and 9 requests
- **Assignment algorithm**: Priority sorting, skill matching, capacity-based selection, tie-breaking by lowest agent ID
- **API routes**: GET/POST /api/requests, GET/POST /api/agents, GET/POST /api/assign, GET /api/health
- **Dashboard**: Agent workload display, request queue, filters, create request form
- **Database persistence**: Idempotent seeding across restarts
- **Test coverage**: Vitest tests for assignment logic
- **Responsive design**: Works on desktop and mobile

## Completed

- Database schema (agents, requests tables with proper columns and constraints)
- Idempotent database initialization (seeds only if tables empty)
- Assignment algorithm implementation (priority sorting, skill matching, capacity tracking, tie-breaking)
- API route handlers (agents, requests, assign, health)
- Core types and seed data structures
- UI components (card, button, badge, progress, input, select)
- Database client CRUD operations
- All 12 Vitest tests pass for assignment logic

## Active

- TypeScript type checking (dashboard page JSX structure fixed)
- Vitest test suite (12/12 engine tests pass)
- Production build configuration

## Blocked

- Next.js production build configuration (Vite/Next.js integration issue)
- Module resolution with `@/` path aliases

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/agents` | Get all agents with workload info |
| POST | `/api/agents` | Create a new agent |
| GET | `/api/requests` | Get all requests with optional filtering |
| POST | `/api/requests` | Create a new request |
| POST | `/api/assign` | Run the assignment algorithm |
| GET | `/api/health` | Health check endpoint |

## Assignment Algorithm

The algorithm follows these rules:

1. **Process unassigned requests only**; existing assignments unchanged
2. **Sort by**: Priority ascending (1 highest), CreatedAt ascending, ID ascending
3. **Eligible agents**: Have required skill AND sufficient remaining capacity
4. **Choose eligible agent** with highest remaining capacity after assignment; tie-break: lowest agent ID
5. **Unassigned reasons**: `no_matching_skill` \| `no_capacity`

### Algorithm Logic

- Requests are sorted by priority (1 = highest), then by creation date (oldest first), then by request ID (alphabetical)
- For each unassigned request, eligible agents are those who:
  - Have the required skill in their skill set
  - Have remaining capacity >= request's effort points
- The selected agent has the highest remaining capacity AFTER the assignment
- If multiple agents have the same remaining capacity after assignment, the agent with the lowest ID wins
- If no agent has the required skill → unassigned with reason `no_matching_skill`
- If agents have the skill but not enough capacity → unassigned with reason `no_capacity`

### Seed Data

**Agents**:
- A1-Anika: skills [api, ui], capacity 4
- A2-Dev: skills [api, data], capacity 5
- A3-Mira: skills [ui, data], capacity 3

**Requests** (all start unassigned):
- R101: Production API timeout | priority 1 | api | 3 effort points
- R102: Dashboard layout broken | priority 2 | ui | 2 effort points
- R103: Daily export failing | priority 1 | data | 2 effort points
- R104: Add API filter | priority 3 | api | 1 effort point
- R105: Security review request | priority 1 | security | 1 effort point
- R106: API retry handling | priority 2 | api | 3 effort points
- R107: Mobile navigation issue | priority 2 | ui | 2 effort points
- R108: Data cleanup | priority 2 | data | 3 effort points
- R109: Export field mapping | priority 3 | data | 1 effort point

### Expected Assignment Results

After running the assignment algorithm:

**Assigned requests**:
- R101 → A2 (api skill, capacity after: 2)
- R103 → A3 (data skill, capacity after: 1)
- R102 → A1 (ui skill, capacity after: 2)
- R107 → A1 (ui skill, capacity after: 0)
- R104 → A2 (api skill, capacity after: 1)
- R109 → A2 (data skill, capacity after: 0)

**Unassigned requests**:
- R105: no_matching_skill (no agent has 'security' skill)
- R106: no_capacity (all agents with api skill have insufficient remaining capacity)
- R108: no_capacity (all agents with data skill have insufficient remaining capacity)

**Agent workloads**:
- A1-Anika: used 4/4 capacity
- A2-Dev: used 5/5 capacity
- A3-Mira: used 2/3 capacity (1 remaining)

## Testing

All assignment logic is covered by Vitest tests in `src/lib/assignment/engine.test.ts`:

- 12 tests passing, covering:
  - no_matching_skill handling
  - no_capacity handling
  - Agent selection with highest remaining capacity
  - Tie-breaking by lowest agent ID
  - Request sorting by priority, createdAt, and ID
  - Idempotency (rerunning without new requests)
  - Capacity clamping and negative capacity prevention
  - Full seed data match

Run tests with: `npx vitest run`

## Development

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
npm install
```

### Running the development server

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

### Running tests

```bash
npm test
# or
npx vitest run
```

### Type checking

```bash
npx tsc --noEmit
```

## Screenshots

### Dashboard View

![Dashboard](src/app/dashboard/page.tsx)

### Assignment in Progress

The assignment algorithm routes requests to agents based on skills and remaining capacity, following the priority-based sorting rules described above.

## Roadmap

- Fix Next.js production build configuration
- Add authentication/authorization
- Implement agent management CRUD operations
- Add request filtering and search
- Add rate limiting and API validation"# QuickOps-Queue" 
