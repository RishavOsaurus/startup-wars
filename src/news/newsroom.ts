import { clean } from '../engine/actions.ts';
import type { Article, State } from '../engine/types.ts';
import { World, dateOf, usd } from '../engine/world.ts';
import { parseJson, type Provider } from '../agents/llm.ts';

const SYSTEM = `You are the only journalist at Startup Wars Daily, covering a simulated economy in which five AI founders each began with $10,000. You observe and never influence it.
Write lively, precise business journalism with strong headlines. Rules you must keep:
- Use only the facts supplied. Never invent events, figures, motives or quotes.
- Every dollar figure or percentage you write must appear in the supplied facts.
- Quote founders only by copying exact words from the supplied statements, inside double quotation marks. Do not put anything else in double quotation marks.
- Founders are AI agents: refer to each by name or as they/their, never he or she.
- Cite the supporting event IDs for each article.
- Label each article confirmed (facts), analysis, or prediction. If little happened, say so briefly.
Reply with one JSON object and nothing else.`;

export function numbersIn(t: string): number[] {
  const out: number[] = [];
  for (const m of t.matchAll(/\$\s?([\d,]+(?:\.\d+)?)\s?(billion|million|thousand|bn|[bmk])?\b/gi)) {
    const u = (m[2] ?? '').toLowerCase()[0];
    out.push(Number(m[1]!.replace(/,/g, '')) * (u === 'b' ? 1e9 : u === 'm' ? 1e6 : u === 'k' || u === 't' ? 1e3 : 1));
  }
  return out;
}
const pcts = (t: string): number[] => [...t.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|percent)/gi)].map(m => Number(m[1]));
const norm = (t: string): string => t.toLowerCase().replace(/[“”"'’‘]/g, '').replace(/[.,!?;:]+$/g, '').replace(/\s+/g, ' ').trim();
/** Rejects unsupported figures and quotations. Returns a reason, or null when the text passes. */
export function factCheck(text: string, facts: string, statements: string[]): string | null {
  const near = (x: number, l: number[]) => l.some(y => Math.abs(x - y) <= Math.max(0.06 * Math.abs(y), 0.51));
  const n = numbersIn(facts), p = pcts(facts);
  for (const x of numbersIn(text)) if (!near(x, n)) return `unsupported figure $${x}`;
  for (const x of pcts(text)) if (!near(x, p)) return `unsupported percentage ${x}%`;
  const said = statements.map(norm);
  for (const m of text.matchAll(/[“"]([^”"]+)[”"]/g)) { const q = norm(m[1]!); if (q && !said.some(z => z.includes(q))) return `unsupported quote "${m[1]!.slice(0, 40)}"`; }
  return null;
}
/** Only words actually spoken in public (or campaign slogans) may be quoted. */
export const statementsOf = (s: State): string[] => [...s.messages.filter(m => m.channel !== 'private').map(m => m.text), ...s.events.filter(e => e.type === 'campaign').map(e => String(e.data.slogan ?? ''))];

export class Newsroom {
  w: World; p: Provider; from: number; rejected = 0; log: (m: string) => void;
  constructor(w: World, p: Provider, log: (m: string) => void) { this.w = w; this.p = p; this.log = log; this.from = 0; }

  private add(a: Omit<Article, 'id'>): void { this.w.s.articles.push({ id: `ART-${String(this.w.s.articles.length + 1).padStart(4, '0')}`, ...a }); }

  brief(from: number, to: number): string {
    const s = this.w.s, ev = s.events.filter(e => e.month >= from && e.month < to && (e.importance >= 2 || e.type === 'announcement' || e.type === 'interview')).sort((a, b) => b.importance - a.importance).slice(0, 26).sort((a, b) => a.id.localeCompare(b.id));
    return `PERIOD: ${dateOf(from)} to ${dateOf(Math.max(from, to - 1))}. Economy: ${s.macro.regime}. Every founder started with $10,000; the goal is the highest net worth when the race ends; $1 billion is a milestone.
STANDINGS NOW\n${Object.values(s.founders).sort((a, b) => b.netWorth - a.netWorth).map((f, i) => `${i + 1}. ${f.name} (${f.archetype}): net worth ${usd(f.netWorth)}, was ${usd(f.worth[from] ?? 10000)} at the start of the period; runs ${this.w.owned(f.id).map(c => `${c.name} (last month revenue ${usd(c.history.at(-1)?.revenue ?? 0)}, profit ${usd(c.history.at(-1)?.profit ?? 0)}, valued at ${usd(c.valuation)})`).join(', ') || 'no company'}`).join('\n')}
EVENTS\n${ev.map(e => `${e.id} [${dateOf(e.month)}] ${e.text}`).join('\n') || 'none'}
STORYLINES\n${s.storylines.filter(x => x.lastMonth >= from).slice(-10).map(x => `${x.id} (${x.kind}, ${x.status}) "${x.title}": ${x.beats.slice(-3).map(b => `${b.eventId} ${b.text}`).join(' ')}`).join('\n') || 'none'}`;
  }

  /** One periodic edition. Never blocks or alters the economy; a failed or unsupported article is replaced by a plain factual one. */
  async edition(): Promise<void> {
    const s = this.w.s, from = this.from, to = s.month; this.from = to;
    const facts = this.brief(from, to), known = new Set(s.events.map(e => e.id)), statements = statementsOf(s), month = to - 1; let kept = 0;
    try {
      const j = parseJson(await this.p.complete({ agent: 'newsroom', system: SYSTEM, timeoutMs: 60_000, prompt: `${facts}\n\nWrite 2 or 3 articles of 70-130 words on what matters most, varying the kind. Also give each listed storyline that deserves it a compelling, accurate title and a one-sentence summary.\nJSON: {"articles":[{"kind":"breaking news|economic report|founder profile|market analysis|company report|rivalry update|acquisition|bankruptcy|investment summary","label":"confirmed|analysis|prediction","headline":"","body":"","event_ids":["EVT-00001"]}],"storylines":[{"id":"story-1","title":"max 9 words","summary":""}]}` }));
      for (const a of (Array.isArray(j.articles) ? j.articles : []).slice(0, 3) as Record<string, unknown>[]) {
        const headline = clean(a.headline, 140), body = clean(a.body, 1500), ids = (Array.isArray(a.event_ids) ? a.event_ids : []).map(String).filter(x => known.has(x));
        const why = !headline || !body ? 'empty' : !ids.length ? 'no valid event reference' : factCheck(headline + ' ' + body, facts, statements);
        if (why) { this.rejected++; this.log(`newsroom article rejected: ${why}`); continue; }
        this.add({ month, kind: clean(a.kind, 40) || 'report', label: ['confirmed', 'analysis', 'prediction'].includes(String(a.label)) ? String(a.label) : 'analysis', headline, body, eventIds: ids, author: 'ai' }); kept++;
      }
      for (const x of (Array.isArray(j.storylines) ? j.storylines : []) as Record<string, unknown>[]) {
        const t = s.storylines.find(z => z.id === x.id), title = clean(x.title, 90), sum = clean(x.summary, 300);
        if (t && title && !factCheck(title + ' ' + sum, facts, statements)) { t.title = title; if (sum) t.summary = sum; }
      }
    } catch (e) { this.log(`newsroom edition failed: ${(e as Error).message}`); }
    if (!kept) this.plain(from, to);
  }
  plain(from: number, to: number): void {
    const s = this.w.s, top = Object.values(s.founders).sort((a, b) => b.netWorth - a.netWorth)[0]!, ev = s.events.filter(e => e.month >= from && e.month < to && e.importance >= 2 && !e.private).slice(-5);
    this.add({ month: to - 1, kind: 'economic report', label: 'confirmed', headline: `${top.name} leads at ${usd(top.netWorth)} as ${dateOf(to - 1)} closes`, body: ev.length ? ev.map(e => e.text).join(' ') : 'A quiet period: no significant business events were recorded.', eventIds: ev.map(e => e.id), author: 'program' });
  }
  /** Longer closing pieces, using the reserved slice of the budget. Returns null if unsupported or late. */
  async closing(agent: string, facts: string, ask: string, timeoutMs: number): Promise<string | null> {
    try {
      const j = parseJson(await this.p.complete({ agent, system: SYSTEM, timeoutMs, reserve: true, prompt: `${facts}\n\n${ask}\nJSON: {"text":"paragraphs separated by \\n\\n"}` }));
      const t = String(j.text ?? '').split(/\n+/).map(x => clean(x, 2000)).filter(Boolean).join('\n\n'), why = !t ? 'empty' : factCheck(t, facts, statementsOf(this.w.s));
      if (why) { this.rejected++; this.log(`closing piece rejected (${agent}): ${why}`); return null; }
      return t;
    } catch (e) { this.log(`closing piece failed (${agent}): ${(e as Error).message}`); return null; }
  }
}
