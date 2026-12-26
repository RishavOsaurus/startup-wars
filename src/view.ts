import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './server.ts';
/** Replays the saved final dashboard. Needs no model and changes nothing. */
const file = process.argv[2] ?? join(import.meta.dirname, '..', 'docs', 'results', 'data.json');
if (!existsSync(file)) { console.error(`No saved results at ${file} yet. They appear when the experiment finishes.`); process.exit(1); }
const data = readFileSync(file, 'utf8'), port = Number(process.env.SW_PORT ?? 4321);
await serve(port, () => data, null);
console.log(`Saved results: http://localhost:${port}`);
