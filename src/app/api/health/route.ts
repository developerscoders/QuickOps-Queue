import { countAgents, countRequests } from '@/lib/assignment/queries';
import { fail, ok } from '@/lib/api';
import { getDbHandle } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const handle = getDbHandle();
    handle.sqlite.prepare('SELECT 1').get();
    return ok({
      status: 'ok',
      database: 'sqlite',
      agents: countAgents(handle),
      requests: countRequests(handle),
    });
  } catch (error) {
    console.error('[GET /api/health]', error);
    return fail(503, 'unhealthy', 'The database is not available.');
  }
}
