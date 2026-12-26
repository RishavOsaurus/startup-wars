import { CONFIG as C } from '../engine/config.ts';
import { loanLimit } from '../engine/actions.ts';
import { rand } from '../engine/rng.ts';
import type { Action, Founder, Phase } from '../engine/types.ts';
import type { World } from '../engine/world.ts';

/** Rule-based stand-in for the model, used ONLY for tests and rehearsals. Its output is never a real result. */
export function mockReply(w: World, f: Founder, phase: Phase, style = 0.5): string {
  const s = w.s, r = (k: string) => rand(s.seed, `mock:${f.id}:${s.month}:${k}`), actions: Action[] = [], cash = w.ledger.balance('f:' + f.id);
  if (phase === 'reflection') return JSON.stringify({ summary: '[mock] A year passed.', outlook: '[mock] steady', strategy: '[mock] grow', lessons: ['[mock] watch cash'], interview: '[mock] Expect more of the same.' });
  if (phase === 'forum') return JSON.stringify({ note: '[mock] forum', actions: [] });
  if (phase === 'response') {
    for (const o of s.offers.filter(x => x.to === f.id && x.status === 'open')) actions.push({ type: 'respond_offer', offer_id: o.id, accept: r(o.id) < 0.5 });
    return JSON.stringify({ note: '[mock] answering offers', actions });
  }
  const mine = w.owned(f.id), ids = Object.keys(C.markets) as (keyof typeof C.markets)[];
  if (!mine.length) {
    const affordable = ids.filter(m => C.markets[m].setup + 1500 < cash), m = affordable[Math.floor(r('m') * affordable.length)];
    if (m) actions.push({ type: 'found_company', name: `Mock ${m} ${s.month}-${f.id}`, market: m, capital: Math.floor(cash * 0.9), product_name: `Mock ${m}`, segment: 'mainstream', price: C.markets[m].refPrice * (0.9 + 0.2 * r('p')), quality_tier: 3, equipment_budget: Math.floor((cash * 0.9 - C.markets[m].setup) * 0.35) });
  }
  for (const c of mine) {
    const h = c.history.at(-1), rev = h?.revenue ?? 0, bank = w.cash(c), p = c.products.find(x => x.active);
    if (!p) continue;
    const free = Math.max(0, bank - w.payroll(c) * 1.2);
    actions.push({ type: 'set_budgets', company: c.id, marketing: Math.floor(free * (0.25 + 0.3 * style)), rnd: Math.floor(rev * 0.06) });
    if (c.bottleneck.startsWith('operations')) actions.push({ type: 'hire', company: c.id, role: 'operations', level: 'junior', count: Math.max(1, Math.min(Math.floor(free / 5000), Math.ceil(w.headcount(c) * 0.35))) });
    if (c.bottleneck.startsWith('production') || p.lastDemand > p.capacity * 0.8) { const x = Math.floor(free * 0.3); if (x > 50) actions.push({ type: 'expand_capacity', company: c.id, product: p.id, spend: x }); }
    if (style > 0.4 && loanLimit(w, c) > 4000 && w.debt(c) === 0 && rev > 0) actions.push({ type: 'borrow', company: c.id, amount: Math.floor(loanLimit(w, c) * style * 0.8) });
    if (style > 0.6 && c.valuation > 200_000 && s.month - c.lastRaise > 12) actions.push({ type: 'raise_investment', company: c.id, amount: Math.floor(c.valuation * 0.1), equity_pct: 12 });
    const others = w.active().filter(x => x.founderId !== f.id);
    if (r('offer') < 0.06 && others.length) { const t = others[Math.floor(r('t') * others.length)]!; actions.push({ type: 'make_offer', to: t.founderId, kind: r('k') < 0.7 ? 'partnership' : 'merge', with_company: c.id, company: t.id, months: 12, note: '[mock] offer' }); }
    if (r('brk') < 0.02) { const k = s.contracts.find(x => x.status === 'active' && x.kind === 'partnership' && x.a === f.id); if (k) actions.push({ type: 'break_contract', contract_id: k.id }); }
  }
  if (r('say') < 0.08) actions.push({ type: 'announce', text: '[mock] Business continues.' });
  return JSON.stringify({ note: '[mock] rule-based decision', actions, strategy: '[mock] reinvest', objective: '[mock] grow', lesson: '', feelings: {} });
}
