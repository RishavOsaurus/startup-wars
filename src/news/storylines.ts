import type { SimEvent, Storyline } from '../engine/types.ts';
import { World, usd } from '../engine/world.ts';

/** Detects storylines from recorded events only. Every beat carries the ID of the event behind it. */
export class StoryTracker {
  w: World; seen: number;
  constructor(w: World) { this.w = w; this.seen = Math.max(0, ...w.s.storylines.flatMap(x => x.beats.map(b => Number(b.eventId.slice(4))))); }

  private beat(key: string, kind: string, title: string, e: SimEvent, turning = false): Storyline {
    const S = this.w.s.storylines;
    let s = S.find(x => x.key === key && x.status !== 'resolved');
    if (!s) { s = { id: `story-${S.length + 1}`, key, kind, title, summary: e.text, founders: [], companies: [], startMonth: e.month, lastMonth: e.month, status: 'active', beats: [], ending: null }; S.push(s); }
    if (s.beats.some(b => b.eventId === e.id)) return s;
    s.beats.push({ month: e.month, eventId: e.id, text: e.text, turning }); s.lastMonth = e.month; s.status = 'active';
    s.founders = [...new Set([...s.founders, ...e.founders])]; s.companies = [...new Set([...s.companies, ...e.companies])];
    return s;
  }
  private open(prefix: string): Storyline[] { return this.w.s.storylines.filter(x => x.key.startsWith(prefix) && x.status !== 'resolved'); }

  update(): void {
    const w = this.w, s = w.s, all = s.events, name = (id: string) => w.fname(id), pair = (a: string, b: string) => [a, b].sort().join(':');
    const fresh = all.filter(e => Number(e.id.slice(4)) > this.seen);
    if (!fresh.length) return;
    this.seen = Number(fresh.at(-1)!.id.slice(4));
    for (const e of fresh) {
      const [a, b] = e.founders, co = e.companies[0] ? s.companies[e.companies[0]] : undefined;
      if (e.type === 'price_change' && Number(e.data.to) < Number(e.data.from) * 0.96 && a) {
        const recent = all.filter(x => x.type === 'price_change' && x.data.market === e.data.market && x.month >= s.month - 8 && Number(x.data.to) < Number(x.data.from) * 0.96);
        for (const o of new Set(recent.map(x => x.founders[0]!))) if (o !== a && recent.length >= 3) {
          const m = s.markets[String(e.data.market)]!, key = `pricewar:${m.id}:${pair(a, o)}`;
          for (const x of recent.filter(x => x.founders[0] === a || x.founders[0] === o)) this.beat(key, 'price war', `The ${m.name} price war: ${name(a)} against ${name(o)}`, x);
        }
      }
      if (a && b && ['investment', 'partnership', 'merger', 'founder_loan', 'noncompete', 'contract_completed', 'loan_repaid'].includes(e.type)) this.beat(`ties:${pair(a, b)}`, 'alliance', `${name(a)} and ${name(b)} do business`, e, e.type === 'merger');
      if (a && b && (e.type === 'contract_broken' || e.type === 'loan_default')) {
        for (const t of this.open(`ties:${pair(a, b)}`)) { this.beat(t.key, t.kind, t.title, e, true); t.status = 'resolved'; t.ending = `The relationship ruptured. ${e.text}`; }
        this.beat(`feud:${pair(a, b)}`, 'betrayal', `${name(a)} breaks faith with ${name(b)}`, e, true);
      }
      if (e.type === 'acquisition' && a && b) this.beat(`takeover:${b}:${a}`, 'takeover', `${name(a)} buys out ${name(b)}`, e, true);
      if (a && b && e.type === 'offer_rejected' && (all.filter(x => x.type === 'offer_rejected' && x.founders.includes(a) && x.founders.includes(b)).length >= 3)) this.beat(`courtship:${pair(a, b)}`, 'courtship', `${name(b)} keeps knocking on ${name(a)}'s door`, e);
      if (e.type === 'category_invented' && co) this.beat(`industry:${String(e.data.market)}`, 'new industry', `${co.name} invents ${s.markets[String(e.data.market)]?.name}`, e, true);
      if (e.data.market) for (const t of this.open(`industry:${e.data.market}`)) if (e.type === 'product_launch' || e.type === 'company_founded') this.beat(t.key, t.kind, t.title, e);
      if (e.type === 'net_worth_milestone' && a) this.beat(`rise:${a}`, 'ascent', `The rise of ${name(a)}`, e, true);
      if (e.type === 'wealth_crash' && a) {
        for (const t of this.open(`rise:${a}`)) this.beat(t.key, t.kind, t.title, e, true);
        this.beat(`fall:${a}`, 'fall', `${name(a)}'s fortune unravels`, e, true);
      }
      if (e.type === 'bankruptcy' && a && co) {
        const big = Number(e.data.peakValuation) > 100_000;
        if (big) { const t = this.beat(`collapse:${co.id}`, 'collapse', `The collapse of ${co.name}`, e, true);
          for (const x of all.filter(x => x.type === 'distress' && x.companies[0] === co.id)) this.beat(t.key, t.kind, t.title, x);
          t.beats.sort((x, y) => x.eventId.localeCompare(y.eventId)); t.startMonth = t.beats[0]!.month; t.status = 'resolved'; t.ending = e.text; }
        for (const t of this.open('pricewar:')) if (t.founders.includes(a) && !w.owned(a).some(c => c.products.some(p => p.active && p.market === t.key.split(':')[1]))) { this.beat(t.key, t.kind, t.title, e, true); t.status = 'resolved'; t.ending = `${name(a)} left the market. ${e.text}`; }
        if (!w.owned(a).length) this.beat(`restart:${a}`, 'comeback', `${name(a)} starts again from nothing`, e, true);
      }
      if (a && this.open(`restart:${a}`).length && ['company_founded', 'revenue_milestone', 'net_worth_milestone'].includes(e.type)) {
        const t = this.beat(`restart:${a}`, 'comeback', '', e, e.type === 'net_worth_milestone');
        const f = s.founders[a]!;
        if (f.netWorth > Math.max(...f.worth.slice(0, t.startMonth + 1)) && f.netWorth > 20_000) { t.status = 'resolved'; t.ending = `${f.name} climbed past their earlier peak, reaching ${usd(f.netWorth)}.`; }
      }
      if (['economy'].includes(e.type) && ['recession', 'boom'].includes(String(e.data.to))) this.beat(`cycle:${e.id}`, 'economy', e.data.to === 'recession' ? 'The economy turns down' : 'Boom times', e);
      if (e.type === 'economy' && ['recession', 'boom'].includes(String(e.data.from))) for (const t of this.open('cycle:')) { this.beat(t.key, t.kind, t.title, e); t.status = 'resolved'; t.ending = e.text; }
    }
    for (const c of w.active()) {
      const h = c.history.at(-1), debt = w.debt(c);
      if (h && debt > 50_000 && debt > c.valuation * 1.5 && !s.storylines.some(x => x.key === `debt:${c.id}`)) { const e = [...all].reverse().find(x => x.type === 'loan' && x.companies[0] === c.id); if (e) this.beat(`debt:${c.id}`, 'debt gamble', `${c.name} bets on borrowed money`, e); }
      for (const p of c.products) if (p.active && p.share > 0.25 && !s.storylines.some(x => x.key === `monopoly:${p.market}:${c.id}`)) {
        const m = s.markets[p.market]!, e = w.event('market_dominance', 3, `${c.name} now takes ${(p.share * 100).toFixed(0)}% of all spending in ${m.name}.`, [c.founderId], [c.id], { market: m.id, share: p.share });
        this.beat(`monopoly:${p.market}:${c.id}`, 'monopoly', `${c.name} takes over ${m.name}`, e, true);
      }
    }
    for (const t of s.storylines) if (t.status === 'active' && s.month - t.lastMonth > 10) t.status = 'dormant';
  }
  finish(): void { for (const t of this.w.s.storylines) if (t.status !== 'resolved') { t.status = 'unresolved'; t.ending = 'Still open when the experiment ended.'; } }
}
