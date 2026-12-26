import { CONFIG as C } from './config.ts';
import { ActionError } from './ledger.ts';
import { rand } from './rng.ts';
import type { Action, Company, Offer, OfferKind, Product, Role, Segment } from './types.ts';
import { World, clamp, dateOf, emptyBooks, levelOf, profitOf, usd } from './world.ts';

const fail = (m: string): never => { throw new ActionError(m); };
const num = (a: Action, k: string, lo: number, hi: number, dflt?: number): number => {
  const raw = a[k] ?? dflt, v = typeof raw === 'string' ? Number(raw.replace(/[$,%\s]/g, '')) : Number(raw);
  if (raw === undefined || raw === null || !Number.isFinite(v)) return fail(`"${k}" must be a number`);
  if (v < lo || v > hi) return fail(`"${k}" must be between ${lo} and ${hi}`);
  return v;
};
const dollars = (a: Action, k: string, lo: number, dflt?: number): number => Math.round(num(a, k, lo, 1e12, dflt));
export const clean = (x: unknown, max: number): string => (typeof x === 'string' ? x : '').replace(/[\p{Cc}\p{Cf}<>`]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const text = (a: Action, k: string, max: number, required = true): string => { const t = clean(a[k], max); return !t && required ? fail(`"${k}" is required`) : t; };
const SEG = ['budget', 'mainstream', 'premium', 'business'];
const segment = (x: unknown): Segment => SEG.includes(x as string) ? x as Segment : fail(`segment must be one of ${SEG.join(', ')}`);
const role = (x: unknown): Role => ['operations', 'engineering', 'sales'].includes(x as string) ? x as Role : fail('role must be operations, engineering or sales');

function findCompany(w: World, x: unknown): Company {
  const q = clean(x, 80).toLowerCase();
  return Object.values(w.s.companies).find(c => c.status === 'active' && (c.id === q || c.name.toLowerCase() === q)) ?? fail(`No active company "${q}"`);
}
function own(w: World, fid: string, a: Action, key = 'company'): Company {
  const mine = w.owned(fid), raw = a[key];
  if ((raw === undefined || raw === '') && mine.length === 1) return mine[0]!;
  const c = findCompany(w, raw);
  return c.founderId === fid ? c : fail(`You do not control ${c.name}`);
}
function product(c: Company, a: Action): Product {
  const live = c.products.filter(p => p.active), q = clean(a.product, 80).toLowerCase();
  if (!q && live.length === 1) return live[0]!;
  return live.find(p => p.id === q || p.name.toLowerCase() === q) ?? fail(`${c.name} has no active product "${q}"`);
}
const market = (w: World, x: unknown) => { const q = clean(x, 60).toLowerCase(); return Object.values(w.s.markets).find(m => m.id === q || m.name.toLowerCase() === q) ?? fail(`Unknown market "${q}"`); };
const founder = (w: World, fid: string, x: unknown): string => {
  const q = clean(x, 60).toLowerCase(), f = Object.values(w.s.founders).find(z => z.id === q || z.name.toLowerCase() === q) ?? fail(`Unknown founder "${q}"`);
  return f.id === fid ? fail('You cannot deal with yourself') : f.id;
};
const spend = (w: World, c: Company, amount: number, kind: string, book: 'marketing' | 'rnd' | 'other' | null): void => {
  w.ledger.transfer('c:' + c.id, 'ext:suppliers', amount, kind);
  if (book) c.books[book] += amount;
};
const quarterly = (w: World, c: Company): number => c.history.slice(-3).reduce((s, h) => s + h.profit + h.interest + h.tax, 0) / Math.max(1, Math.min(3, c.history.length));
const retained = (c: Company): number => c.history.reduce((s, h) => s + h.profit, 0) - c.dividendsPaid;
export const loanLimit = (w: World, c: Company): number =>
  Math.max(0, Math.round(Math.max(C.loan.starter, quarterly(w, c) * 12 * C.loan.ebitdaMultiple + w.assets(c) * C.loan.assetShare) - w.debt(c)));

/** What the outside fund thinks a company is worth before new money: valuation, growth, the economy and a seeded mood. */
export function investorView(w: World, c: Company): number {
  const seed = c.valuation < C.fund.seedValue, mood = 0.8 + 0.4 * rand(w.s.seed, `fund:${c.id}:${w.s.month}`);
  return Math.max(seed ? C.fund.seedValue : 0, c.valuation) * (1 + Math.max(0, w.annual(c).growth)) * mood * w.s.macro.demand;
}

function control(w: World, c: Company): void {
  const top = Object.entries(c.shares).filter(([h]) => h !== 'fund').sort((a, b) => b[1] - a[1])[0];
  if (top && top[0] !== c.founderId && top[1] > (c.shares[c.founderId] ?? 0)) {
    const old = c.founderId; c.founderId = top[0];
    w.event('control_change', 3, `Control of ${c.name} passed from ${w.fname(old)} to ${w.fname(top[0])}.`, [top[0], old], [c.id], { from: old, to: top[0] });
  }
}
function issue(w: World, c: Company, holder: string, pct: number): void {
  c.shares[holder] = (c.shares[holder] ?? 0) + Math.round(w.totalShares(c) * pct / (1 - pct));
}
function addProduct(w: World, c: Company, a: Action, setupFactor: number): Product {
  if (c.products.filter(p => p.active).length >= 6) fail('A company can run at most 6 active products');
  const m = market(w, a.market), fid = c.founderId;
  const nc = w.s.contracts.find(k => k.status === 'active' && k.kind === 'noncompete' && k.b === fid && k.market === m.id);
  if (nc) fail(`Contract ${nc.id} bars you from ${m.name} until ${dateOf(nc.endMonth)}. You may break_contract and pay the ${usd(nc.penalty)} penalty.`);
  const name = text(a, 'product_name', 50), setup = Math.round(m.setup * setupFactor);
  const tier = Math.round(num(a, 'quality_tier', 1, 5, 3)), price = num(a, 'price', m.refPrice * 0.2, m.refPrice * 5), sg = segment(a.segment);
  const cash = w.cash(c);
  if (cash < setup) fail(`Entering ${m.name} costs ${usd(setup)} in setup; ${c.name} has ${usd(cash)}`);
  const equip = Math.min(cash - setup, dollars(a, 'equipment_budget', 0, Math.round((cash - setup) * 0.4)));
  if (setup > 0) spend(w, c, setup, 'market_entry', 'other');
  if (equip > 0) spend(w, c, equip, 'equipment', null);
  const p: Product = {
    id: w.id('p'), name, description: clean(a.product_description, 240), market: m.id, segment: sg, price: Math.round(price * 100) / 100, tier,
    quality: 32 + 8 * tier, awareness: 0, capacity: equip / (m.capex * m.refPrice), launchMonth: w.s.month + m.devMonths, active: true,
    lastUnits: 0, lastDemand: 0, lastRevenue: 0, share: 0, monthUnits: 0, monthDemand: 0, monthRevenue: 0, carry: 0, cogsCarry: 0,
  };
  const rivals = w.active().filter(x => x.founderId !== fid && x.products.some(q => q.active && q.market === m.id));
  c.products.push(p);
  for (const r of new Set(rivals.map(x => x.founderId))) { w.relate(r, fid, -2, 8, 0, `${c.name} entered my market, ${m.name}`); w.relate(fid, r, 0, 5, 0); }
  return p;
}
function absorb(w: World, into: Company, t: Company): void {
  if (w.cash(t) > 0) w.ledger.transfer('c:' + t.id, 'c:' + into.id, w.cash(t), 'merger_cash');
  into.products.push(...t.products.map(p => ({ ...p })));
  for (const x of t.staff) { const y = into.staff.find(z => z.role === x.role && z.level === x.level); if (y) { y.salaryMult = (y.salaryMult * y.count + x.salaryMult * x.count) / (y.count + x.count); y.count += x.count; } else into.staff.push({ ...x }); }
  into.loans.push(...t.loans); into.arrears += t.arrears; into.breakthroughs += t.breakthroughs; into.fundInvested += t.fundInvested;
  into.marketingBudget += t.marketingBudget; into.rndBudget += t.rndBudget;
  t.products = t.products.map(p => ({ ...p, active: false })); t.staff = []; t.loans = []; t.arrears = 0;
  t.status = 'acquired'; t.endedMonth = w.s.month; t.valuation = 0;
  for (const k of w.s.contracts) { if (k.companyA === t.id) k.companyA = into.id; if (k.companyB === t.id) k.companyB = into.id; if (k.status === 'active' && k.kind === 'partnership' && k.companyA === k.companyB) k.status = 'void'; }
  for (const o of w.s.offers) if (o.status === 'open' && (o.companyFrom === t.id || o.companyTo === t.id)) o.status = 'withdrawn';
}

function accept(w: World, o: Offer): string {
  const F = (id: string) => 'f:' + id, s = w.s, A = w.fname(o.from), B = w.fname(o.to);
  const cTo = o.companyTo ? s.companies[o.companyTo]! : null, cFrom = o.companyFrom ? s.companies[o.companyFrom]! : null;
  for (const c of [cTo, cFrom]) if (c && c.status !== 'active') fail(`${c.name} no longer exists`);
  const contract = (kind: 'partnership' | 'noncompete' | 'loan', x: object) => {
    const k = { id: w.id('k'), kind, a: o.from, b: o.to, companyA: o.companyFrom, companyB: o.companyTo, market: o.market, startMonth: s.month, endMonth: s.month + o.months, penalty: o.penalty, outstanding: 0, monthly: 0, rate: 0, missed: 0, status: 'active' as const, ...x };
    s.contracts.push(k); return k;
  };
  let msg = '';
  switch (o.kind) {
    case 'invest': {
      const c = cTo!, seeking = c.founderId === o.from, investor = seeking ? o.to : o.from;
      if (c.founderId !== o.from && c.founderId !== o.to) fail(`Control of ${c.name} has changed`);
      w.ledger.transfer(F(investor), 'c:' + c.id, o.cash, 'equity_investment');
      issue(w, c, investor, o.pct / 100);
      msg = `${w.fname(investor)} invested ${usd(o.cash)} in ${c.name} for a ${o.pct}% stake.`;
      w.event('investment', o.cash >= 50_000 ? 3 : 2, msg, [investor, c.founderId], [c.id], { amount: o.cash, pct: o.pct, source: 'founder', offer: o.id });
      control(w, c); break;
    }
    case 'acquire': {
      const t = cTo!, buyer = t.founderId === o.from ? o.to : o.from, seller = t.founderId;
      if (seller !== o.from && seller !== o.to) fail(`Control of ${t.name} has changed`);
      if (cFrom && cFrom.founderId !== buyer) fail(`${cFrom.name} is no longer controlled by the buyer`);
      const payer = cFrom ? 'c:' + cFrom.id : F(buyer), payerName = cFrom?.name ?? w.fname(buyer), value = t.valuation;
      if (w.ledger.balance(payer) < o.cash) fail(`${payerName} cannot fund the ${usd(o.cash)} price`);
      let left = o.cash;
      const hs = Object.entries(t.shares).filter(([, n]) => n > 0), tot = w.totalShares(t);
      hs.forEach(([h, n], i) => { const amt = i === hs.length - 1 ? left : Math.floor(o.cash * n / tot); left -= amt; const to = h === 'fund' ? 'v:fund' : F(h); if (amt > 0 && to !== payer) w.ledger.transfer(payer, to, amt, 'acquisition'); });
      if (cFrom) absorb(w, cFrom, t); else { t.shares = { [buyer]: 1_000_000 }; t.founderId = buyer; t.fundInvested = 0; }
      msg = `${payerName} acquired ${t.name} from ${w.fname(seller)} for ${usd(o.cash)}.`;
      w.event('acquisition', 3, msg, [buyer, seller], [t.id, ...(cFrom ? [cFrom.id] : [])], { price: o.cash, valuation: value, offer: o.id }); break;
    }
    case 'merge': {
      const a = cFrom!, b = cTo!;
      if (a.founderId !== o.from || b.founderId !== o.to) fail('Control of one of the companies has changed');
      const va = Math.max(1000, a.valuation), vb = Math.max(1000, b.valuation), minted = w.totalShares(a) * vb / va, tb = w.totalShares(b);
      for (const [h, n] of Object.entries(b.shares)) a.shares[h] = (a.shares[h] ?? 0) + Math.round(minted * n / tb);
      absorb(w, a, b);
      msg = `${b.name} merged into ${a.name} in a share swap at ${usd(vb)} and ${usd(va)} valuations.`;
      w.event('merger', 3, msg, [o.from, o.to], [a.id, b.id], { valuationA: va, valuationB: vb, offer: o.id });
      control(w, a); break;
    }
    case 'partnership': {
      if (cFrom!.founderId !== o.from || cTo!.founderId !== o.to) fail('Control of one of the companies has changed');
      if (o.cash > 0) w.ledger.transfer('c:' + cFrom!.id, 'c:' + cTo!.id, o.cash, 'partnership_fee');
      if (o.cash > 0) cFrom!.books.other += o.cash;
      const k = contract('partnership', {});
      msg = `${cFrom!.name} and ${cTo!.name} signed a ${o.months}-month partnership${o.cash ? ` with ${usd(o.cash)} paid up front` : ''}.`;
      w.event('partnership', 2, msg, [o.from, o.to], [cFrom!.id, cTo!.id], { contract: k.id, months: o.months, penalty: o.penalty }); break;
    }
    case 'noncompete': {
      if (o.cash > 0) w.ledger.transfer(F(o.from), F(o.to), o.cash, 'noncompete_fee');
      const k = contract('noncompete', {}), m = s.markets[o.market!]!;
      msg = `${B} agreed not to launch new products in ${m.name} for ${o.months} months${o.cash ? ` in exchange for ${usd(o.cash)} from ${A}` : ` at ${A}'s request`}.`;
      w.event('noncompete', 2, msg, [o.from, o.to], [], { contract: k.id, market: m.id, months: o.months }); break;
    }
    case 'loan': {
      w.ledger.transfer(F(o.from), F(o.to), o.cash, 'founder_loan');
      const r = o.monthlyRate / 12, monthly = Math.ceil(r > 0 ? o.cash * r / (1 - Math.pow(1 + r, -o.months)) : o.cash / o.months);
      const k = contract('loan', { outstanding: o.cash, monthly, rate: o.monthlyRate });
      msg = `${A} lent ${B} ${usd(o.cash)} at ${(o.monthlyRate * 100).toFixed(1)}% a year over ${o.months} months.`;
      w.event('founder_loan', 2, msg, [o.from, o.to], [], { contract: k.id, amount: o.cash }); break;
    }
  }
  o.status = 'accepted';
  w.relate(o.from, o.to, 10, -3, 5, `accepted my ${o.kind} offer`); w.relate(o.to, o.from, 8, -3, 5, `we agreed a ${o.kind} deal`);
  return msg;
}

type Handler = (w: World, fid: string, a: Action) => string;
const H: Record<string, Handler> = {
  found_company(w, fid, a) {
    if (w.owned(fid).length >= 6) fail('You can control at most 6 companies');
    const name = text(a, 'name', 40), m = market(w, a.market);
    if (Object.values(w.s.companies).some(c => c.name.toLowerCase() === name.toLowerCase())) fail(`The name ${name} is taken`);
    const capital = dollars(a, 'capital', m.setup + 200);
    if (w.ledger.balance('f:' + fid) < capital) fail(`You have ${usd(w.ledger.balance('f:' + fid))}, not ${usd(capital)}`);
    if (!clean(a.product_name, 50)) a.product_name = name;
    const id = w.id('c');
    const c: Company = {
      id, name, description: clean(a.description, 300), tagline: clean(a.tagline, 100), founderId: fid, createdMonth: w.s.month, status: 'active', endedMonth: null,
      shares: { [fid]: 1_000_000 }, products: [], staff: [], loans: [], marketingBudget: 0, rndBudget: 0, reputation: 45, arrears: 0, distress: 0, breakthroughs: 0,
      lossCarry: 0, lastRaise: -99, fundInvested: 0, dividendsPaid: 0, lastCampaign: -1, books: emptyBooks(), history: [], valuation: 0, bottleneck: 'no product on sale yet',
    };
    // Validate the product fully against a dry copy before any money moves.
    segment(a.segment); num(a, 'price', m.refPrice * 0.2, m.refPrice * 5); num(a, 'quality_tier', 1, 5, 3); num(a, 'equipment_budget', 0, 1e12, 0);
    const nc = w.s.contracts.find(k => k.status === 'active' && k.kind === 'noncompete' && k.b === fid && k.market === m.id);
    if (nc) fail(`Contract ${nc.id} bars you from ${m.name} until ${dateOf(nc.endMonth)}`);
    w.ledger.open('c:' + id); w.s.companies[id] = c;
    w.ledger.transfer('f:' + fid, 'c:' + id, capital, 'founder_capital');
    const p = addProduct(w, c, a, 1);
    w.event('company_founded', 2, `${w.fname(fid)} founded ${name} in ${m.name} with ${usd(capital)}, planning to sell ${p.name} at $${p.price}.`, [fid], [id], { market: m.id, capital, price: p.price });
    return `Founded ${name} (id ${id}). ${usd(w.cash(c))} left in the company. Product goes on sale ${m.devMonths ? 'in ' + dateOf(p.launchMonth) : 'now'}, capacity ${Math.floor(p.capacity)} units/month.`;
  },
  launch_product(w, fid, a) {
    const c = own(w, fid, a), m = market(w, a.market), had = c.products.some(p => p.active && p.market === m.id), p = addProduct(w, c, a, had ? 0.6 : 1);
    w.event('product_launch', 2, `${c.name} announced ${p.name}, a ${m.name} product priced at $${p.price}.`, [fid], [c.id], { market: m.id, price: p.price });
    return `${p.name} added (id ${p.id}), capacity ${Math.floor(p.capacity)} units/month, on sale ${m.devMonths ? 'in ' + dateOf(p.launchMonth) : 'now'}.`;
  },
  set_price(w, fid, a) {
    const c = own(w, fid, a), p = product(c, a), m = w.s.markets[p.market]!, old = p.price;
    p.price = Math.round(num(a, 'price', m.refPrice * 0.2, m.refPrice * 5) * 100) / 100;
    const change = p.price / old - 1;
    if (Math.abs(change) < 0.005) return 'Price unchanged.';
    if (change < -0.04) for (const r of new Set(w.active().filter(x => x.founderId !== fid && x.products.some(q => q.active && q.market === p.market)).map(x => x.founderId)))
      w.relate(r, fid, -1, 4, 0, `${c.name} cut prices against me in ${m.name}`);
    w.event('price_change', 1, `${c.name} ${change < 0 ? 'cut' : 'raised'} the price of ${p.name} from $${old} to $${p.price}.`, [fid], [c.id], { market: p.market, from: old, to: p.price });
    return `Price is now $${p.price}. Unit cost is about $${w.unitCost(p).toFixed(2)}.`;
  },
  set_budgets(w, fid, a) {
    const c = own(w, fid, a);
    if (a.marketing !== undefined) c.marketingBudget = dollars(a, 'marketing', 0);
    if (a.rnd !== undefined) c.rndBudget = dollars(a, 'rnd', 0);
    return `${c.name} monthly budgets: marketing ${usd(c.marketingBudget)}, R&D ${usd(c.rndBudget)} (spent each month while cash lasts).`;
  },
  campaign(w, fid, a) {
    const c = own(w, fid, a), p = product(c, a), amt = dollars(a, 'spend', 100), slogan = clean(a.slogan, 120);
    if (c.lastCampaign === w.s.month) fail('Only one campaign per company per month');
    spend(w, c, amt, 'campaign', 'marketing'); c.lastCampaign = w.s.month;
    const before = p.awareness; w.advertise(c, p, amt, c.history.at(-1)?.revenue ?? 0);
    w.event('campaign', 1, `${c.name} ran a ${usd(amt)} campaign for ${p.name}${slogan ? `: “${slogan.replace(/\.$/, '')}”` : ''}.`, [fid], [c.id], { spend: amt, slogan });
    const m = w.s.markets[p.market]!, buyers = m.size / m.refPrice;
    return `Campaign ran. Buyers who know ${p.name} went from about ${Math.round(before * buyers).toLocaleString('en-US')} to ${Math.round(p.awareness * buyers).toLocaleString('en-US')}.`;
  },
  hire(w, fid, a) {
    const c = own(w, fid, a), r = role(a.role), l = levelOf(a.level), n = Math.round(num(a, 'count', 1, 100_000)), mult = num(a, 'salary_mult', 0.7, 2, 1);
    const cap = Math.max(C.hireCapBase, Math.ceil(w.headcount(c) * C.hireCapGrowth));
    if (n > cap) fail(`${c.name} can absorb at most ${cap} new hires in one action`);
    const fee = Math.round(n * C.staff[l].salary * mult * C.hiringFee);
    spend(w, c, fee, 'recruiting', 'other');
    const x = c.staff.find(y => y.role === r && y.level === l);
    if (x) { x.salaryMult = (x.salaryMult * x.count + mult * n) / (x.count + n); x.count += n; } else c.staff.push({ role: r, level: l, count: n, salaryMult: mult });
    if (n >= 20) w.event('hiring', 1, `${c.name} hired ${n} ${l} ${r} staff.`, [fid], [c.id], { count: n });
    return `Hired ${n}. Recruiting cost ${usd(fee)}. Monthly payroll is now ${usd(w.payroll(c))}.`;
  },
  fire(w, fid, a) {
    const c = own(w, fid, a), r = role(a.role), l = levelOf(a.level), x = c.staff.find(y => y.role === r && y.level === l) ?? fail(`${c.name} has no ${l} ${r} staff`);
    const n = Math.min(x.count, Math.round(num(a, 'count', 1, 1e6))), cost = Math.round(n * C.staff[l].salary * x.salaryMult * C.severance);
    spend(w, c, cost, 'severance', 'other'); x.count -= n; c.staff = c.staff.filter(y => y.count > 0);
    c.reputation = clamp(c.reputation - Math.min(5, 1 + n / 20), 0, 100);
    w.event('layoffs', n >= 10 ? 2 : 1, `${c.name} laid off ${n} ${l} ${r} staff.`, [fid], [c.id], { count: n });
    return `Laid off ${n} at a severance cost of ${usd(cost)}.`;
  },
  set_salary(w, fid, a) {
    const c = own(w, fid, a), r = role(a.role), l = levelOf(a.level), x = c.staff.find(y => y.role === r && y.level === l) ?? fail(`${c.name} has no ${l} ${r} staff`);
    x.salaryMult = num(a, 'salary_mult', 0.7, 2);
    return `Salaries set to ${x.salaryMult} times the market rate. Payroll ${usd(w.payroll(c))}/month.`;
  },
  expand_capacity(w, fid, a) {
    const c = own(w, fid, a), p = product(c, a), m = w.s.markets[p.market]!, amt = dollars(a, 'spend', 50);
    spend(w, c, amt, 'equipment', null); p.capacity += amt / (m.capex * m.refPrice);
    if (amt >= 250_000) w.event('expansion', 2, `${c.name} put ${usd(amt)} into new capacity for ${p.name}.`, [fid], [c.id], { spend: amt });
    return `Capacity for ${p.name} is now ${Math.floor(p.capacity)} units/month.`;
  },
  sell_capacity(w, fid, a) {
    const c = own(w, fid, a), p = product(c, a), m = w.s.markets[p.market]!, pct = num(a, 'pct', 1, 100) / 100, got = Math.round(p.capacity * pct * m.capex * m.refPrice * C.liquidation);
    p.capacity *= 1 - pct; if (got > 0) w.ledger.transfer('ext:suppliers', 'c:' + c.id, got, 'asset_sale');
    return `Sold ${Math.round(pct * 100)}% of ${p.name}'s equipment for ${usd(got)}.`;
  },
  discontinue_product(w, fid, a) {
    const c = own(w, fid, a), p = product(c, a);
    H.sell_capacity!(w, fid, { type: '', company: c.id, product: p.id, pct: 100 }); p.active = false;
    w.event('product_ended', 2, `${c.name} discontinued ${p.name}.`, [fid], [c.id], {});
    return `${p.name} discontinued and its equipment sold.`;
  },
  pivot(w, fid, a) {
    const c = own(w, fid, a), old = product(c, a), m0 = w.s.markets[old.market]!, m1 = market(w, a.market);
    if (m0.id === m1.id) fail('Choose a different market to pivot into');
    const carried = old.capacity * m0.capex * m0.refPrice * 0.5;
    const p = addProduct(w, c, { ...a, equipment_budget: a.equipment_budget ?? 0 }, 0.7);
    p.capacity += carried / (m1.capex * m1.refPrice); old.active = false; old.capacity = 0;
    w.event('pivot', 3, `${c.name} pivoted from ${m0.name} to ${m1.name}, replacing ${old.name} with ${p.name}.`, [fid], [c.id], { from: m0.id, to: m1.id });
    return `Pivoted. ${p.name} starts with capacity ${Math.floor(p.capacity)} units/month.`;
  },
  invent_category(w, fid, a) {
    const c = own(w, fid, a), parent = market(w, a.parent_market), name = text(a, 'name', 40);
    if (c.breakthroughs < 1) fail(`${c.name} has no unused research breakthrough. Breakthroughs come from sustained R&D.`);
    if (Object.values(w.s.markets).some(m => m.name.toLowerCase() === name.toLowerCase())) fail('That category already exists');
    spend(w, c, C.inventCost, 'category_creation', 'rnd'); c.breakthroughs--;
    const id = w.id('m'), root = parent.parent ? w.s.markets[parent.parent]! : parent;
    w.s.markets[id] = { ...root, id, name, parent: root.id, inventedBy: c.id, createdMonth: w.s.month, size: root.size * 0.08, cap: root.size * 0.9, growth: 0.04, incumbents: 1.2, trend: 1.1, lastSales: 0, setup: root.setup };
    w.event('category_invented', 3, `${c.name} created an entirely new market category: ${name}, an offshoot of ${root.name}.`, [fid], [c.id], { market: id, parent: root.id, description: clean(a.description, 200) });
    return `New market "${name}" (id ${id}) now exists. Anyone may enter it. Use launch_product to sell there.`;
  },
  research_market(w, fid, a) {
    const m = market(w, a.market);
    w.ledger.transfer('f:' + fid, 'ext:suppliers', 250, 'market_research');
    const rivals = w.active().flatMap(c => c.products.filter(p => p.active && p.market === m.id).map(p => `${c.name}: ${p.name} $${p.price}, quality ${Math.round(p.quality)}, known to ${Math.round(p.awareness * m.size / m.refPrice).toLocaleString('en-US')} buyers, share ${(p.share * 100).toFixed(2)}%`));
    const best = Object.entries(m.segments).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ');
    const note = `${m.name} (${dateOf(w.s.month)}): spend ${usd(m.size * m.trend * w.s.macro.demand)}/month, growing ${(m.growth * 100).toFixed(1)}%/month. Buyers by segment: ${best}. Price elasticity ${m.elasticity}, quality importance ${m.qualityWeight}. Reaching one buyer costs about $${(m.reachCost * m.refPrice).toFixed(2)}. Equipment costs $${(m.capex * m.refPrice).toFixed(2)} per unit/month. One worker handles about ${usd(m.revPerWorker)} of sales a month. Startup rivals: ${rivals.join('; ') || 'none'}.`;
    const r = w.s.founders[fid]!.research; r.push(note); if (r.length > 4) r.shift();
    return 'Report added to your research file.';
  },
  borrow(w, fid, a) {
    const c = own(w, fid, a), amt = dollars(a, 'amount', 500), limit = loanLimit(w, c);
    if (c.distress > 0) fail('The bank will not lend to a company in arrears');
    if (amt > limit) fail(`The bank will lend ${c.name} at most ${usd(limit)} now`);
    const lev = (w.debt(c) + amt) / Math.max(1, w.debt(c) + amt + c.valuation), rate = w.s.macro.rate + C.loan.spread + C.loan.leverageSpread * lev;
    w.ledger.transfer('ext:bank', 'c:' + c.id, amt, 'loan');
    c.loans.push({ id: w.id('l'), principal: amt, outstanding: amt, rate, monthly: Math.ceil(amt / C.loan.termMonths), monthTaken: w.s.month });
    w.event('loan', amt >= 100_000 ? 2 : 1, `${c.name} borrowed ${usd(amt)} from the bank at ${(rate * 100).toFixed(1)}%.`, [fid], [c.id], { amount: amt, rate });
    return `Borrowed ${usd(amt)} at ${(rate * 100).toFixed(1)}% a year, repaid over ${C.loan.termMonths} months.`;
  },
  repay(w, fid, a) {
    const c = own(w, fid, a); let left = Math.min(dollars(a, 'amount', 1), Math.round(c.loans.reduce((s, l) => s + l.outstanding, 0)));
    if (left <= 0) fail(`${c.name} has no loans`);
    w.ledger.transfer('c:' + c.id, 'ext:bank', left, 'loan_principal');
    const paid = left;
    for (const l of [...c.loans].sort((x, y) => y.rate - x.rate)) { const p = Math.min(left, l.outstanding); l.outstanding -= p; left -= p; }
    c.loans = c.loans.filter(l => l.outstanding > 0);
    return `Repaid ${usd(paid)}.`;
  },
  raise_investment(w, fid, a) {
    const c = own(w, fid, a), amt = dollars(a, 'amount', 1000), pct = num(a, 'equity_pct', C.fund.minEquity * 100, C.fund.maxEquity * 100) / 100;
    if (w.s.month - c.lastRaise < C.fund.cooldownMonths) fail(`${c.name} raised recently; investors will look again in ${dateOf(c.lastRaise + C.fund.cooldownMonths)}`);
    const seed = c.valuation < C.fund.seedValue;
    if (seed && Object.values(w.s.companies).some(x => x.founderId === fid && x.fundInvested > 0 && w.s.month - x.createdMonth < 12)) fail('Investors back only one early-stage venture per founder per year');
    const worth = investorView(w, c), pre = amt / pct - amt;
    if (c.distress > 0) fail('Investors will not fund a company in arrears');
    if (pre > worth) fail(`Investors declined: your terms value ${c.name} at ${usd(pre)} before the money; they see about ${usd(worth)}`);
    if (amt > worth * C.fund.maxShareOfValue) fail(`Investors will put in at most ${usd(worth * C.fund.maxShareOfValue)} this round`);
    w.ledger.transfer('v:fund', 'c:' + c.id, amt, 'equity_investment');
    issue(w, c, 'fund', pct); c.lastRaise = w.s.month; c.fundInvested += amt;
    w.event('investment', amt >= 100_000 ? 3 : 2, `${c.name} raised ${usd(amt)} from outside investors for ${(pct * 100).toFixed(1)}% of the company.`, [fid], [c.id], { amount: amt, pct: pct * 100, source: 'fund' });
    return `Raised ${usd(amt)}. You now hold ${(w.stake(c, fid) * 100).toFixed(1)}%.`;
  },
  sell_shares(w, fid, a) {
    const c = findCompany(w, a.company), pct = num(a, 'pct', 1, 100) / 100, mine = c.shares[fid] ?? 0;
    if (c.history.length < 6) fail('The secondary market only buys shares of companies with 6 months of accounts');
    const n = Math.min(mine, Math.round(w.totalShares(c) * pct)); if (n <= 0) fail(`You own no shares in ${c.name}`);
    if (c.founderId === fid && n > mine * 0.5) fail('A controlling founder can sell at most half of their shares at once');
    const got = Math.floor(c.valuation * n / w.totalShares(c) * 0.9); if (got < 1) fail('Those shares are worthless');
    w.ledger.transfer('v:fund', 'f:' + fid, got, 'share_sale'); c.shares[fid] = mine - n; c.shares.fund = (c.shares.fund ?? 0) + n;
    w.event('share_sale', 2, `${w.fname(fid)} sold ${(n / w.totalShares(c) * 100).toFixed(1)}% of ${c.name} to outside investors for ${usd(got)}.`, [fid], [c.id], { amount: got });
    control(w, c); return `Sold for ${usd(got)} (a 10% discount to valuation).`;
  },
  inject_capital(w, fid, a) {
    const c = own(w, fid, a), amt = dollars(a, 'amount', 1), total = w.totalShares(c), v = Math.max(c.valuation, 1000);
    w.ledger.transfer('f:' + fid, 'c:' + c.id, amt, 'founder_capital');
    if (Object.keys(c.shares).length > 1) c.shares[fid] = (c.shares[fid] ?? 0) + Math.round(total * amt / v);
    return `Moved ${usd(amt)} of your own cash into ${c.name}.`;
  },
  pay_dividend(w, fid, a) {
    const c = own(w, fid, a), amt = dollars(a, 'amount', 10), max = Math.max(0, Math.floor(retained(c)));
    if (amt > max) fail(`Dividends can only come from retained earnings (${usd(max)} available)`);
    if (amt > w.cash(c)) fail(`${c.name} only has ${usd(w.cash(c))}`);
    const total = w.totalShares(c); let mine = 0;
    for (const [h, n] of Object.entries(c.shares)) {
      const gross = Math.floor(amt * n / total), tax = h === 'fund' ? 0 : Math.floor(gross * C.dividendTax);
      if (gross - tax > 0) w.ledger.transfer('c:' + c.id, h === 'fund' ? 'v:fund' : 'f:' + h, gross - tax, 'dividend');
      if (tax > 0) w.ledger.transfer('c:' + c.id, 'ext:government', tax, 'dividend_tax');
      if (h === fid) mine = gross - tax;
    }
    c.dividendsPaid += amt;
    if (amt >= 100_000) w.event('dividend', 2, `${c.name} paid a ${usd(amt)} dividend.`, [fid], [c.id], { amount: amt });
    return `You received ${usd(mine)} after tax.`;
  },
  close_company(w, fid, a) {
    const c = own(w, fid, a), owed = w.debt(c), assets = w.cash(c) + w.assets(c) * C.liquidation;
    if (owed > assets) fail(`${c.name} owes more than its assets are worth; use declare_bankruptcy`);
    const got = w.liquidate(c, 'closed');
    w.event('company_closed', 2, `${w.fname(fid)} wound up ${c.name} in an orderly closure, returning ${usd(got)} to its founders.`, [fid], [c.id], { returned: got });
    return `Closed ${c.name}; ${usd(got)} returned to founder shareholders.`;
  },
  declare_bankruptcy(w, fid, a) {
    const c = own(w, fid, a);
    if (w.debt(c) <= 0) fail(`${c.name} has no debts; use close_company`);
    w.bankrupt(c, true); return `${c.name} is bankrupt.`;
  },
  make_offer(w, fid, a) {
    const to = founder(w, fid, a.to), kind = a.kind as OfferKind;
    if (!['invest', 'acquire', 'merge', 'partnership', 'noncompete', 'loan'].includes(kind)) fail('kind must be invest, acquire, merge, partnership, noncompete or loan');
    if (w.s.offers.filter(o => o.from === fid && o.status === 'open').length >= 5) fail('You already have 5 open offers');
    const o: Offer = { id: w.id('o'), kind, from: fid, to, month: w.s.month, status: 'open', companyFrom: null, companyTo: null, market: null, cash: 0, pct: 0, months: 0, monthlyRate: 0, penalty: 0, note: clean(a.note, 300) };
    let terms = '';
    const party = (c: Company) => c.founderId === fid || c.founderId === to ? c : fail(`${c.name} is controlled by neither of you`);
    if (kind === 'invest') {
      const c = party(findCompany(w, a.company)); o.companyTo = c.id; o.cash = dollars(a, 'cash', 100); o.pct = num(a, 'pct', 0.5, 49);
      if (c.founderId === to && w.ledger.balance('f:' + fid) < o.cash) fail(`You have only ${usd(w.ledger.balance('f:' + fid))} of personal cash`);
      terms = c.founderId === to ? `invest ${usd(o.cash)} in ${c.name} for ${o.pct}%` : `sell ${o.pct}% of ${c.name} for ${usd(o.cash)}`;
    } else if (kind === 'acquire') {
      const c = party(findCompany(w, a.company)); o.companyTo = c.id; o.cash = dollars(a, 'cash', 1);
      if (c.founderId === to) { if (a.with_company) o.companyFrom = own(w, fid, a, 'with_company').id; const bal = w.ledger.balance(o.companyFrom ? 'c:' + o.companyFrom : 'f:' + fid); if (bal < o.cash) fail(`The buyer has only ${usd(bal)}`); }
      terms = c.founderId === to ? `buy ${c.name} for ${usd(o.cash)}` : `sell ${c.name} for ${usd(o.cash)}`;
    } else if (kind === 'merge' || kind === 'partnership') {
      const mine = own(w, fid, a, 'with_company'), theirs = findCompany(w, a.company); if (theirs.founderId !== to) fail(`${theirs.name} is not controlled by ${w.fname(to)}`);
      o.companyFrom = mine.id; o.companyTo = theirs.id;
      if (kind === 'partnership') { o.months = Math.round(num(a, 'months', 3, 36, 12)); o.cash = dollars(a, 'cash', 0, 0); o.penalty = dollars(a, 'penalty', 0, 0); }
      terms = kind === 'merge' ? `merge ${theirs.name} into ${mine.name}` : `partner ${mine.name} with ${theirs.name} for ${o.months} months${o.cash ? `, paying ${usd(o.cash)}` : ''}, penalty ${usd(o.penalty)}`;
    } else if (kind === 'noncompete') {
      o.market = market(w, a.market).id; o.months = Math.round(num(a, 'months', 3, 36, 12)); o.cash = dollars(a, 'cash', 0, 0); o.penalty = dollars(a, 'penalty', 0, 0);
      terms = `pay ${usd(o.cash)} for ${w.fname(to)} to launch nothing new in ${w.s.markets[o.market]!.name} for ${o.months} months, penalty ${usd(o.penalty)}`;
    } else {
      o.cash = dollars(a, 'cash', 100); o.months = Math.round(num(a, 'months', 3, 36, 12)); o.monthlyRate = num(a, 'annual_rate_pct', 0, 60, 10) / 100;
      if (w.ledger.balance('f:' + fid) < o.cash) fail(`You have only ${usd(w.ledger.balance('f:' + fid))} of personal cash`);
      terms = `lend ${usd(o.cash)} over ${o.months} months at ${(o.monthlyRate * 100).toFixed(1)}%`;
    }
    w.s.offers.push(o);
    w.event('offer_made', kind === 'acquire' || kind === 'merge' ? 2 : 1, `${w.fname(fid)} offered ${w.fname(to)} to ${terms}.`, [fid, to], [o.companyTo, o.companyFrom].filter(x => x !== null), { offer: o.id, kind }, true);
    return `Offer ${o.id} sent to ${w.fname(to)}: ${terms}. It expires in two months.`;
  },
  respond_offer(w, fid, a) {
    const o = w.s.offers.find(x => x.id === clean(a.offer_id, 20) && x.to === fid) ?? fail('No such offer addressed to you');
    if (o.status !== 'open') fail(`Offer ${o.id} is ${o.status}`);
    if (a.accept === true || a.accept === 'true') {
      try { return accept(w, o); } catch (e) { if (e instanceof ActionError) { o.status = 'failed'; w.relate(fid, o.from, -4, 0, 0, `their ${o.kind} offer fell through`); } throw e; }
    }
    o.status = 'rejected'; w.relate(o.from, fid, -2, 1, 0, `rejected my ${o.kind} offer`);
    w.event('offer_rejected', o.kind === 'acquire' || o.kind === 'merge' ? 2 : 1, `${w.fname(fid)} rejected ${w.fname(o.from)}'s ${o.kind} offer.`, [fid, o.from], [o.companyTo, o.companyFrom].filter(x => x !== null), { offer: o.id }, true);
    return `Rejected offer ${o.id}.`;
  },
  break_contract(w, fid, a) {
    const k = w.s.contracts.find(x => x.id === clean(a.contract_id, 20) && x.status === 'active' && (x.a === fid || x.b === fid)) ?? fail('No such active contract of yours');
    if (k.kind === 'loan') fail('Loans cannot be cancelled by the borrower or lender');
    if (k.kind === 'noncompete' && k.b !== fid) fail('Only the restricted party can break a non-compete');
    const other = k.a === fid ? k.b : k.a;
    if (k.penalty > 0) w.ledger.transfer('f:' + fid, 'f:' + other, k.penalty, 'contract_penalty');
    k.status = 'broken'; w.relate(other, fid, -40, 25, -40, `broke our ${k.kind} contract`);
    for (const f of Object.keys(w.s.founders)) if (f !== fid && f !== other) w.relate(f, fid, -6, 0, 0, `broke a contract with ${w.fname(other)}`);
    for (const c of w.owned(fid)) c.reputation = clamp(c.reputation - 4, 0, 100);
    w.event('contract_broken', 3, `${w.fname(fid)} broke a ${k.kind} contract with ${w.fname(other)}${k.penalty ? `, paying a ${usd(k.penalty)} penalty` : ''}.`, [fid, other], [k.companyA, k.companyB].filter(x => x !== null), { contract: k.id, penalty: k.penalty });
    return `Contract ${k.id} broken.`;
  },
  pay_founder(w, fid, a) {
    const to = founder(w, fid, a.to), amt = dollars(a, 'amount', 1), memo = clean(a.memo, 120);
    w.ledger.transfer('f:' + fid, 'f:' + to, amt, 'founder_payment');
    w.relate(to, fid, Math.min(8, 2 + Math.log10(amt)), 0, 3, `paid me ${usd(amt)}${memo ? ` (${memo})` : ''}`);
    w.event('founder_payment', amt >= 10_000 ? 2 : 1, `${w.fname(fid)} paid ${w.fname(to)} ${usd(amt)}.`, [fid, to], [], { amount: amt, memo }, true);
    return `Paid ${w.fname(to)} ${usd(amt)} from your personal cash.`;
  },
  message(w, fid, a) {
    const to = founder(w, fid, a.to), t = text(a, 'text', C.limits.messageChars);
    w.s.messages.push({ id: w.id('g'), month: w.s.month, from: fid, to, text: t, channel: 'private' });
    return `Message sent to ${w.fname(to)}.`;
  },
  announce(w, fid, a) {
    const t = text(a, 'text', C.limits.messageChars), id = w.id('g');
    w.s.messages.push({ id, month: w.s.month, from: fid, to: 'public', text: t, channel: 'public' });
    w.event('announcement', 1, `${w.fname(fid)} said publicly: “${t}”`, [fid], [], { message: id });
    return 'Announcement made.';
  },
};
export const ACTION_TYPES = Object.keys(H);
export const RESPONSE_ACTIONS = ['respond_offer', 'make_offer', 'message', 'announce', 'break_contract', 'pay_founder'];

/** The only way an agent can touch the world. Anything invalid is rejected whole and leaves balances unchanged. */
export function execute(w: World, fid: string, a: Action, allowed: string[] = ACTION_TYPES): { type: string; ok: boolean; detail: string } {
  const type = clean(a?.type, 40);
  if (!w.s.founders[fid]) return { type, ok: false, detail: 'Unknown founder' };
  if (!Object.hasOwn(H, type) || !allowed.includes(type)) return { type, ok: false, detail: `Action "${type}" is not permitted here` };
  try { const detail = H[type]!(w, fid, { ...a }); w.revalue(); return { type, ok: true, detail }; }
  catch (e) { if (e instanceof ActionError) return { type, ok: false, detail: e.message }; throw e; }
}
export { profitOf };
