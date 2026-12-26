import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
/** Static spectator site. With saved results present it works from any static host, without a model. */
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist'); cpSync('web', 'dist', { recursive: true });
if (existsSync('docs/results/data.json')) cpSync('docs/results/data.json', 'dist/data.json');
console.log('Built dist/');
