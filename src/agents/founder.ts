import { CONFIG as C } from '../engine/config.ts';
import { ACTION_TYPES, RESPONSE_ACTIONS, clean, execute } from '../engine/actions.ts';
import { shuffle } from '../engine/rng.ts';
import type { Action, Decision, Founder } from '../engine/types.ts';
import { World, clamp } from '../engine/world.ts';
import { BudgetError, DeadlineError, parseJson, type Provider } from './llm.ts';
import { observe, reflectionPrompt, systemPrompt } from './prompt.ts';

export type Ask = (f: Founder, phase: 'main' | 'response' | 'reflection') => Promise<Record<string, unknown>>;

export function asker(w: World, provider: Provider, log: (m: string) => void = () => {}): Ask {
  return async (f, phase) => {
    const prompt = phase === 'reflection' ? reflectionPrompt(w, f) : observe(w, f, phase);
    let last: unknown;
    for (let i = 0; i <= C.agent.retries; i++) {
      try { return parseJson(await provider.complete({ agent: f.id, system: systemPrompt(f), prompt, timeoutMs: C.agent.timeoutMs })); }
      catch (e) { last = e; log(`${f.id} ${phase} call failed (try ${i + 1}): ${(e as Error).message}`); if (e instanceof BudgetError || e instanceof DeadlineError) break; }
    }
    throw last;
  };
}

/** The provider is down for (nearly) everyone: the month is held rather than letting founders lose their turns. */
export class OutageError extends Error {}

interface Reply { f: Founder; json: Record<string, unknown> | null; error: string | null; ms: number }
async function gather(fs: Founder[], ask: Ask, phase: 'main' | 'response' | 'reflection'): Promise<Reply[]> {
  return Promise.all(fs.map(async f => {
    const t = Date.now();
    try { return { f, json: await ask(f, phase), error: null, ms: Date.now() - t }; }
    catch (e) { return { f, json: null, error: (e as Error).message, ms: Date.now() - t }; }
  }));
}

/** All founders decide from the same snapshot. Actions then resolve one per founder in turn, in a seeded order that changes monthly. */
export async function round(w: World, ask: Ask, phase: 'main' | 'response', fs: Founder[], log: (d: Decision) => void): Promise<Reply[]> {
  const replies = await gather(fs, ask, phase), max = phase === 'main' ? C.limits.mainActions : C.limits.responseActions;
  const failed = replies.filter(r => r.error && !/JSON/.test(r.error));
  if (phase === 'main' && failed.length >= 4) throw new OutageError(failed[0]!.error ?? 'model outage');
  const order = shuffle(replies, w.s.seed, `order:${phase}:${w.s.month}`);
  const queues = order.map(r => ({ r, list: (Array.isArray(r.json?.actions) ? r.json.actions as Action[] : []).filter(a => a && typeof a === 'object').slice(0, max), results: [] as Decision['results'] }));
  for (let i = 0; i < max; i++) for (const q of queues) if (q.list[i]) q.results.push(execute(w, q.r.f.id, q.list[i]!, phase === 'main' ? ACTION_TYPES : RESPONSE_ACTIONS));
  for (const { r, results } of queues) {
    const { f, json } = r;
    if (phase === 'main') f.feedback = [];
    f.feedback.push(...results.map(x => `${x.type}: ${x.ok ? 'OK. ' : 'REJECTED. '}${x.detail}`));
    if (json) {
      const m = f.memory;
      if (clean(json.strategy, 300)) m.strategy = clean(json.strategy, 300);
      if (clean(json.objective, 200)) m.objective = clean(json.objective, 200);
      const lesson = clean(json.lesson, 200);
      if (lesson && !m.lessons.includes(lesson)) { m.lessons.push(lesson); if (m.lessons.length > 10) m.lessons.shift(); }
      if (json.feelings && typeof json.feelings === 'object') for (const [k, v] of Object.entries(json.feelings)) if (typeof v === 'number' && Number.isFinite(v)) w.relate(f.id, k, clamp(v, -10, 10), 0, 0);
    }
    const d: Decision = { id: w.s.decisions.length + 1, month: w.s.month, founderId: f.id, phase, thought: clean(json?.note, 500), results, error: r.error, ms: r.ms };
    w.s.decisions.push(d); log(d);
  }
  return replies;
}

export async function reflect(w: World, ask: Ask, log: (d: Decision) => void): Promise<void> {
  for (const { f, json, error, ms } of await gather(Object.values(w.s.founders), ask, 'reflection')) {
    if (json) {
      f.memory.summary = clean(json.summary, 1000) || f.memory.summary;
      f.memory.strategy = clean(json.strategy, 300) || f.memory.strategy;
      f.outlook = clean(json.outlook, 300) || f.outlook;
      if (Array.isArray(json.lessons)) { const l = json.lessons.map(x => clean(x, 200)).filter(Boolean).slice(0, 5); if (l.length) f.memory.lessons = l; }
      const said = clean(json.interview, 500);
      if (said) {
        const id = w.id('g'); w.s.messages.push({ id, month: w.s.month, from: f.id, to: 'public', text: said, channel: 'interview' });
        w.event('interview', 1, `${f.name} told Startup Wars Daily: “${said}”`, [f.id], [], { message: id });
      }
    }
    const d: Decision = { id: w.s.decisions.length + 1, month: w.s.month, founderId: f.id, phase: 'reflection', thought: f.outlook, results: [], error, ms };
    w.s.decisions.push(d); log(d);
  }
}
