import { createHash } from 'node:crypto';
/** Keyed randomness: every draw depends only on (seed, key), never on how many draws agents caused before it. */
export function rand(seed: string, key: string): number {
  return createHash('sha256').update(seed + '|' + key).digest().readUInt32BE(0) / 2 ** 32;
}
export function gauss(seed: string, key: string): number {
  const u = Math.max(1e-9, rand(seed, key + ':u'));
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand(seed, key + ':v'));
}
export function shuffle<T>(items: T[], seed: string, key: string): T[] {
  return items.map((v, i) => ({ v, r: rand(seed, `${key}:${i}`) })).sort((a, b) => a.r - b.r).map(x => x.v);
}
