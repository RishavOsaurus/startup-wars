import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Budget, BudgetError, ClaudeCli, DeadlineError, parseJson } from '../src/agents/llm.ts';
import { OutageError, round } from '../src/agents/founder.ts';
import { factCheck } from '../src/news/newsroom.ts';
import { Publisher } from '../src/publish/publisher.ts';
import { END, START, spliceReadme } from '../src/publish/chronicles.ts';
import { Store } from '../src/persist.ts';
import { World, newState } from '../src/engine/world.ts';
import { observe } from '../src/agents/prompt.ts';
import { execute } from '../src/engine/actions.ts';

const tmp = () => mkdtempSync(join(tmpdir(), 'sw-')), req = { agent: 'ines', system: 's', prompt: 'p', timeoutMs: 1000 };
test('budget: ordinary calls stop first, the reserve remains for reporting, then everything stops', async () => {
  const b = new Budget(100, 1), d = tmp(), cli = new ClaudeCli('m', 'low', d, b, () => Date.now() + 1e6);
  b.add('ines', { calls: 97 }); assert.ok(b.exhausted()); assert.ok(!b.exhausted(true)); await assert.rejects(cli.complete(req), BudgetError);
  b.add('ines', { cost: 2 }); await assert.rejects(cli.complete({ ...req, reserve: true }), BudgetError); assert.equal(b.total.calls, 97); rmSync(d, { recursive: true });
});
test('no model call starts after the deadline', async () => { const d = tmp(), b = new Budget(10, 1); await assert.rejects(new ClaudeCli('m', 'low', d, b, () => Date.now() - 1).complete(req), DeadlineError); assert.equal(b.total.calls, 0); rmSync(d, { recursive: true }); });
test('a total model outage holds the month; a single failure only costs that founder a turn', async () => {
  const w = new World(newState('o'), { ledger() {}, event() {} }), F = Object.values(w.s.founders);
  await assert.rejects(round(w, async () => { throw new Error('down'); }, 'main', F, () => {}), OutageError); assert.equal(w.s.decisions.length, 0);
  await round(w, async f => { if (f.id === 'ines') throw new Error('down'); return { thought: 'x', actions: 'nonsense' }; }, 'main', F, () => {}); assert.equal(w.s.decisions.filter(d => d.error).length, 1);
});
test('replies must be JSON objects', () => { assert.deepEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 }); assert.throws(() => parseJson('hello')); assert.throws(() => parseJson('[1]')); });
test('newsroom fact check blocks invented figures and quotes', () => {
  const f = 'Acme sold for $1.25M, up 40%.', q = ['We will win this market.'];
  assert.equal(factCheck('Acme fetched $1.25 million, up 40%. “We will win this market”', f, q), null);
  assert.match(factCheck('Acme fetched $9 million', f, q)!, /figure/); assert.match(factCheck('“We are doomed”', f, q)!, /quote/); assert.match(factCheck('up 75%', f, q)!, /percentage/);
});
test('founders cannot see private dealings of others', () => {
  const w = new World(newState('p'), { ledger() {}, event() {} });
  execute(w, 'ines', { type: 'message', to: 'rafa', text: 'the zebra moves at dawn' }); execute(w, 'ines', { type: 'make_offer', to: 'rafa', kind: 'loan', cash: 777, months: 6, note: 'hush' });
  w.s.month++; assert.match(observe(w, w.s.founders.rafa!, 'main'), /zebra/); assert.doesNotMatch(observe(w, w.s.founders.dorian!, 'main'), /zebra|777|hush/);
});
test('publisher: failures are recorded, files kept, forbidden paths refused, later pushes recover', async () => {
  const d = tmp(); let down = true; const calls: string[] = [];
  const p = new Publisher(d, true, () => {}, async a => { calls.push(a[0]!); if (a[0] === 'push' && down) throw new Error('network'); return a[0] === 'status' ? 'M x' : ''; });
  assert.equal(await p.publish({ 'chronicles/a.md': 'x' }, 'm'), false); assert.ok(existsSync(join(d, 'chronicles/a.md'))); assert.equal(p.stats.failed, 1);
  assert.equal(await p.publish({ '../evil': 'x' }, 'm'), false); assert.equal(await p.publish({ 'src/run.ts': 'x' }, 'm'), false);
  down = false; assert.equal(await p.publish({ 'chronicles/b.md': 'x' }, 'm'), true); assert.ok(!calls.includes('--force')); rmSync(d, { recursive: true });
});
test('README updates leave hand-written text alone', () => { assert.equal(spliceReadme(`top\n${START}\nold\n${END}\nbottom`, 'new'), `top\n${START}\nnew\n${END}\nbottom`); assert.throws(() => spliceReadme('none', 'x')); });
test('store rejects duplicate events and restores the last month', () => {
  const d = tmp(), s = new Store(join(d, 'a.db')), w = new World(newState('d'), { ledger: s.ledger, event: s.event }), e = w.event('x', 1, 'x', [], []); s.commit(w.s); s.event(e); assert.throws(() => s.commit(w.s));
  assert.equal(s.latest()!.events.length, 1); s.close(); rmSync(d, { recursive: true });
});
test('the real experiment refuses to start without --launch', () => { const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'src/run.ts', '--mode', 'live'], { encoding: 'utf8' }); assert.equal(r.status, 1); assert.match(r.stderr, /Refusing to start/); });
test('a full mock run stops on its deadline and writes a final report', () => {
  const d = tmp(), t = Date.now(), r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'src/run.ts', '--mode', 'mock', '--minutes', '0.5', '--report-minutes', '0.3', '--pace', '0', '--months', '100000', '--seed', 'ci'], { encoding: 'utf8', env: { ...process.env, SW_RUNTIME_DIR: d, SW_PORT: '4399' } });
  assert.equal(r.status, 0, r.stdout.slice(-2000) + r.stderr); assert.ok(Date.now() - t < 31_000); assert.match(r.stdout, /time limit was reached/); assert.match(r.stdout, /Final publication succeeded/); rmSync(d, { recursive: true, force: true });
});
