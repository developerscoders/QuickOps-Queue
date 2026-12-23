import fs from 'node:fs';
import path from 'node:path';
import { parseSeed, type SeedData } from './validation';

export { parseSeed };
export type { SeedData };

/**
 * Reads and validates the seed file. `seed.json` in the project root is the
 * source of truth; IDs and properties are kept exactly as written there.
 */
export function loadSeedFile(filePath: string = path.join(process.cwd(), 'seed.json')): SeedData {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    throw new Error(`Cannot read seed file: ${filePath}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error(`Seed file is not valid JSON: ${filePath}`);
  }

  return parseSeed(json);
}
