import { spawn, type ChildProcess } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { randomBytes } from 'node:crypto';
import { CONFIG as C, configHash } from './engine/config.ts';
import { World, dateOf, newState, usd } from './engine/world.ts';
import { Store } from './persist.ts';
import { Budget, ClaudeCli, DeadlineError, type Provider } from './agents/llm.ts';
import { mockReply } from './agents/mock.ts';
import { OutageError, asker, reflect, round, type Ask } from './agents/founder.ts';
import { StoryTracker } from './news/storylines.ts';
import { Newsroom } from './news/newsroom.ts';
import { Publisher, git } from './publish/publisher.ts';
import { launchReport, readmeStatus, spliceReadme, standing, update } from './publish/chronicles.ts';
import { exports as exportFiles, finalFacts, finalReport } from './publish/report.ts';
import { ranking, view, type Meta } from './publish/view.ts';
import { serve } from './server.ts';
import { triggerBreak, triggerShakeup, triggerTakeover, triggerBreach, triggerStake, triggerRevival, triggerAi, triggerBoom, triggerQuietline, triggerFinale, triggerCounterline } from './intervene.ts';

const { values: o } = parseArgs({ options: {
  mode: { type: 'string', default: 'mock' }, launch: { type: 'boolean', default: false }, seed: { type: 'string' }, resume: { type: 'string' }, rehearse: { type: 'boolean', default: false },
  minutes: { type: 'string', default: '120' }, 'report-minutes': { type: 'string' }, pace: { type: 'string' }, months: { type: 'string' }, 'publish-every': { type: 'string', default: '5' },
  'max-calls': { type: 'string', default: '1800' }, 'max-cost': { type: 'string', default: '5' }, hold: { type: 'boolean', default: false }, 'trigger-break': { type: 'string' }, overtime: { type: 'boolean', default: false }, 'extend-to': { type: 'string' },
} });
const mode = o.mode === 'live' ? 'live' : 'mock', real = mode === 'live' && !o.rehearse;
if (real && !o.launch) { console.error('Refusing to start: the real experiment needs an explicit --launch.'); process.exit(1); }
const total = Math.min(120, Number(o.minutes)) * 60_000, reporting = Number(o['report-minutes'] ?? Math.min(5, total / 60_000 * 0.15)) * 60_000;
const pace = Number(o.pace ?? 55) * 1000, every = Number(o['publish-every']) * 60_000, maxMonths = o.months ? Number(o.months) : Infinity, port = Number(process.env.SW_PORT || 4321);
if (![total, reporting, pace, every].every(Number.isFinite)) throw new Error('Bad numeric option');

const root = process.env.SW_RUNTIME_DIR || join(process.env.LOCALAPPDATA ?? homedir(), 'startup-wars');
const runId = o.resume ?? `${real ? 'season-01' : mode + '-rehearsal'}-${new Date().toISOString().replace(/[:.]/g, '-')}`, dir = join(root, runId);
mkdirSync(dir, { recursive: true });
const log = (m: string): void => { const l = `${new Date().toISOString()} ${m}`; console.log(l); appendFileSync(join(dir, 'run.log'), l + '\n'); };
const sleep = (ms: number): Promise<void> => new Promise(r => setTimeout(r, Math.max(0, ms)));

const store = new Store(join(dir, 'world.db')), saved = store.latest(), oldMeta = store.get<Meta>('meta');
if (o.resume && (!saved || !oldMeta)) throw new Error('Nothing to resume');
const seed = saved?.seed ?? o.seed ?? randomBytes(8).toString('hex');
const w = new World(saved ?? newState(seed), { ledger: store.ledger, event: store.event });
const hash = configHash({ minutes: total / 60_000, reporting, pace, maxCalls: Number(o['max-calls']), maxCost: Number(o['max-cost']) });
const budget = new Budget(Number(o['max-calls']), Number(o['max-cost']));
if (oldMeta) { budget.total = oldMeta.usage; budget.byAgent = oldMeta.byAgent; }
const version = (await git(['rev-parse', 'HEAD'], join(import.meta.dirname, '..')).catch(() => 'unknown')).trim();
if (real && (await git(['status', '--porcelain'], join(import.meta.dirname, '..'))).trim()) { console.error('Refusing to start: commit all changes first so the code version is exact.'); process.exit(1); }

const meta: Meta = oldMeta ?? {
  mode, rehearsal: !real, status: 'waiting', season: 1, model: mode === 'mock' ? 'none (rule-based mock)' : C.agent.model, provider: mode === 'mock' ? 'mock' : 'Claude Code CLI login', seed, configHash: hash, codeVersion: version,
  startedAt: null, economyEndsAt: null, hardStopAt: null, endedAt: null, termination: null, usage: budget.total, byAgent: budget.byAgent, maxCalls: budget.maxCalls, maxCost: budget.maxCost,
  publish: { ok: 0, failed: 0, last: null, errors: [] }, updates: [], failures: [],
};
if (oldMeta) { if (oldMeta.configHash !== hash) throw new Error('Configuration changed since launch; refusing to resume.'); meta.failures.push(`Process restarted at ${new Date().toISOString()} and resumed from ${dateOf(w.s.month)}`); }
if (o.overtime) {
  const first = ranking(w.s)[0]!;
  if (!oldMeta || meta.status !== 'finished' || first.netWorth < C.victoryNetWorth) throw new Error('Overtime needs a finished run with a billionaire');
  meta.overtime = { winner: first.name, netWorth: first.netWorth, date: dateOf(w.s.month - 1) }; meta.endedAt = null; meta.termination = null;
}
if (o['trigger-break']) {
  const seen: Record<string, number> = { shakeup: 1, takeover: 4, breach: 6, stake: 8, revival: 8, ai: 11, boom: 12, quietline: 13, finale: 15, counterline: 16 };
  for (const name of o['trigger-break'].split(',')) {
  const done = w.s.events.filter(e => e.type === 'anomaly').length;
  if (!o.resume || done > (seen[name] ?? 0) || (name === 'stake' && w.s.events.some(e => e.data.stakePurchase))) throw new Error('Each event can be triggered once, when resuming');
  if (name === 'shakeup') triggerShakeup(w); else if (name === 'takeover') triggerTakeover(w); else if (name === 'breach') triggerBreach(w); else if (name === 'stake') triggerStake(w); else if (name === 'revival') triggerRevival(w); else if (name === 'ai') triggerAi(w); else if (name === 'boom') triggerBoom(w); else if (name === 'quietline') triggerQuietline(w); else if (name === 'finale') triggerFinale(w); else if (name === 'counterline') triggerCounterline(w); else triggerBreak(w, name);
  }
}
meta.usage = budget.total; meta.byAgent = budget.byAgent;

let stopReason: string | null = null;
const wake: (() => void)[] = [];
const stop = (r: string): void => { stopReason ??= r; for (const f of wake.splice(0)) f(); };
const nap = (ms: number): Promise<unknown> => stopReason ? Promise.resolve() : Promise.race([sleep(ms), new Promise<void>(r => wake.push(r))]);
process.on('SIGINT', () => stop('emergency stop from the terminal')); process.on('SIGTERM', () => stop('emergency stop from the terminal'));

const site = await serve(port, () => JSON.stringify(view(w, meta)), r => { log(r); stop(r); });
log(`Spectator site: http://localhost:${port}`);
const pub = new Publisher(join(real ? join(root, 'publish-clone') : dir, real ? '' : 'published'), real, log); pub.stats = meta.publish;

// ---- clock starts here; everything below counts against the limit ----
if (!meta.startedAt) { meta.startedAt = Date.now(); meta.hardStopAt = meta.startedAt + total; meta.economyEndsAt = meta.hardStopAt - reporting; }
meta.status = 'running';
if (o['extend-to']) { // minutes from the original start; only ever lengthens a running race
  const m = Number(o['extend-to']); if (!oldMeta || !(m > 120 && m <= 180)) throw new Error('--extend-to needs a resumed run and 121 to 180 minutes');
  if (m > 150) meta.maxCalls = 2250; // the extra half hour needs more calls; the cost limit is unchanged
  meta.endedAt = null; meta.termination = null; meta.raceMinutes = m; meta.hardStopAt = meta.startedAt + m * 60_000; meta.economyEndsAt = meta.hardStopAt - reporting;
}
budget.maxCalls = meta.maxCalls;
const beat = meta.raceMinutes ? Math.max(pace, 66_000) : pace; // a longer race runs slower to stay inside the same call budget
const econEnd = meta.economyEndsAt!, hard = meta.hardStopAt!;
const killer = setTimeout(() => { log('Hard deadline: forcing exit'); store.set('meta', meta); process.exit(2); }, Math.max(0, hard - Date.now() - 5_000)); killer.unref();
let awake: ChildProcess | null = null;
if (mode === 'live' && process.platform === 'win32') {
  // Keeps Windows from sleeping while this process lives. No settings are changed.
  awake = spawn('powershell', ['-NoProfile', '-Command', `$k=Add-Type -PassThru -Name P -Namespace W -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'; $null=$k::SetThreadExecutionState([uint32]2147483649); Wait-Process -Id ${process.pid}`], { windowsHide: true, stdio: 'ignore' });
  awake.on('error', e => log(`Could not hold the computer awake: ${e.message}`));
}
let phaseEnd = econEnd;
const provider: Provider = mode === 'live' ? new ClaudeCli(C.agent.model, C.agent.effort, dir, budget, () => phaseEnd) : { name: 'mock', model: 'mock', complete: () => Promise.reject(new Error('mock mode has no language model')) };
const styles: Record<string, number> = { ines: 0.9, dorian: 0.7, meilin: 0.3, rafa: 0.6, abena: 0.45 };
const ask: Ask = mode === 'live' ? asker(w, provider, log) : async (f, p) => JSON.parse(mockReply(w, f, p, styles[f.id])) as Record<string, unknown>;
const tracker = new StoryTracker(w), news = new Newsroom(w, provider, m => { log(m); }); news.from = saved?.month ?? 0;
const save = (): void => { store.commit(w.s); store.set('meta', meta); };
const readme = (): string => real ? pub.read('README.md') : readFileSync(join(import.meta.dirname, '..', 'README.md'), 'utf8');
const status = (): Record<string, string> => { try { return { 'README.md': spliceReadme(readme(), readmeStatus(w, meta)) }; } catch (e) { log(`README status skipped: ${(e as Error).message}`); return {}; } };

save();
log(`${mode}${real ? '' : ' rehearsal'} run ${runId}; seed ${seed}; config ${hash.slice(0, 12)}; economy until ${new Date(econEnd).toISOString()}, hard stop ${new Date(hard).toISOString()}`);
const ready = pub.prepare('https://github.com/rishavosaurus/startup-wars.git', 'RishavOsaurus', '113815102+RishavOsaurus@users.noreply.github.com')
  .then(() => oldMeta ? true : pub.publish({ 'chronicles/season-01/LAUNCH_REPORT.md': launchReport(w, meta), ...standing(w, meta), ...status() }, 'chronicles: publish season 1 launch report')).catch(e => { meta.publish.failed++; meta.publish.errors.push((e as Error).message); log(`Publishing setup failed: ${(e as Error).message}`); });

const mark = store.get<{ event: number; month: number; article: number }>('mark') ?? { event: 0, month: 0, article: 0 };
function commitMessage(n: number, from: number): string {
  const ev = w.s.events.slice(from), big = ['acquisition', 'merger', 'category_invented', 'contract_broken', 'loan_default', 'bankruptcy', 'market_dominance', 'net_worth_milestone'].map(t => ev.find(e => e.type === t)).find(Boolean);
  return `chronicles: publish experiment update ${String(n).padStart(3, '0')}${big ? `\n\n${big.text} (${big.id})` : ''}`;
}
function periodic(): void {
  if (w.s.month === mark.month) return;
  const n = meta.updates.length + 1, file = `update-${String(n).padStart(3, '0')}.md`, from = mark.event;
  const body = update(w, meta, { n, fromEvent: mark.event, fromMonth: mark.month, fromArticle: mark.article });
  meta.updates.push(file);
  const files = { [`chronicles/season-01/updates/${file}`]: body, ...standing(w, meta), ...status() };
  Object.assign(mark, { event: w.s.events.length, month: w.s.month, article: w.s.articles.length }); store.set('mark', mark);
  void ready.then(() => pub.publish(files, commitMessage(n, from)));
}

let nextPublish = Date.now() + every, outages = 0, edition: Promise<void> = Promise.resolve(), nextMonthAt = Date.now();
const F = Object.values(w.s.founders);
try {
  for (;;) {
    if (stopReason) break;
    if (Date.now() >= econEnd - (mode === 'live' ? 60_000 : 1000)) { stop('the configured time limit was reached'); break; }
    if (w.s.month >= maxMonths) { stop(`the rehearsal limit of ${maxMonths} months was reached`); break; }
    if (budget.exhausted()) { stop('the authorized model budget was exhausted'); break; }
    nextMonthAt = Math.max(nextMonthAt + beat, Date.now());
    const contacts = w.s.messages.length, offers = w.s.offers.length;
    try { await round(w, ask, 'main', F, store.decision); outages = 0; }
    catch (e) {
      if (!(e instanceof OutageError)) throw e;
      if (Date.now() >= econEnd - 5000) continue;
      outages++; meta.failures.push(`Model outage in ${dateOf(w.s.month)}: ${e.message}`); log(`Model outage ${outages}: ${e.message}`);
      if (outages >= 15) { stop('an unrecoverable technical failure: the model stayed unavailable'); break; }
      nextMonthAt = Date.now(); await nap(Math.min(60_000, 10_000 * outages)); continue;
    }
    site.push();
    if (!stopReason && w.s.month % C.forumEveryMonths === 2) await round(w, ask, 'forum', F, store.decision);
    const called = new Set([...w.s.messages.slice(contacts).map(m => m.to), ...w.s.offers.slice(offers).filter(x => x.status === 'open').map(x => x.to)]);
    if (called.size && !stopReason) await round(w, ask, 'response', F.filter(f => called.has(f.id)), store.decision);
    w.advanceMonth();
    w.s.outputHistory.push(w.active().reduce((a, c) => a + (c.history.at(-1)?.revenue ?? 0), 0));
    tracker.update();
    const win = ranking(w.s)[0]!;
    if (win.netWorth >= C.victoryNetWorth && !meta.overtime) stop(`${win.name} reached a verified net worth of ${usd(win.netWorth)}`);
    else if (F.every(f => f.brokeMonths >= 6)) stop('all founders became permanently insolvent');
    if (!stopReason && w.s.month % 12 === 0) await reflect(w, ask, store.decision);
    if (!stopReason && w.s.month % 4 === 0) { if (mode === 'live') edition = edition.then(() => news.edition()).then(() => site.push()); else { news.plain(news.from, w.s.month); news.from = w.s.month; } }
    save(); site.push();
    log(`${dateOf(w.s.month - 1)}: ${ranking(w.s).map(f => `${f.id} ${usd(f.netWorth)}`).join(', ')} | calls ${budget.total.calls} $${budget.total.cost.toFixed(2)}`);
    if (Date.now() >= nextPublish) { nextPublish += every; periodic(); }
    await nap(Math.min(nextMonthAt, econEnd) - Date.now());
  }
} catch (e) { if (!(e instanceof DeadlineError)) { log(`Fatal: ${(e as Error).stack}`); meta.failures.push((e as Error).message); stopReason = `an unrecoverable technical failure: ${(e as Error).message}`; } }

// ---- shutdown and reporting ----
meta.termination = (stopReason ?? 'unknown') + (meta.overtime ? `; ${meta.overtime.winner} had been first to $1 billion in ${meta.overtime.date}, and the race was played on to the time limit` : ''); meta.status = 'reporting'; phaseEnd = Math.min(hard - 75_000, Date.now() + reporting);
if (total < 300_000) phaseEnd = hard - 15_000;
log(`Economy stopped: ${meta.termination}. Reporting until ${new Date(phaseEnd).toISOString()}`); site.push();
await Promise.race([edition, sleep(Math.min(60_000, phaseEnd - Date.now()))]);
tracker.update(); tracker.finish(); periodic();
const journeys: Record<string, string | null> = {}; let summary: string | null = null, analysis: string | null = null;
if (mode === 'live') {
  const all = finalFacts(w, meta), t = 90_000, plain = 'Flowing prose only: no headline, no section labels, no list of event IDs at the end.';
  const own = (id: string) => `${all}\n\nEVERY NOTABLE EVENT FOR ${w.fname(id)}\n${w.s.events.filter(e => e.founders.includes(id) && e.importance >= 2 && !e.private).slice(-70).map(e => `${e.id} [${dateOf(e.month)}] ${e.text}`).join('\n')}\nPUBLIC STATEMENTS BY ${w.fname(id)}\n${w.s.messages.filter(m => m.from === id && m.channel !== 'private').slice(-15).map(m => `[${dateOf(m.month)}] ${JSON.stringify(m.text)}`).join('\n')}`;
  await Promise.all([
    ...F.map(async f => { journeys[f.id] = await news.closing('newsroom', own(f.id), `${plain} Write the complete story of ${f.name} from $10,000 to the final position, 180-260 words, citing event IDs in parentheses.`, t); }),
    news.closing('newsroom', all, plain + ' Write a 150-220 word executive summary of the whole experiment: what happened, who won, whether anybody became a billionaire. Cite event IDs in parentheses.', t).then(x => { summary = x; }),
    news.closing('newsroom', all, plain + ' Write a 200-280 word analysis of why the winner finished first and what separated the others, using only this evidence and citing event IDs in parentheses. Do not generalise to real economies or to AI ability.', t).then(x => { analysis = x; }),
  ]);
}
meta.endedAt = Date.now(); meta.status = 'finished'; save();
const snapshot = JSON.stringify(view(w, meta, true)), webDir = join(import.meta.dirname, '..', 'web');
await Promise.race([ready, sleep(20_000)]);
const okFinal = await Promise.race([pub.publish({
  'chronicles/season-01/final/FINAL_REPORT.md': finalReport(w, meta, { summary, analysis, journeys }), ...standing(w, meta, journeys), ...status(), ...exportFiles(w, meta, store.allLedger()),
  'docs/results/data.json': snapshot, 'docs/results/index.html': readFileSync(join(webDir, 'index.html')), 'docs/results/app.js': readFileSync(join(webDir, 'app.js')), 'docs/results/style.css': readFileSync(join(webDir, 'style.css')),
}, 'chronicles: publish final experiment results'), sleep(Math.max(1000, hard - Date.now() - 12_000)).then(() => false)]);
store.set('meta', meta); site.push();
log(`Finished: ${meta.termination}. Final publication ${okFinal ? 'succeeded' : 'DID NOT COMPLETE; files are in ' + pub.dir}. Winner ${ranking(w.s)[0]!.name} ${usd(ranking(w.s)[0]!.netWorth)}`);
writeFileSync(join(dir, meta.overtime ? 'final-overtime.json' : 'final.json'), snapshot);
if (o.hold) await sleep(3_600_000);
store.close(); site.close(); awake?.kill(); clearTimeout(killer);
setTimeout(() => process.exit(0), 500);
