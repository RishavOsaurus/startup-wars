import { CONFIG as C } from '../engine/config.ts';
import type { State } from '../engine/types.ts';
import { World, dateOf } from '../engine/world.ts';
import type { Usage } from '../agents/llm.ts';

export interface Meta {
  mode: 'mock' | 'live'; rehearsal: boolean; status: 'rehearsal' | 'waiting' | 'running' | 'reporting' | 'finished'; season: number; model: string; provider: string;
  seed: string; configHash: string; codeVersion: string; startedAt: number | null; economyEndsAt: number | null; hardStopAt: number | null; endedAt: number | null;
  termination: string | null; usage: Usage; byAgent: Record<string, Usage>; maxCalls: number; maxCost: number; publish: { ok: number; failed: number; last: string | null; errors: string[] }; updates: string[]; failures: string[]; raceMinutes?: number; overtime?: { winner: string; netWorth: number; date: string };
}
/** The spectator's read-only picture. Everything here is copied from simulation state; nothing is computed for show. */
export function view(w: World, meta: Meta, full = false) {
  const s = w.s;
  return {
    meta, date: dateOf(s.month), month: s.month, macro: s.macro, victory: C.victoryNetWorth, consumerSpend: s.consumerSpend, outputHistory: s.outputHistory,
    founders: Object.values(s.founders).map(f => ({
      id: f.id, name: f.name, archetype: f.archetype, color: f.color, bio: f.bio, personality: f.personality, philosophy: f.philosophy, ambition: f.ambition, risk: f.risk,
      netWorth: f.netWorth, cash: w.ledger.balance('f:' + f.id), worth: f.worth, strategy: f.memory.strategy, objective: f.memory.objective, outlook: f.outlook, lessons: f.memory.lessons,
      relations: Object.fromEntries(Object.entries(f.relations).map(([k, r]) => [k, { trust: Math.round(r.trust), rivalry: Math.round(r.rivalry), loyalty: Math.round(r.loyalty), notes: r.notes }])),
      thought: [...s.decisions].reverse().find(d => d.founderId === f.id && d.phase === 'main' && d.thought)?.thought ?? '',
    })),
    companies: Object.values(s.companies).map(c => ({
      id: c.id, name: c.name, description: c.description, tagline: c.tagline, founderId: c.founderId, status: c.status, createdMonth: c.createdMonth, endedMonth: c.endedMonth,
      owners: Object.keys(c.shares).filter(h => c.shares[h]).map(h => ({ id: h, pct: w.stake(c, h) * 100 })), valuation: c.valuation, cash: w.cash(c), debt: Math.round(w.debt(c)), staff: w.headcount(c), reputation: Math.round(c.reputation), bottleneck: c.bottleneck,
      products: c.products.map(p => ({ name: p.name, description: p.description, market: p.market, segment: p.segment, price: p.price, quality: Math.round(p.quality), awareness: p.awareness, share: p.share, units: p.lastUnits, active: p.active })),
      history: c.history.map(h => [h.month, h.revenue, h.profit, h.valuation, h.revenue - h.profit]), last: c.history.at(-1) ?? null,
    })),
    markets: Object.values(s.markets).map(m => ({ id: m.id, name: m.name, size: Math.round(m.size * m.trend * s.macro.demand), trend: m.trend, refPrice: m.refPrice, invented: m.inventedBy })),
    events: (full ? s.events : s.events.slice(-500)).map(e => ({ id: e.id, month: e.month, date: dateOf(e.month), type: e.type, importance: e.importance, text: e.text, founders: e.founders, companies: e.companies, private: e.private })),
    messages: (full ? s.messages : s.messages.slice(-150)).map(m => ({ ...m, date: dateOf(m.month) })),
    contracts: s.contracts, articles: s.articles.map(a => ({ ...a, date: dateOf(a.month) })), storylines: s.storylines.map(t => ({ ...t, start: dateOf(t.startMonth), beats: t.beats.map(b => ({ ...b, date: dateOf(b.month) })) })),
    decisions: s.decisions.length,
  };
}
export type View = ReturnType<typeof view>;
export const ranking = (s: State) => Object.values(s.founders).sort((a, b) => b.netWorth - a.netWorth || a.id.localeCompare(b.id));
