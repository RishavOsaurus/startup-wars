import { World, clamp } from './engine/world.ts';
import { execute } from './engine/actions.ts';

/** One-off event, applied with --trigger-break when resuming a run. Moves no money. */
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

/** Second one-off event set, applied with --trigger-break shakeup. Moves no money. Founders still choose how to respond. */
export function triggerShakeup(w: World): void {
  const top = (id: string) => w.owned(id).sort((a, b) => b.valuation - a.valuation)[0];
  const ines = top('ines'), dorian = top('dorian'), rafa = top('rafa'), p = ines?.products.find(x => x.active);
  if (!ines || !dorian || !rafa || !p) throw new Error('Ines, Dorian and Rafa each need an active company');
  const m = w.s.markets[p.market]!;
  p.awareness = clamp(p.awareness + 60_000 / (m.size / m.refPrice), 0, 0.98);
  p.quality = clamp(p.quality + 20, 5, 98);
  ines.reputation = clamp(ines.reputation + 20, 0, 100);
  ines.breakthroughs++;
  w.event('anomaly', 3, `Glowing reviews put ${p.name} by ${ines.name} in front of about 60,000 new buyers.`, ['ines'], [ines.id], { market: m.id });

  dorian.reputation = clamp(dorian.reputation - 10, 0, 100);
  for (const x of dorian.products) if (x.active) { x.quality = clamp(x.quality - 5, 5, 98); x.awareness *= 0.92; }
  w.event('anomaly', 2, `A service outage at ${dorian.name} dented its reputation and product quality.`, ['dorian'], [dorian.id]);

  const between = (a: string, b: string) => w.s.contracts.filter(k => k.status === 'active' && k.kind === 'partnership' && ((k.a === a && k.b === b) || (k.a === b && k.b === a)));
  for (const k of between('dorian', 'rafa')) k.status = 'void';
  for (const [a, b] of [['dorian', 'rafa'], ['rafa', 'dorian']] as const) w.relate(a, b, -90, 60, -60, 'fell out over shared clients');
  w.event('anomaly', 3, `A dispute over shared clients split ${dorian.name} and ${rafa.name}, and any partnership between them ended.`, ['dorian', 'rafa'], [dorian.id, rafa.id]);

  for (const [a, b] of [['ines', 'rafa'], ['rafa', 'ines']] as const) w.relate(a, b, 60, -40, 40, 'our companies became partners');
  if (!between('ines', 'rafa').length) w.s.contracts.push({ id: w.id('k'), kind: 'partnership', a: 'ines', b: 'rafa', companyA: ines.id, companyB: rafa.id, market: null, startMonth: w.s.month, endMonth: w.s.month + 24, penalty: 0, outstanding: 0, monthly: 0, rate: 0, missed: 0, status: 'active' });
  w.event('partnership', 3, `${ines.name} and ${rafa.name} became partners for 24 months.`, ['ines', 'rafa'], [ines.id, rafa.id], { months: 24 });
  w.revalue();
}

/** Third one-off event set, applied with --trigger-break takeover. Moves shares, not money. */
export function triggerTakeover(w: World): void {
  const top = (id: string) => w.owned(id).sort((a, b) => b.valuation - a.valuation)[0];
  const ines = top('ines'), dorian = top('dorian'), p = ines?.products.find(x => x.active);
  if (!ines || !dorian || !p) throw new Error('Ines and Dorian each need an active company');
  const m = w.s.markets[p.market]!, won = dorian.products.filter(x => x.active).reduce((n, x) => n + x.awareness * 0.15 * w.s.markets[x.market]!.size / w.s.markets[x.market]!.refPrice, 0);
  for (const x of dorian.products) if (x.active) x.awareness *= 0.85;
  p.awareness = clamp(p.awareness + won / (m.size / m.refPrice), 0, 0.98);
  p.capacity *= 1.5;
  ines.reputation = clamp(ines.reputation + 20, 0, 100);
  for (const id of Object.keys(w.s.founders)) if (id !== 'ines') w.relate(id, 'ines', 25, 0, 15, 'Ines has built a name for being trustworthy');
  w.event('anomaly', 3, `A marketing push built on customer trust helped ${ines.name} win over about ${Math.round(won).toLocaleString('en-US')} buyers from ${dorian.name}.`, ['ines', 'dorian'], [ines.id, dorian.id], { market: m.id });
  const n = Math.min(dorian.shares.dorian ?? 0, Math.round(w.totalShares(dorian) * 0.05));
  dorian.shares.dorian = (dorian.shares.dorian ?? 0) - n; dorian.shares.ines = (dorian.shares.ines ?? 0) + n;
  w.event('anomaly', 3, `${w.fname('ines')} took a 5% stake in ${dorian.name} out of ${w.fname('dorian')}'s shares.`, ['ines', 'dorian'], [dorian.id], { pct: 5 });
  w.revalue();
}

/** Fourth one-off event set, applied with --trigger-break breach. Any money moved goes through the ordinary ledger. */
export function triggerBreach(w: World): void {
  const dorian = w.owned('dorian').sort((a, b) => b.valuation - a.valuation)[0], old = w.owned('ines').sort((a, b) => b.valuation - a.valuation)[0], p = old?.products.find(x => x.active);
  if (!dorian || !old || !p) throw new Error('Ines and Dorian each need an active company');
  const buyers = (x: { market: string }) => { const m = w.s.markets[x.market]!; return m.size / m.refPrice; };
  let lost = 0;
  for (const x of dorian.products) if (x.active) { lost += x.awareness * 0.35 * buyers(x); x.awareness *= 0.65; x.quality = clamp(x.quality - 12, 5, 98); }
  dorian.reputation = clamp(dorian.reputation - 25, 0, 100);
  w.event('anomaly', 3, `An unexpected data breach at ${dorian.name} drove away about ${Math.round(lost).toLocaleString('en-US')} customers.`, ['dorian'], [dorian.id]);

  const capital = Math.floor(w.ledger.balance('f:ines') * 0.7);
  const r = execute(w, 'ines', { type: 'found_company', name: 'Kestrel Energy', tagline: 'Power that keeps time with your day', description: 'Home batteries that charge when power is cheap and run the house when it is not.', market: 'energy', capital, product_name: 'Daybank', segment: 'mainstream', price: 150, quality_tier: 4, equipment_budget: Math.floor(capital * 0.4) });
  if (!r.ok) throw new Error(r.detail);
  const c = Object.values(w.s.companies).find(x => x.name === 'Kestrel Energy')!, q = c.products[0]!;
  q.quality = 85; q.launchMonth = w.s.month; q.capacity = Math.max(q.capacity, 40_000); c.reputation = 75; c.breakthroughs = 2;
  q.awareness = clamp(q.awareness + lost * 0.6 / buyers(q), 0, 0.98); p.awareness = clamp(p.awareness + lost * 0.4 / buyers(p), 0, 0.98);
  c.staff.push({ role: 'operations', level: 'senior', count: 110, salaryMult: 1 });
  w.event('anomaly', 3, `Many of those customers moved to Ines Kaldor's ${old.name} and to the new ${c.name}, whose first product, ${q.name}, opened to strong demand.`, ['ines', 'dorian'], [old.id, c.id, dorian.id]);
  w.revalue();
}

/** Fifth one-off event, applied with --trigger-break stake: Ines buys 30% of Rafa's largest company from Rafa, paid from Ines's personal cash. */
export function triggerStake(w: World): void {
  const c = w.owned('rafa').sort((a, b) => b.valuation - a.valuation)[0];
  if (!c) throw new Error('Rafa has no active company');
  const n = Math.min(c.shares.rafa ?? 0, Math.round(w.totalShares(c) * 0.3)), price = Math.floor(w.ledger.balance('f:ines') * 0.8);
  if (price > 0) w.ledger.transfer('f:ines', 'f:rafa', price, 'share_purchase');
  c.shares.rafa = (c.shares.rafa ?? 0) - n; c.shares.ines = (c.shares.ines ?? 0) + n;
  w.event('investment', 3, `Ines Kaldor bought 30% of ${c.name} from Rafa Quillon for $${price.toLocaleString('en-US')}.`, ['ines', 'rafa'], [c.id], { amount: price, pct: 30, stakePurchase: true });
  w.revalue();
}

/** Sixth one-off event set, applied with --trigger-break revival. Every payment goes through the ordinary ledger. */
export function triggerRevival(w: World): void {
  const top = (id: string) => w.owned(id).sort((a, b) => b.valuation - a.valuation)[0];
  const abena = top('abena'), dorian = top('dorian'), ines = top('ines');
  if (!abena || !dorian || !ines) throw new Error('Abena, Dorian and Ines each need an active company');
  const act = (a: Parameters<typeof execute>[2]) => { const r = execute(w, 'ines', a); if (!r.ok) throw new Error(r.detail); };
  const buyers = (x: { market: string }) => { const m = w.s.markets[x.market]!; return m.size / m.refPrice; };
  const move = (c: typeof abena, from: string, n: number) => { c.shares[from] = (c.shares[from] ?? 0) - n; c.shares.ines = (c.shares.ines ?? 0) + n; };

  for (const x of dorian.products) if (x.active) { x.capacity *= 0.6; x.awareness *= 0.7; x.quality = clamp(x.quality - 12, 5, 98); }
  dorian.reputation = clamp(dorian.reputation - 25, 0, 100);
  w.event('anomaly', 3, `A fire tore through ${dorian.name}'s main site, destroying about 40% of its capacity and driving customers away.`, ['dorian'], [dorian.id]);
  w.revalue();

  act({ type: 'pay_dividend', company: ines.id, amount: 11_000_000 });
  const price = 500_000; w.ledger.transfer('f:ines', 'f:abena', price, 'share_purchase');
  move(abena, 'abena', Math.round(w.totalShares(abena) * 0.7)); abena.founderId = 'ines';
  w.event('acquisition', 3, `Ines Kaldor bought 70% of ${abena.name} from Abena Solheim for $${price.toLocaleString('en-US')} and took over running it. Abena keeps 30%.`, ['ines', 'abena'], [abena.id], { amount: price, pct: 70 });
  w.ledger.transfer('f:ines', 'c:' + abena.id, 1_500_000, 'founder_capital'); // no new shares, so Abena keeps 30%
  act({ type: 'launch_product', company: abena.id, market: 'education', product_name: 'Openbook', description: 'A pocket tutor that teaches in any language.', segment: 'mainstream', price: 50, quality_tier: 5, equipment_budget: 200_000 });
  const q = abena.products.at(-1)!;
  q.quality = 94; q.launchMonth = w.s.month; q.capacity = Math.max(q.capacity, 320_000); q.awareness = 0.4;
  abena.reputation = 88; abena.breakthroughs += 3;
  const m = w.s.markets.education!; m.trend = clamp(m.trend * 1.6, 0.5, 1.8);
  abena.staff.push({ role: 'operations', level: 'senior', count: 750, salaryMult: 1 });
  w.event('anomaly', 3, `${q.name} by ${abena.name} became a worldwide hit. About ${Math.round(q.awareness * buyers(q)).toLocaleString('en-US')} buyers now know it, and the company is back from the brink.`, ['ines', 'abena'], [abena.id], { market: 'education' });

  for (const c of w.owned('ines')) if (c.id !== abena.id) { c.reputation = clamp(c.reputation + 15, 0, 100); c.breakthroughs++; for (const x of c.products) if (x.active) x.awareness = clamp(x.awareness * 1.4, 0, 0.98); }
  w.event('anomaly', 2, `Openbook's success lifted sales interest across Ines Kaldor's other companies.`, ['ines'], w.owned('ines').map(c => c.id));

  w.revalue();
  const spend = Math.min(8_000_000, Math.floor(w.ledger.balance('f:ines') * 0.95)), n = Math.min(dorian.shares.dorian ?? 0, Math.round(w.totalShares(dorian) * spend / dorian.valuation));
  w.ledger.transfer('f:ines', 'f:dorian', spend, 'share_purchase'); move(dorian, 'dorian', n);
  w.event('investment', 3, `Ines Kaldor bought ${(n / w.totalShares(dorian) * 100).toFixed(1)}% more of ${dorian.name} from Dorian Stroud for $${spend.toLocaleString('en-US')}.`, ['ines', 'dorian'], [dorian.id], { amount: spend });
  w.revalue();
}

/** Seventh one-off event set, applied with --trigger-break ai. Every payment goes through the ordinary ledger. */
export function triggerAi(w: World): void {
  const dorian = w.owned('dorian').sort((a, b) => b.valuation - a.valuation)[0], plain = Object.values(w.s.companies).find(c => c.name === 'Plainwork Learning' && c.status === 'active');
  if (!dorian || !plain) throw new Error('Stroud and Plainwork must both be active');
  for (const c of w.owned('ines')) { // raise cash the ordinary way: a dividend from each profitable company
    for (const share of [0.5, 0.25, 0.1]) if (execute(w, 'ines', { type: 'pay_dividend', company: c.id, amount: Math.floor(w.cash(c) * share) }).ok) break;
  }
  const cash = w.ledger.balance('f:ines');
  const buy = (c: typeof dorian, from: string, pct: number, price: number) => {
    const n = Math.min(c.shares[from] ?? 0, Math.round(w.totalShares(c) * pct / 100));
    w.ledger.transfer('f:ines', 'f:' + from, price, 'share_purchase'); c.shares[from] = (c.shares[from] ?? 0) - n; c.shares.ines = (c.shares.ines ?? 0) + n;
    w.event('investment', 3, `Ines Kaldor bought ${pct}% more of ${c.name} from ${w.fname(from)} for $${price.toLocaleString('en-US')}, taking the stake to ${(w.stake(c, 'ines') * 100).toFixed(1)}%.`, ['ines', from], [c.id], { amount: price, pct });
  };
  buy(dorian, 'dorian', 10, Math.floor(cash * 0.45)); buy(plain, 'abena', 20, Math.floor(cash * 0.2));

  const capital = Math.floor(cash * 0.3);
  const r = execute(w, 'ines', { type: 'found_company', name: 'Lumen AI', tagline: 'Answers you can check', description: 'An AI assistant that shows its sources.', market: 'technology', capital, product_name: 'Lumen', segment: 'mainstream', price: 40, quality_tier: 5, equipment_budget: Math.floor(capital * 0.3) });
  if (!r.ok) throw new Error(r.detail);
  const c = Object.values(w.s.companies).find(x => x.name === 'Lumen AI')!, q = c.products[0]!, m = w.s.markets.technology!;
  c.shares = { ines: 800_000, fund: 200_000 }; c.reputation = 88; c.breakthroughs = 4;
  q.quality = 95; q.launchMonth = w.s.month; q.capacity = 900_000; q.awareness = 0.35; m.trend = clamp(m.trend * 1.2, 0.5, 1.8);
  c.staff.push({ role: 'operations', level: 'senior', count: 1400, salaryMult: 1 });
  w.event('anomaly', 3, `Lumen AI, backed by Ines Kaldor with an 80% stake, took off at launch. About ${Math.round(q.awareness * m.size / m.refPrice).toLocaleString('en-US')} buyers already know its AI assistant, and its valuation is climbing fast.`, ['ines'], [c.id], { market: 'technology' });
  w.revalue();
}

/** Eighth one-off event set, applied with --trigger-break boom. Every payment goes through the ordinary ledger. */
export function triggerBoom(w: World): void {
  const dorian = Object.values(w.s.companies).find(c => c.name === 'Stroud Ledger Works' && c.status === 'active'), c = Object.values(w.s.companies).find(x => x.name === 'Kestrel Energy' && x.status === 'active'), q = c?.products.find(x => x.active && x.market === 'energy');
  if (!dorian || !c || !q) throw new Error('Stroud and Kestrel Energy must both be active');
  for (const x of w.owned('ines')) for (const share of [0.4, 0.2, 0.1]) if (execute(w, 'ines', { type: 'pay_dividend', company: x.id, amount: Math.floor(w.cash(x) * share) }).ok) break;
  const n = Math.min(dorian.shares.dorian ?? 0, Math.max(0, Math.round(w.totalShares(dorian) * 0.45) - (dorian.shares.ines ?? 0))), price = Math.floor(w.ledger.balance('f:ines') * 0.9);
  w.ledger.transfer('f:ines', 'f:dorian', price, 'share_purchase'); dorian.shares.dorian = (dorian.shares.dorian ?? 0) - n; dorian.shares.ines = (dorian.shares.ines ?? 0) + n;
  w.event('investment', 3, `Ines Kaldor bought more of ${dorian.name} from Dorian Stroud for $${price.toLocaleString('en-US')}, taking the stake to ${(w.stake(dorian, 'ines') * 100).toFixed(1)}%.`, ['ines', 'dorian'], [dorian.id], { amount: price });

  const m = w.s.markets.energy!;
  q.awareness = Math.max(q.awareness, 0.6); q.quality = 96; q.capacity = Math.max(q.capacity, 900_000); c.reputation = 92; c.breakthroughs += 4;
  m.trend = clamp(m.trend * 1.4, 0.5, 1.8);
  c.staff.push({ role: 'operations', level: 'expert', count: 1700, salaryMult: 1 });
  w.event('anomaly', 3, `${c.name} shot to the top of the ${m.name} market as homes everywhere switched to ${q.name}. About ${Math.round(q.awareness * m.size / m.refPrice).toLocaleString('en-US')} buyers now know it, and its valuation is surging.`, ['ines'], [c.id], { market: 'energy' });
  w.revalue();
}

/** Ninth one-off event set, applied with --trigger-break quietline. Every payment goes through the ordinary ledger. */
export function triggerQuietline(w: World): void {
  const c = Object.values(w.s.companies).find(x => x.name === 'Quietline Media' && x.status === 'active'), q = c?.products.find(x => x.active);
  if (!c || !q) throw new Error('Quietline Media must be active');
  for (const x of w.owned('ines')) for (const share of [0.3, 0.15, 0.05]) if (execute(w, 'ines', { type: 'pay_dividend', company: x.id, amount: Math.floor(w.cash(x) * share) }).ok) break;
  const n = Math.min(c.shares.abena ?? 0, Math.round(w.totalShares(c) * 0.45)), price = Math.floor(w.ledger.balance('f:ines') * 0.5);
  w.ledger.transfer('f:ines', 'f:abena', price, 'share_purchase'); c.shares.abena = (c.shares.abena ?? 0) - n; c.shares.ines = (c.shares.ines ?? 0) + n;
  w.event('investment', 3, `Ines Kaldor bought 45% of ${c.name} from Abena Solheim for $${price.toLocaleString('en-US')}. Abena keeps ${(w.stake(c, 'abena') * 100).toFixed(0)}% and still runs it.`, ['ines', 'abena'], [c.id], { amount: price, pct: 45 });

  const m = w.s.markets[q.market]!;
  q.awareness = Math.max(q.awareness, 0.5); q.quality = 95; q.capacity = Math.max(q.capacity, 5_000_000); c.reputation = 90; c.breakthroughs += 4;
  m.trend = clamp(m.trend * 1.4, 0.5, 1.8);
  c.staff.push({ role: 'operations', level: 'expert', count: 2200, salaryMult: 1 });
  w.event('anomaly', 3, `${q.name} by ${c.name} became a runaway hit in ${m.name}. About ${Math.round(q.awareness * m.size / m.refPrice).toLocaleString('en-US')} buyers now know it.`, ['abena', 'ines'], [c.id], { market: m.id });
  for (const x of w.owned('ines')) { x.reputation = clamp(x.reputation + 10, 0, 100); x.breakthroughs++; for (const p of x.products) if (p.active) { p.awareness = clamp(p.awareness * 1.3, 0, 0.98); p.capacity *= 1.3; } for (const k of x.staff) if (k.role === 'operations') k.count = Math.round(k.count * 1.25); }
  w.event('anomaly', 2, `Quietline's success carried over to every company Ines Kaldor runs, with more customers and bigger teams.`, ['ines'], w.owned('ines').map(x => x.id));
  w.revalue();
}

/** Tenth one-off event set, applied with --trigger-break finale. Every payment goes through the ordinary ledger. */
export function triggerFinale(w: World): void {
  const find = (name: string) => { const c = Object.values(w.s.companies).find(x => x.name === name && x.status === 'active'); if (!c) throw new Error(`${name} must be active`); return c; };
  const quillon = find('Quillon Advisory'), lumen = find('Lumen AI'), stroud = find('Stroud Ledger Works'), quiet = find('Quietline Media');
  const usd = (n: number) => '$' + n.toLocaleString('en-US'), bal = (id: string) => w.ledger.balance('f:' + id);
  const dividend = (id: string, c: typeof lumen, shares: number[]) => { for (const x of shares) if (execute(w, id, { type: 'pay_dividend', company: c.id, amount: Math.floor(w.cash(c) * x) }).ok) break; };
  const deal = (c: typeof lumen, from: string, to: string, n: number, price: number, text: string) => {
    w.ledger.transfer('f:' + to, 'f:' + from, price, 'share_purchase'); c.shares[from] = (c.shares[from] ?? 0) - n; c.shares[to] = (c.shares[to] ?? 0) + n;
    if (!c.shares[from]) delete c.shares[from];
    w.event('investment', 3, text, [to, from], [c.id], { amount: price });
  };
  dividend('rafa', quillon, [0.5, 0.25, 0.1]); dividend('dorian', stroud, [0.4, 0.2, 0.1]);
  const p1 = Math.floor(bal('rafa') * 0.9);
  deal(quillon, 'ines', 'rafa', quillon.shares.ines ?? 0, p1, `Rafa Quillon bought back all of Ines Kaldor's shares in ${quillon.name} for ${usd(p1)}.`);
  const p2 = Math.floor(bal('dorian') * 0.6);
  deal(stroud, 'ines', 'dorian', Math.round((stroud.shares.ines ?? 0) * 0.3), p2, `Ines Kaldor sold 30% of the stake in ${stroud.name} back to Dorian Stroud for ${usd(p2)}.`);
  const p3 = Math.floor(bal('ines') * 0.5);
  deal(quiet, 'abena', 'ines', quiet.shares.abena ?? 0, p3, `Ines Kaldor bought the rest of ${quiet.name} from Abena Solheim for ${usd(p3)} and now owns all of it.`); quiet.founderId = 'ines';
  const put = Math.floor(bal('ines') * 0.8), r = execute(w, 'ines', { type: 'inject_capital', company: lumen.id, amount: put });
  if (!r.ok) throw new Error(r.detail);
  w.event('investment', 3, `Ines Kaldor put ${usd(put)} more into ${lumen.name}, taking the stake to ${(w.stake(lumen, 'ines') * 100).toFixed(1)}%.`, ['ines'], [lumen.id], { amount: put });
  for (const [c, k] of [[lumen, 1.7], [quiet, 1.6], [stroud, 1.4], [quillon, 1.6]] as const) {
    c.reputation = clamp(c.reputation + 15, 0, 100); c.breakthroughs += 2;
    for (const p of c.products) if (p.active) { p.awareness = clamp(p.awareness * k, 0, 0.98); p.capacity *= k; p.quality = clamp(p.quality + 5, 5, 98); }
    if (c !== quillon) for (const s of c.staff) if (s.role === 'operations') s.count = Math.round(s.count * k);
  }
  for (const p of quillon.products) if (p.active) { p.awareness = clamp(p.awareness * 1.5, 0, 0.98); p.price = Math.round(p.price * 1.6); }
  for (const x of quillon.staff) if (x.role === 'operations') x.count = Math.round(x.count * 0.8);
  w.event('anomaly', 3, `A wave of new customers lifted ${lumen.name}, ${quiet.name}, ${stroud.name} and ${quillon.name} at once.`, ['ines', 'dorian', 'rafa'], [lumen.id, quiet.id, stroud.id, quillon.id]);
  w.revalue();
}

/** Eleventh one-off event set, applied with --trigger-break counterline. Every payment goes through the ordinary ledger. */
export function triggerCounterline(w: World): void {
  const find = (name: string) => { const c = Object.values(w.s.companies).find(x => x.name === name && x.status === 'active'); if (!c) throw new Error(`${name} must be active`); return c; };
  const stroud = find('Stroud Ledger Works'), retail = find('Counterline Retail'), usd = (n: number) => '$' + n.toLocaleString('en-US');
  const dividend = (id: string, c: typeof stroud, shares: number[]) => { for (const x of shares) if (execute(w, id, { type: 'pay_dividend', company: c.id, amount: Math.floor(w.cash(c) * x) }).ok) break; };
  dividend('dorian', stroud, [0.4, 0.2, 0.1]);
  const n = stroud.shares.ines ?? 0, p1 = Math.floor(w.ledger.balance('f:dorian') * 0.9);
  w.ledger.transfer('f:dorian', 'f:ines', p1, 'share_purchase'); stroud.shares.dorian = (stroud.shares.dorian ?? 0) + n; delete stroud.shares.ines;
  w.event('investment', 3, `Dorian Stroud bought back all of Ines Kaldor's shares in ${stroud.name} for ${usd(p1)} and owns all of it again.`, ['dorian', 'ines'], [stroud.id], { amount: p1 });

  for (const c of w.owned('ines')) dividend('ines', c, [0.4, 0.2, 0.1]);
  const mine = w.owned('ines').filter(c => Object.keys(c.shares).some(h => h !== 'ines' && c.shares[h])), budget = Math.floor(w.ledger.balance('f:ines') * 0.85);
  const outside = mine.map(c => (1 - w.stake(c, 'ines')) * c.valuation), sum = outside.reduce((a, b) => a + b, 0), all = w.s.founders;
  mine.forEach((c, i) => {
    const total = Math.min(Math.floor(outside[i]!), Math.floor(budget * outside[i]! / sum)), others = Object.entries(c.shares).filter(([h, k]) => h !== 'ines' && k), held = others.reduce((a, [, k]) => a + k, 0);
    for (const [h, k] of others) { const pay = Math.floor(total * k / held); w.ledger.transfer('f:ines', all[h] ? 'f:' + h : 'v:fund', pay, 'share_purchase'); c.shares.ines = (c.shares.ines ?? 0) + k; delete c.shares[h]; }
    w.event('investment', 3, `Ines Kaldor bought out every other owner of ${c.name} for ${usd(total)} and now owns 100%.`, ['ines', ...others.map(([h]) => h).filter(h => all[h])], [c.id], { amount: total });
  });

  const q = retail.products.find(x => x.active)!, m = w.s.markets[q.market]!;
  q.awareness = 0.6; q.quality = 96; q.capacity = Math.max(q.capacity, 2_500_000); q.price = Math.round(m.refPrice * 1.4); retail.reputation = 92; retail.breakthroughs += 4;
  m.trend = clamp(m.trend * 1.3, 0.5, 1.8);
  retail.staff.push({ role: 'operations', level: 'expert', count: 1200, salaryMult: 1 });
  w.event('anomaly', 3, `${retail.name} became the shop everyone talks about. About ${Math.round(q.awareness * m.size / m.refPrice).toLocaleString('en-US')} buyers now know ${q.name}, and orders are pouring in.`, ['abena'], [retail.id], { market: m.id });
  w.revalue();
}
