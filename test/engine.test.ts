import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, newState, profitOf } from '../src/engine/world.ts';
import { ACTION_TYPES, RESPONSE_ACTIONS, execute } from '../src/engine/actions.ts';
import { round } from '../src/agents/founder.ts';
import { mockReply } from '../src/agents/mock.ts';
import { triggerBreak, triggerShakeup, triggerTakeover } from '../src/intervene.ts';
import { rand } from '../src/engine/rng.ts';
import type { Action, LedgerRow } from '../src/engine/types.ts';

const make = (seed = 't') => { const rows: LedgerRow[] = []; return { w: new World(newState(seed), { ledger: r => rows.push(r), event() {} }), rows }; };
const found = (extra: object = {}): Action => ({ type: 'found_company', name: 'Acme', market: 'food', capital: 8000, product_name: 'Soup', segment: 'mainstream', price: 17, quality_tier: 3, equipment_budget: 2000, ...extra });
const ok = (w: World, f: string, a: Action) => { const r = execute(w, f, a); assert.ok(r.ok, r.detail); return r; };
const bad = (w: World, f: string, a: Action, re: RegExp, allowed?: string[]) => { const before = JSON.stringify(w.s.accounts), r = execute(w, f, a, allowed); assert.equal(r.ok, false); assert.match(r.detail, re); assert.equal(JSON.stringify(w.s.accounts), before); };
const mine = (w: World, f = 'ines') => w.owned(f)[0]!;

test('every founder starts with exactly $10,000 and nothing else', () => {
  const { w } = make();
  for (const f of Object.values(w.s.founders)) { assert.equal(w.ledger.balance('f:' + f.id), 10_000); assert.equal(w.worth(f.id), 10_000); }
  assert.equal(w.active().length, 0); assert.equal(w.ledger.audit().total, 0);
});
test('ledger rejects invalid, unfunded and unknown transfers', () => {
  const { w } = make();
  for (const x of [0, -5, 1.5, NaN, Infinity]) assert.throws(() => w.ledger.transfer('f:ines', 'f:rafa', x, 'x'));
  assert.throws(() => w.ledger.transfer('f:ines', 'f:rafa', 10_001, 'x'), /Insufficient/);
  assert.throws(() => w.ledger.transfer('f:ines', 'f:ghost', 1, 'x'), /Unknown/);
  assert.throws(() => w.ledger.transfer('f:ines', 'f:ines', 1, 'x'));
});
test('invalid and unauthorized actions change no balances', () => {
  const { w } = make(); ok(w, 'ines', found());
  bad(w, 'ines', { type: 'print_money', amount: 1e9 }, /not permitted/);
  bad(w, 'ines', { type: '__proto__' }, /not permitted/);
  bad(w, 'rafa', { type: 'set_price', company: 'Acme', price: 5 }, /do not control/);
  bad(w, 'rafa', { type: 'pay_dividend', company: 'Acme', amount: 100 }, /do not control/);
  bad(w, 'rafa', found({ name: 'acme' }), /taken/);
  bad(w, 'rafa', found({ name: 'B', capital: 50_000 }), /You have/);
  bad(w, 'rafa', found({ name: 'B', price: 1e6 }), /price/);
  bad(w, 'ines', { type: 'pay_dividend', company: 'Acme', amount: 500 }, /retained earnings/);
  bad(w, 'ines', { type: 'borrow', company: 'Acme', amount: 1e6 }, /at most/);
  bad(w, 'ines', { type: 'hire', company: 'Acme', role: 'operations', level: 'junior', count: 500 }, /at most/);
  bad(w, 'ines', { type: 'invent_category', company: 'Acme', name: 'X', parent_market: 'food' }, /breakthrough/);
  bad(w, 'ines', found({ name: 'C' }), /not permitted/, RESPONSE_ACTIONS);
});
test('revenue equals purchases recorded in the ledger, and books match cash', () => {
  const { w, rows } = make(); ok(w, 'ines', found()); ok(w, 'ines', { type: 'campaign', company: 'Acme', spend: 1000 });
  const c = mine(w), start = w.cash(c), at = rows.length; w.advanceMonth();
  const h = c.history[0]!, flow = rows.slice(at), into = flow.filter(r => r.to === 'c:' + c.id), out = flow.filter(r => r.from === 'c:' + c.id);
  assert.ok(h.revenue > 0); assert.equal(into.filter(r => r.kind === 'sales').reduce((s, r) => s + r.amount, 0), h.revenue);
  assert.ok(into.filter(r => r.kind === 'sales').every(r => r.from === 'ext:consumers'));
  assert.equal(w.cash(c) - start, into.reduce((s, r) => s + r.amount, 0) - out.reduce((s, r) => s + r.amount, 0));
  assert.equal(h.profit, profitOf(h));
});
test('customers respond to price, quality and awareness', () => {
  const sold = (price: number, tier: number, ad: number) => { const { w } = make(); ok(w, 'ines', found({ price, quality_tier: tier })); if (ad) ok(w, 'ines', { type: 'campaign', company: 'Acme', spend: ad }); w.advanceMonth(); return mine(w).products[0]!.lastDemand; };
  assert.ok(sold(14, 3, 1000) > sold(22, 3, 1000)); assert.ok(sold(17, 4, 1000) > sold(17, 2, 1000)); assert.ok(sold(17, 3, 2000) > sold(17, 3, 500)); assert.equal(sold(17, 3, 0), 0);
});
test('ownership: investment dilutes, stakes sum to one, net worth never double-counts', () => {
  const { w } = make(); ok(w, 'ines', found());
  ok(w, 'rafa', { type: 'make_offer', to: 'ines', kind: 'invest', company: 'Acme', cash: 3000, pct: 25 });
  bad(w, 'dorian', { type: 'respond_offer', offer_id: w.s.offers[0]!.id, accept: true }, /No such offer/);
  ok(w, 'ines', { type: 'respond_offer', offer_id: w.s.offers[0]!.id, accept: true });
  const c = mine(w); assert.ok(Math.abs(w.stake(c, 'rafa') - 0.25) < 1e-6); assert.ok(Math.abs(w.stake(c, 'rafa') + w.stake(c, 'ines') - 1) < 1e-9);
  const parts = ['ines', 'rafa'].reduce((s, f) => s + w.worth(f) - w.ledger.balance('f:' + f), 0); assert.ok(Math.abs(parts - c.valuation) <= 2);
  bad(w, 'ines', { type: 'respond_offer', offer_id: w.s.offers[0]!.id, accept: true }, /No such offer|accepted/);
});
test('acquisition pays every shareholder and moves control', () => {
  const { w } = make(); ok(w, 'ines', found()); ok(w, 'rafa', { type: 'make_offer', to: 'ines', kind: 'acquire', company: 'Acme', cash: 9000 });
  ok(w, 'ines', { type: 'respond_offer', offer_id: w.s.offers[0]!.id, accept: true });
  assert.equal(mine(w, 'rafa').name, 'Acme'); assert.equal(w.ledger.balance('f:ines'), 11_000); assert.equal(w.ledger.balance('f:rafa'), 1000);
});
test('unpaid bills lead to arrears, then forced bankruptcy, and cash never goes negative', () => {
  const { w } = make(); ok(w, 'ines', found({ market: 'services', price: 300, capital: 9000 })); const c = mine(w);
  ok(w, 'ines', { type: 'hire', company: 'Acme', role: 'engineering', level: 'expert', count: 1 });
  for (let i = 0; i < 7 && c.status === 'active'; i++) { w.advanceMonth(); assert.ok(w.cash(c) >= 0); }
  assert.equal(c.status, 'bankrupt'); assert.equal(w.stake(c, 'ines') * c.valuation, 0); assert.equal(w.cash(c), 0);
  assert.ok(w.s.events.some(e => e.type === 'bankruptcy')); assert.ok(w.ledger.balance('f:ines') > 0, 'freelancing makes a restart possible');
});
test('founder loans: repayments are enforced and default is recorded', () => {
  const { w } = make(); ok(w, 'dorian', { type: 'make_offer', to: 'rafa', kind: 'loan', cash: 5000, months: 6, annual_rate_pct: 20 });
  ok(w, 'rafa', { type: 'respond_offer', offer_id: w.s.offers[0]!.id, accept: true });
  assert.equal(w.worth('dorian') + w.worth('rafa'), 20_000);
  w.ledger.transfer('f:rafa', 'ext:suppliers', 14_900, 'test'); for (let i = 0; i < 4; i++) { w.advanceMonth(); w.ledger.transfer('f:rafa', 'ext:suppliers', Math.max(1, w.ledger.balance('f:rafa')), 'test'); }
  assert.equal(w.s.contracts[0]!.status, 'defaulted'); assert.ok(w.s.founders.dorian!.relations.rafa!.trust < 0);
});
test('founders can pay each other, but never more than they have', () => {
  const { w } = make(); ok(w, 'ines', { type: 'pay_founder', to: 'rafa', amount: 100 }); assert.equal(w.ledger.balance('f:rafa'), 10_100);
  bad(w, 'ines', { type: 'pay_founder', to: 'rafa', amount: 9_901 }, /Insufficient/); bad(w, 'ines', { type: 'pay_founder', to: 'rafa', amount: -5 }, /between/);
});
test('a triggered event moves no money and keeps the books balanced', () => {
  const { w } = make(); ok(w, 'ines', found()); const before = JSON.stringify(w.s.accounts);
  triggerBreak(w, 'ines'); assert.equal(JSON.stringify(w.s.accounts), before); w.advanceMonth();
});
test('the shake-up moves no money, splits one pair and partners another', () => {
  const { w } = make(); for (const f of ['ines', 'dorian', 'rafa']) ok(w, f, { ...found(), name: `${f} works` });
  const before = JSON.stringify(w.s.accounts); triggerShakeup(w); assert.equal(JSON.stringify(w.s.accounts), before);
  assert.ok(w.s.founders.dorian!.relations.rafa!.trust < 0); assert.ok(w.s.contracts.some(k => k.a === 'ines' && k.b === 'rafa' && k.status === 'active'));
  triggerTakeover(w); assert.equal(JSON.stringify(w.s.accounts), before); assert.ok(Math.abs(w.stake(w.owned('dorian')[0]!, 'ines') - 0.05) < 1e-6); w.advanceMonth();
});
test('non-competes bind through the engine', () => {
  const { w } = make(); ok(w, 'dorian', { type: 'make_offer', to: 'rafa', kind: 'noncompete', market: 'food', months: 12, cash: 500, penalty: 1000 });
  ok(w, 'rafa', { type: 'respond_offer', offer_id: w.s.offers[0]!.id, accept: true });
  bad(w, 'rafa', found({ name: 'B' }), /bars you/);
  ok(w, 'rafa', { type: 'break_contract', contract_id: w.s.contracts[0]!.id }); assert.equal(w.ledger.balance('f:dorian'), 10_500); ok(w, 'rafa', found({ name: 'B' }));
});
test('random garbage from an agent can never break the accounts', () => {
  const { w } = make('fuzz'), vals = [null, '', -1, 0, 1, 1e15, NaN, 'Acme', 'food', 'ines', 'rafa', true, {}, [], '__proto__', '$500', 50, 3000];
  const keys = ['company', 'with_company', 'market', 'parent_market', 'capital', 'amount', 'spend', 'cash', 'pct', 'equity_pct', 'price', 'count', 'to', 'kind', 'months', 'offer_id', 'accept', 'product', 'marketing', 'rnd', 'penalty', 'name', 'salary_mult'];
  const kinds = ['invest', 'acquire', 'merge', 'partnership', 'noncompete', 'loan']; ok(w, 'ines', found()); ok(w, 'rafa', found({ name: 'Bolt' }));
  for (let i = 0; i < 6000; i++) {
    const a: Action = { type: ACTION_TYPES[Math.floor(rand('f', 't' + i) * ACTION_TYPES.length)]!, role: 'operations', level: 'junior', segment: 'budget', text: 'hi', product_name: 'P' };
    for (const k of keys) if (rand('f', k + i) < 0.7) a[k] = vals[Math.floor(rand('f', 'v' + k + i) * vals.length)];
    if (a.type === 'make_offer') a.kind = kinds[i % 6]; if (a.type === 'respond_offer') a.offer_id = w.s.offers.at(-1)?.id;
    const before = JSON.stringify(w.s.accounts), r = execute(w, Object.keys(w.s.founders)[i % 5]!, a);
    if (!r.ok) assert.equal(JSON.stringify(w.s.accounts), before, `${a.type} failed but moved money: ${r.detail}`);
    const x = w.ledger.audit(); assert.equal(x.total, 0); assert.deepEqual(x.negative, []); if (i % 150 === 0) w.advanceMonth();
    for (const f of Object.values(w.s.founders)) assert.ok(Number.isFinite(f.netWorth));
  }
});
async function play(seed: string, styles: number[], months = 60) {
  const { w } = make(seed), ids = Object.keys(w.s.founders);
  for (let i = 0; i < months; i++) { await round(w, async (f, p) => JSON.parse(mockReply(w, f, p, styles[ids.indexOf(f.id)])), 'main', Object.values(w.s.founders), () => {}); w.advanceMonth(); }
  return w;
}
test('same seed and decisions reproduce; other seeds and strategies diverge', async () => {
  const st = [.9, .7, .3, .6, .45], a = await play('s1', st), b = await play('s1', st), c = await play('s2', st), d = await play('s1', [.2, .2, .9, .1, .8]), W = (w: World) => JSON.stringify(Object.values(w.s.founders).map(f => f.worth));
  assert.equal(W(a), W(b)); assert.notEqual(W(a), W(c)); assert.notEqual(W(a), W(d));
  assert.equal(new Set(a.s.events.map(e => e.id)).size, a.s.events.length);
});
test('no founder position is systematically favoured', async () => {
  const wins = [0, 0, 0, 0, 0];
  for (let i = 0; i < 40; i++) { const w = await play('fair' + i, [.5, .5, .5, .5, .5], 24), v = Object.values(w.s.founders).map(f => f.netWorth); wins[v.indexOf(Math.max(...v))]!++; }
  assert.ok(Math.max(...wins) <= 20, `wins by seat: ${wins}`);
});
