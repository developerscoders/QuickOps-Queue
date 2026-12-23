import fs from 'node:fs';
import path from 'node:path';
import seedJson from '../../seed.json';
import { parseSeed, type SeedData } from './validation';

export { parseSeed };
export type { SeedData };

/**
 * Returns the validated seed data.
 *
 * By default the `seed.json` in the project root is imported at build time, so
 * the data is bundled into the server function. Serverless platforms such as
 * Vercel do not include arbitrary files read with `fs.readFileSync` unless they
 * are traced, so reading from disk at runtime would fail there.
 *
 * Pass an explicit `filePath` to validate another seed file from disk.
 */
export function loadSeedFile(filePath?: string): SeedData {
  if (filePath === undefined) {
    return parseSeed(seedJson);
  }

  const resolved = path.resolve(filePath);
  let raw: string;
  try {
    raw = fs.readFileSync(resolved, 'utf8');
  } catch {
    throw new Error(`Cannot read seed file: ${resolved}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error(`Seed file is not valid JSON: ${resolved}`);
  }

  return parseSeed(json);
}
