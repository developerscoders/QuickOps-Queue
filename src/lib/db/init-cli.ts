import { countAgents, countRequests } from '@/lib/assignment/queries';
import { getDbHandle, resolveDatabasePath } from '@/lib/db';

const handle = getDbHandle();
console.log(`Database ready: ${resolveDatabasePath()}`);
console.log(`Agents: ${countAgents(handle)}, requests: ${countRequests(handle)}`);
handle.sqlite.close();
