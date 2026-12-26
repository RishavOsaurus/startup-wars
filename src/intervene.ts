import { World, clamp } from './engine/world.ts';

/** One random event triggered by the experiment's owner during Season 1. Moves no money. */
export function triggerBreak(w: World, founderId: string): void {
  const c = w.owned(founderId).sort((a, b) => b.valuation - a.valuation)[0], p = c?.products.find(x => x.active);
  if (!c || !p) throw new Error(`${founderId} has no active product`);
  const m = w.s.markets[p.market]!;
  p.awareness = clamp(p.awareness + 20_000 / (m.size / m.refPrice), 0, 0.98);
  p.quality = clamp(p.quality + 60, 5, 98);
  c.reputation = clamp(c.reputation + 30, 0, 100);
  c.breakthroughs += 2;
  m.trend = clamp(m.trend * 1.25, 0.5, 1.8);
  w.event('anomaly', 3, `${p.name} by ${c.name} unexpectedly went viral after a research breakthrough, just as interest in ${m.name} surged. About 20,000 new buyers now know it.`, [founderId], [c.id], { market: m.id });
  w.revalue();
}
