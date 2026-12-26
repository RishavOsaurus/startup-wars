import { CONFIG as C } from './config.ts';
import { ActionError, Ledger } from './ledger.ts';
import { gauss, rand } from './rng.ts';
import type { Books, Company, Contract, Founder, LedgerRow, Level, Market, Product, Regime, Segment, SimEvent, State } from './types.ts';

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const usd = (n: number): string => {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e4) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${Math.round(a).toLocaleString('en-US')}`;
};
export const emptyBooks = (): Books => ({ revenue: 0, cogs: 0, payroll: 0, marketing: 0, rnd: 0, overhead: 0, interest: 0, tax: 0, other: 0 });
export const profitOf = (b: Books): number => b.revenue - b.cogs - b.payroll - b.marketing - b.rnd - b.overhead - b.interest - b.tax - b.other;
const SEGMENTS: Segment[] = ['budget', 'mainstream', 'premium', 'business'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateOf = (month: number): string => `${MONTHS[((month % 12) + 12) % 12]}, Year ${Math.floor(month / 12) + 1}`;

export interface Sinks { ledger: (r: LedgerRow) => void; event: (e: SimEvent) => void }

export function newState(seed: string): State {
  const ids = C.founders.map(f => f.id);
  const markets: Record<string, Market> = {};
  for (const [id, m] of Object.entries(C.markets)) {
    markets[id] = { id, ...m, parent: null, inventedBy: null, createdMonth: 0, cap: Infinity, incumbents: C.incumbents, trend: 1 + 0.12 * (rand(seed, 'trend0:' + id) - 0.5), lastSales: 0 };
    markets[id].cap = m.size * 6;
  }
  const founders: Record<string, Founder> = {};
  for (const f of C.founders) {
    founders[f.id] = {
      ...f, memory: { strategy: '', objective: '', lessons: [], observations: [], summary: '' },
      relations: Object.fromEntries(ids.filter(i => i !== f.id).map(i => [i, { trust: 0, rivalry: 0, loyalty: 0, notes: [] }])),
      worth: [C.startingCash], netWorth: C.startingCash, brokeMonths: 0, feedback: [], research: [], outlook: f.personality,
    };
  }
  return {
    seed, month: 0, day: 0, macro: { regime: 'expansion', monthsIn: 0, demand: 1, rate: C.regimes.expansion.rate, index: 1 },
    markets, founders, companies: {}, offers: [], contracts: [], messages: [], events: [], accounts: {}, decisions: [], articles: [], storylines: [],
    outputHistory: [], consumerSpend: 0, seq: 0, ledgerSeq: 0,
  };
}

export class World {
  s: State;
  ledger: Ledger;
  sinks: Sinks;

  constructor(state: State, sinks: Sinks) {
    this.s = state; this.sinks = sinks;
    this.ledger = new Ledger(state, sinks.ledger);
    if (state.ledgerSeq === 0) {
      for (const id of Object.keys(state.founders)) {
        this.ledger.open('f:' + id);
        this.ledger.transfer('ext:genesis', 'f:' + id, C.startingCash, 'starting_capital');
      }
      this.ledger.open('v:fund');
      this.ledger.transfer('ext:genesis', 'v:fund', C.fund.initial, 'fund_capital');
    }
  }

  id(prefix: string): string { return `${prefix}${++this.s.seq}`; }
  cash(c: Company): number { return this.ledger.balance('c:' + c.id); }
  debt(c: Company): number { return c.loans.reduce((s, l) => s + l.outstanding, 0) + c.arrears; }
  owned(founderId: string): Company[] { return Object.values(this.s.companies).filter(c => c.status === 'active' && c.founderId === founderId); }
  active(): Company[] { return Object.values(this.s.companies).filter(c => c.status === 'active'); }
  totalShares(c: Company): number { return Object.values(c.shares).reduce((a, b) => a + b, 0); }
  stake(c: Company, holder: string): number { return (c.shares[holder] ?? 0) / this.totalShares(c); }
  headcount(c: Company): number { return c.staff.reduce((s, x) => s + x.count, 0); }
  fname(id: string): string { return this.s.founders[id]?.name ?? id; }

  event(type: string, importance: 1 | 2 | 3, text: string, founders: string[], companies: string[], data: SimEvent['data'] = {}, isPrivate = false): SimEvent {
    const e: SimEvent = { id: 'EVT-' + String(this.s.events.length + 1).padStart(5, '0'), month: this.s.month, day: this.s.day, type, importance, text, founders, companies, data, private: isPrivate };
    this.s.events.push(e); this.sinks.event(e);
    return e;
  }

  relate(from: string, to: string, trust: number, rivalry: number, loyalty: number, note?: string): void {
    const r = this.s.founders[from]?.relations[to];
    if (!r) return;
    r.trust = clamp(r.trust + trust, -100, 100); r.rivalry = clamp(r.rivalry + rivalry, 0, 100); r.loyalty = clamp(r.loyalty + loyalty, 0, 100);
    if (note) { r.notes.push(`${dateOf(this.s.month)}: ${note}`); if (r.notes.length > 6) r.notes.shift(); }
  }

  // ---------- staffing ----------
  skill(c: Company, role: string): number {
    return c.staff.filter(x => x.role === role).reduce((s, x) => s + x.count * C.staff[x.level].skill * Math.pow(x.salaryMult, 0.3), 0);
  }
  labour(c: Company): number { return this.skill(c, 'operations') + C.founderLabour / Math.max(1, this.owned(c.founderId).length); }
  payroll(c: Company): number {
    const base = c.staff.reduce((s, x) => s + x.count * C.staff[x.level].salary * x.salaryMult, 0);
    return Math.round(base * (1 + C.complexity * Math.log(1 + this.headcount(c))));
  }

  // ---------- valuation ----------
  assets(c: Company): number { return c.products.filter(p => p.active).reduce((s, p) => s + p.capacity * this.s.markets[p.market]!.refPrice * this.s.markets[p.market]!.capex, 0); }
  annual(c: Company): { revenue: number; profit: number; growth: number } {
    const h = c.history;
    if (!h.length) return { revenue: 0, profit: 0, growth: 0 };
    const avg = (rows: typeof h, f: (r: (typeof h)[number]) => number) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
    // Half weight on the last quarter, half on the trailing year, so one freak month cannot make or break a valuation.
    const recent = h.slice(-3), prior = h.slice(-6, -3), year = h.slice(-12);
    const revR = avg(recent, r => r.revenue), revP = prior.length ? avg(prior, r => r.revenue) : 0;
    return {
      revenue: (revR + avg(year, r => r.revenue)) / 2 * 12,
      profit: (avg(recent, r => r.profit) + avg(year, r => r.profit)) / 2 * 12,
      growth: revP > 0 ? clamp(revR / revP - 1, -1, 1) : 0,
    };
  }
  value(c: Company): number {
    if (c.status !== 'active') return 0;
    const V = C.valuation, a = this.annual(c), maturity = Math.min(1, c.history.length / V.maturityMonths);
    const pe = clamp(V.basePE + V.growthPE * a.growth, V.minPE, V.maxPE) * (1 - (this.s.macro.rate - 0.06) * 3);
    const margin = a.revenue > 0 ? a.profit / a.revenue : 0;
    const operating = maturity * (Math.max(0, a.profit) * pe + a.revenue * V.revenueMultiple * clamp(0.5 + margin * 3, 0, 1));
    return Math.max(0, Math.round(this.cash(c) - this.debt(c) + Math.max(operating, this.assets(c) * C.liquidation)));
  }
  worth(fid: string): number {
    let w = this.ledger.balance('f:' + fid);
    for (const c of this.active()) w += this.stake(c, fid) * c.valuation;
    for (const k of this.s.contracts) if (k.kind === 'loan' && k.status === 'active') {
      if (k.a === fid) w += k.outstanding * (k.missed ? 0.5 : 1);
      if (k.b === fid) w -= k.outstanding;
    }
    return Math.round(w);
  }
  revalue(): void {
    for (const c of this.active()) c.valuation = this.value(c);
    for (const f of Object.values(this.s.founders)) f.netWorth = this.worth(f.id);
  }

  // ---------- company payments ----------
  /** Pays what the company can afford and books the rest as arrears. */
  pay(c: Company, to: string, amount: number, kind: string, book: keyof Books | null): void {
    amount = Math.round(amount);
    if (amount <= 0) return;
    const paid = Math.min(this.cash(c), amount);
    if (paid > 0) this.ledger.transfer('c:' + c.id, to, paid, kind);
    if (book) c.books[book] += amount;
    c.arrears += amount - paid;
  }

  liquidate(c: Company, status: 'bankrupt' | 'closed'): number {
    const acct = 'c:' + c.id;
    const scrap = Math.round(this.assets(c) * C.liquidation);
    if (scrap > 0) this.ledger.transfer('ext:suppliers', acct, scrap, 'asset_liquidation');
    const owed = this.debt(c);
    const toCreditors = Math.min(this.cash(c), Math.round(owed));
    if (toCreditors > 0) this.ledger.transfer(acct, 'ext:bank', toCreditors, 'creditor_settlement');
    // Outside investors hold a liquidation preference: they recover what they put in before owners share the rest.
    const preferred = Math.min(this.cash(c), c.fundInvested);
    if (preferred > 0) this.ledger.transfer(acct, 'v:fund', preferred, 'liquidation_preference');
    const left = this.cash(c);
    let returned = 0;
    const holders = Object.entries(c.shares).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]), total = this.totalShares(c);
    holders.forEach(([h, n], i) => {
      const amt = i === holders.length - 1 ? this.cash(c) : Math.min(this.cash(c), Math.floor(left * n / total));
      if (amt > 0) { this.ledger.transfer(acct, h === 'fund' ? 'v:fund' : 'f:' + h, amt, 'liquidation_proceeds'); if (h !== 'fund') returned += amt; }
    });
    c.status = status; c.endedMonth = this.s.month; c.valuation = 0; c.loans = []; c.arrears = 0; c.staff = [];
    for (const p of c.products) p.active = false;
    for (const k of this.s.contracts) if (k.status === 'active' && k.kind === 'partnership' && (k.companyA === c.id || k.companyB === c.id)) k.status = 'void';
    for (const o of this.s.offers) if (o.status === 'open' && (o.companyFrom === c.id || o.companyTo === c.id)) o.status = 'withdrawn';
    return returned;
  }
  bankrupt(c: Company, voluntary: boolean): void {
    const owed = Math.round(this.debt(c)), staff = this.headcount(c), peak = Math.max(0, ...c.history.map(h => h.valuation));
    this.liquidate(c, 'bankrupt');
    this.event('bankruptcy', 3, `${c.name} ${voluntary ? 'filed for bankruptcy' : 'was forced into bankruptcy after repeatedly missing its obligations'}, owing ${usd(owed)}${staff ? ` and laying off ${staff} staff` : ''}.`, [c.founderId], [c.id], { debt: owed, staff, peakValuation: peak, voluntary });
  }

  // ---------- one simulated month ----------
  advanceMonth(): void {
    const s = this.s;
    this.macro();
    for (const c of this.active()) this.discretionary(c);
    for (let d = 0; d < C.daysPerMonth; d++) { this.sellDay(); s.day++; }
    for (const c of this.active()) this.closeBooks(c);
    this.contractsTick();
    for (const f of Object.values(s.founders)) {
      const acct = 'f:' + f.id;
      if (!this.owned(f.id).length) this.ledger.transfer('ext:workforce', acct, C.freelance, 'freelance_income');
      const cost = Math.min(C.living, this.ledger.balance(acct));
      if (cost > 0) this.ledger.transfer(acct, 'ext:suppliers', cost, 'living_costs');
    }
    this.ledger.transfer('ext:genesis', 'v:fund', Math.round(C.fund.inflow * Math.pow(1 + C.fund.inflowGrowth, s.month) * s.macro.demand), 'fund_capital');
    const before = Object.values(s.founders).map(f => f.netWorth);
    for (const c of this.active()) {
      const row = { month: s.month, ...c.books, profit: profitOf(c.books), cash: this.cash(c), debt: this.debt(c), valuation: c.valuation, staff: this.headcount(c) };
      const prevPeak = Math.max(0, ...c.history.map(h => h.revenue));
      c.history.push(row); c.books = emptyBooks();
      for (const mark of [1e4, 1e5, 1e6, 1e7, 1e8]) if (prevPeak < mark && row.revenue >= mark)
        this.event('revenue_milestone', mark >= 1e6 ? 3 : mark >= 1e5 ? 2 : 1, `${c.name} passed ${usd(mark)} in monthly revenue.`, [c.founderId], [c.id], { revenue: row.revenue, mark });
    }
    this.revalue();
    for (const c of this.active()) c.history.at(-1)!.valuation = c.valuation;
    Object.values(s.founders).forEach((f, i) => {
      const peak = Math.max(...f.worth);
      f.worth.push(f.netWorth);
      for (const mark of [1e5, 1e6, 1e7, 1e8, 1e9]) if (peak < mark && f.netWorth >= mark)
        this.event('net_worth_milestone', 3, `${f.name}'s net worth passed ${usd(mark)}, reaching ${usd(f.netWorth)}.`, [f.id], [], { netWorth: f.netWorth, mark });
      const was = before[i]!;
      if (was > 50_000 && f.netWorth < was * 0.6) this.event('wealth_crash', 3, `${f.name} lost ${usd(was - f.netWorth)} of net worth in a single month, falling to ${usd(f.netWorth)}.`, [f.id], [], { from: was, to: f.netWorth });
      f.brokeMonths = f.netWorth < 100 && !this.owned(f.id).length ? f.brokeMonths + 1 : 0;
    });
    const a = this.ledger.audit();
    if (a.total !== 0 || a.negative.length) throw new Error(`Ledger audit failed: total=${a.total} negative=${a.negative.join()}`);
    s.month++;
  }

  private macro(): void {
    const s = this.s, m = s.macro, r = rand(s.seed, 'regime:' + s.month);
    let acc = 0;
    if (m.monthsIn >= 4) for (const [next, p] of Object.entries(C.regimeNext[m.regime]) as [Regime, number][]) {
      acc += p;
      if (r < acc) {
        this.event('economy', next === 'recession' || next === 'boom' ? 3 : 2, `The economy moved from ${m.regime} into ${next}.`, [], [], { from: m.regime, to: next });
        m.regime = next; m.monthsIn = 0; break;
      }
    }
    m.monthsIn++;
    const target = C.regimes[m.regime];
    m.demand += (target.demand - m.demand) * 0.35; m.rate += (target.rate - m.rate) * 0.3;
    for (const k of Object.values(s.markets)) {
      k.trend = clamp(k.trend * Math.exp(C.trendVol * gauss(s.seed, `trend:${k.id}:${s.month}`)) + C.trendPull * (1 - k.trend), 0.5, 1.8);
      k.size = Math.min(k.cap, k.size * (1 + k.growth));
      k.incumbents = Math.min(C.incumbents, k.incumbents + 0.09);
      if (rand(s.seed, `shock:${k.id}:${s.month}`) < C.shockChance) {
        const up = rand(s.seed, `shockdir:${k.id}:${s.month}`) < 0.55, f = up ? 1.25 : 0.8;
        k.trend = clamp(k.trend * f, 0.5, 1.8);
        this.event('demand_shock', 2, `Consumer interest in ${k.name} ${up ? 'surged' : 'slumped'}, moving demand about ${up ? '+25%' : '-20%'}.`, [], [], { market: k.id, factor: f });
      }
    }
  }

  private discretionary(c: Company): void {
    const lastRev = c.history.at(-1)?.revenue ?? 0;
    const ads = Math.min(c.marketingBudget, this.cash(c));
    if (ads > 0) { this.ledger.transfer('c:' + c.id, 'ext:suppliers', ads, 'marketing'); c.books.marketing += ads; }
    const rnd = Math.min(c.rndBudget, this.cash(c));
    if (rnd > 0) { this.ledger.transfer('c:' + c.id, 'ext:suppliers', rnd, 'research'); c.books.rnd += rnd; }
    const live = c.products.filter(p => p.active && p.launchMonth <= this.s.month);
    for (const p of live) {
      this.advertise(c, p, ads / live.length + this.skill(c, 'sales') * C.salesReach / live.length, lastRev / live.length);
      const allied = this.s.contracts.some(k => k.status === 'active' && k.kind === 'partnership' && (k.companyA === c.id || k.companyB === c.id));
      const sat = clamp((p.quality / 100) * 0.6 + (c.reputation / 100) * 0.6, 0, 1);
      p.awareness = clamp(p.awareness * (1 - C.awarenessDecay) + C.wordOfMouth * (allied ? 1.4 : 1) * sat * p.awareness * (1 - p.awareness), 0, 0.98);
    }
    const power = rnd + this.skill(c, 'engineering') * C.engineerRnd;
    const all = c.products.filter(p => p.active);
    for (const p of all) p.quality = clamp(p.quality - C.qualityDrift + C.qualityGain * Math.log(1 + power / all.length / C.qualityScale) * (1 - p.quality / 100), 5, 98);
    if (power > 0 && all.length && rand(this.s.seed, `breakthrough:${c.id}:${this.s.month}`) < C.breakthroughMax * power / (power + C.breakthroughScale)) {
      c.breakthroughs++;
      for (const p of all) p.quality = clamp(p.quality + 6, 5, 98);
      this.event('breakthrough', 2, `Researchers at ${c.name} achieved a technical breakthrough.`, [c.founderId], [c.id], { breakthroughs: c.breakthroughs });
    }
  }
  /** Spend reaches new buyers, with diminishing returns once spend is large relative to the size of the business. */
  advertise(c: Company, p: Product, spend: number, lastRevenue: number): void {
    if (spend <= 0) return;
    const m = this.s.markets[p.market]!, buyers = m.size / m.refPrice;
    const comfortable = C.adEfficientBase + C.adEfficientRevenueShare * lastRevenue;
    const eff = spend <= comfortable ? spend : comfortable * (1 + Math.log(spend / comfortable));
    p.awareness = clamp(p.awareness + (1 - p.awareness) * (1 - Math.exp(-eff / (m.reachCost * m.refPrice * buyers))), 0, 0.98);
  }

  utility(m: Market, p: Product, rep: number, sg: Segment): number {
    const k = C.segments[sg];
    return m.qualityWeight * k.qualitySens * (p.quality - 50) / 30 - m.elasticity * k.priceSens * Math.log(p.price / m.refPrice)
      + (rep - 50) / 60 + (p.segment === sg ? C.segmentFit : C.segmentMisfit);
  }
  unitCost(p: Product): number {
    const m = this.s.markets[p.market]!;
    return m.refPrice * m.cogs * (0.7 + 0.13 * p.tier) * (1 - 0.15 * Math.min(1, Math.log10(1 + p.lastRevenue / 20_000) / 3));
  }
  private sellDay(): void {
    const s = this.s, wanted = new Map<Product, number>(), byMarket = new Map<string, { c: Company; p: Product }[]>();
    for (const c of this.active()) for (const p of c.products) if (p.active && p.launchMonth <= s.month) {
      const l = byMarket.get(p.market) ?? []; l.push({ c, p }); byMarket.set(p.market, l);
    }
    for (const [mid, list] of byMarket) {
      const m = s.markets[mid]!, startupShare = Math.min(1, list.reduce((x, { p }) => x + p.share, 0));
      const outside = m.incumbents * (1 + C.incumbentResponse * startupShare);
      const noise = 1 + 0.06 * gauss(s.seed, `day:${mid}:${s.day}`);
      for (const sg of SEGMENTS) {
        const pull = list.map(({ c, p }) => p.awareness * Math.exp(clamp(this.utility(m, p, c.reputation, sg), -8, 3)));
        const total = outside + pull.reduce((a, b) => a + b, 0);
        const buyers = m.size * m.segments[sg] * m.trend * s.macro.demand * noise / C.daysPerMonth / m.refPrice;
        list.forEach(({ p }, i) => wanted.set(p, (wanted.get(p) ?? 0) + Math.max(0, buyers * pull[i]! / total)));
      }
    }
    for (const c of this.active()) {
      const live = c.products.filter(p => wanted.has(p));
      if (!live.length) continue;
      const make = live.map(p => Math.min(wanted.get(p)!, p.capacity / C.daysPerMonth));
      const need = live.reduce((x, p, i) => x + make[i]! * C.daysPerMonth * s.markets[p.market]!.refPrice / s.markets[p.market]!.revPerWorker, 0);
      const staffed = need > 0 ? Math.min(1, this.labour(c) / need) : 1;
      let rev = 0, cost = 0;
      live.forEach((p, i) => {
        const units = make[i]! * staffed;
        p.carry += units * p.price; p.cogsCarry += units * this.unitCost(p);
        const r = Math.floor(p.carry), k = Math.floor(p.cogsCarry);
        p.carry -= r; p.cogsCarry -= k; rev += r; cost += k;
        p.monthUnits += units; p.monthDemand += wanted.get(p)!; p.monthRevenue += r;
      });
      if (rev > 0) { this.ledger.transfer('ext:consumers', 'c:' + c.id, rev, 'sales'); c.books.revenue += rev; s.consumerSpend += rev; }
      this.pay(c, 'ext:suppliers', cost, 'cost_of_goods', 'cogs');
    }
  }

  private closeBooks(c: Company): void {
    const s = this.s;
    if (c.arrears > 0) {
      const amt = Math.min(this.cash(c), Math.round(c.arrears));
      if (amt > 0) { this.ledger.transfer('c:' + c.id, 'ext:creditors', amt, 'arrears_payment'); c.arrears = Math.max(0, Math.round(c.arrears) - amt); }
    }
    this.pay(c, 'ext:workforce', this.payroll(c), 'payroll', 'payroll');
    for (const l of c.loans) {
      const interest = Math.round(l.outstanding * l.rate / 12), principal = Math.min(l.outstanding, l.monthly);
      this.pay(c, 'ext:bank', interest, 'loan_interest', 'interest');
      const p = Math.min(this.cash(c), principal);
      if (p > 0) { this.ledger.transfer('c:' + c.id, 'ext:bank', p, 'loan_principal'); l.outstanding -= p; }
      if (p < principal) { l.outstanding -= principal - p; c.arrears += principal - p; }
    }
    c.loans = c.loans.filter(l => l.outstanding > 0);
    this.pay(c, 'ext:suppliers', C.overheadBase + c.books.revenue * C.overheadRevenueShare + this.assets(c) * C.maintenance, 'overhead', 'overhead');
    const pre = profitOf(c.books);
    if (pre < 0) c.lossCarry -= pre;
    else {
      const used = Math.min(c.lossCarry, pre); c.lossCarry -= used;
      this.pay(c, 'ext:government', (pre - used) * C.corporateTax, 'corporate_tax', 'tax');
    }
    let served = 1, qual = 50, wantedAll = 0, soldAll = 0;
    const live = c.products.filter(p => p.active && p.launchMonth <= s.month);
    for (const p of live) {
      const m = s.markets[p.market]!;
      p.lastUnits = Math.round(p.monthUnits); p.lastDemand = Math.round(p.monthDemand); p.lastRevenue = p.monthRevenue;
      p.share = p.monthRevenue / Math.max(1, m.size * m.trend * s.macro.demand);
      wantedAll += p.monthDemand * m.refPrice; soldAll += p.monthUnits * m.refPrice;
      p.monthUnits = p.monthDemand = p.monthRevenue = 0;
      p.capacity *= 1 - C.capacityDecay;
    }
    if (live.length) {
      served = wantedAll > 0 ? soldAll / wantedAll : 1;
      qual = live.reduce((x, p) => x + p.quality + 12 * Math.log(s.markets[p.market]!.refPrice / p.price), 0) / live.length;
      const equip = live.reduce((x, p) => x + Math.min(p.lastDemand, p.capacity) * s.markets[p.market]!.refPrice, 0);
      c.bottleneck = served > 0.97 ? 'demand (everything customers wanted was sold; reach, price or quality limits sales)'
        : soldAll < equip * 0.97 ? 'operations staff (not enough workers to serve demand)' : 'production capacity (not enough equipment to serve demand)';
    } else c.bottleneck = 'no product on sale yet';
    const pay = c.staff.length ? c.staff.reduce((x, y) => x + y.count * y.salaryMult, 0) / Math.max(1, this.headcount(c)) : 1;
    const target = clamp(qual + 8 + (served - 1) * 40 + (pay - 1) * 12 - c.distress * 8, 0, 100);
    c.reputation = clamp(c.reputation + (target - c.reputation) * 0.08, 0, 100);
    for (const x of c.staff) {
      const quit = clamp(0.025 - 0.06 * (x.salaryMult - 1) + c.distress * 0.05, 0.002, 0.3);
      const n = x.count * quit, lost = Math.floor(n) + (rand(s.seed, `quit:${c.id}:${x.role}:${x.level}:${s.month}`) < n % 1 ? 1 : 0);
      x.count -= Math.min(x.count, lost);
    }
    c.staff = c.staff.filter(x => x.count > 0);
    if (c.arrears > 0) {
      c.distress++;
      this.event('distress', 2, `${c.name} could not pay all of its bills and is ${usd(c.arrears)} in arrears (strike ${c.distress} of ${C.distressLimit}).`, [c.founderId], [c.id], { arrears: Math.round(c.arrears), strike: c.distress });
      if (c.distress >= C.distressLimit) this.bankrupt(c, false);
    } else c.distress = 0;
  }

  private contractsTick(): void {
    const s = this.s;
    for (const k of s.contracts) {
      if (k.status !== 'active') continue;
      if (k.kind === 'loan') this.loanTick(k);
      if (k.status === 'active' && s.month >= k.endMonth && k.kind !== 'loan') {
        k.status = 'completed';
        this.relate(k.a, k.b, 6, 0, 10, `${k.kind} agreement completed as promised`); this.relate(k.b, k.a, 6, 0, 10, `${k.kind} agreement completed as promised`);
        this.event('contract_completed', 1, `The ${k.kind} agreement between ${this.fname(k.a)} and ${this.fname(k.b)} ran its full term.`, [k.a, k.b], [k.companyA, k.companyB].filter(x => x !== null), { contract: k.id });
      }
    }
    for (const o of s.offers) if (o.status === 'open' && s.month - o.month >= 2) o.status = 'expired';
  }
  private loanTick(k: Contract): void {
    const due = Math.min(Math.round(k.outstanding * (1 + k.rate / 12)), k.monthly), cash = this.ledger.balance('f:' + k.b);
    k.outstanding = Math.round(k.outstanding * (1 + k.rate / 12));
    if (cash >= due) {
      if (due > 0) this.ledger.transfer('f:' + k.b, 'f:' + k.a, due, 'founder_loan_payment');
      k.outstanding -= due; k.missed = 0;
      if (k.outstanding <= 0) {
        k.status = 'completed'; this.relate(k.a, k.b, 12, 0, 10, 'repaid my loan in full');
        this.event('loan_repaid', 2, `${this.fname(k.b)} repaid a personal loan from ${this.fname(k.a)} in full.`, [k.b, k.a], [], { contract: k.id });
      }
    } else {
      k.missed++; this.relate(k.a, k.b, -10, 5, 0, 'missed a loan payment to me');
      if (k.missed >= 3) {
        const seized = Math.min(cash, k.outstanding);
        if (seized > 0) this.ledger.transfer('f:' + k.b, 'f:' + k.a, seized, 'founder_loan_seizure');
        k.status = 'defaulted'; this.relate(k.a, k.b, -35, 20, -30, 'defaulted on my loan');
        this.event('loan_default', 3, `${this.fname(k.b)} defaulted on a personal loan from ${this.fname(k.a)}, leaving ${usd(k.outstanding - seized)} unpaid.`, [k.b, k.a], [], { contract: k.id, unpaid: k.outstanding - seized });
      }
    }
  }
}
export const levelOf = (x: unknown): Level => { if (x === 'junior' || x === 'senior' || x === 'expert') return x; throw new ActionError('level must be junior, senior or expert'); };
