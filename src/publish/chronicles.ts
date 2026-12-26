import { CONFIG as C } from '../engine/config.ts';
import type { Founder, SimEvent, Storyline } from '../engine/types.ts';
import { World, dateOf, usd } from '../engine/world.ts';
import { ranking, type Meta } from './view.ts';

export type Files = Record<string, string>;
const S1 = 'chronicles/season-01';
export const slug = (t: string): string => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'untitled';
const esc = (t: string): string => t.replace(/([|[\]*_])/g, '\\$1').replace(/@/g, '@\u200b');
export const mins = (ms: number): string => { const m = Math.max(0, Math.floor(ms / 60000)), s = Math.max(0, Math.floor(ms / 1000) % 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`; };
const pct = (a: number, b: number): string => b ? `${a >= b ? '+' : ''}${((a / b - 1) * 100).toFixed(Math.abs(a / b - 1) > 10 ? 0 : 1)}%` : 'n/a';
const live = (w: World, fid: string) => w.owned(fid);
export const banner = (m: Meta): string => m.mode === 'mock' ? '> **TEST DATA.** Produced by rule-based stand-ins in mock mode. This is not the experiment.\n\n' : m.rehearsal ? '> **REHEARSAL.** Made while testing the software. This is not the experiment.\n\n' : '';
export const storyFile = (t: Storyline): string => `${t.id}-${slug(t.key.replace(/:/g, '-'))}.md`;

export function table(w: World, prev?: number[]): string {
  return `| # | Founder | Net worth | ${prev ? 'Change since last update | ' : ''}Companies |\n|---|---|---:|${prev ? '---:|' : ''}---|\n` +
    ranking(w.s).map((f, i) => `| ${i + 1} | [${f.name}](${'{base}'}founders/${f.id}.md) | ${usd(f.netWorth)} | ${prev ? pct(f.netWorth, prev[Object.keys(w.s.founders).indexOf(f.id)]!) + ' | ' : ''}${live(w, f.id).map(c => esc(c.name)).join(', ') || 'none'} |`).join('\n');
}
const based = (t: string, base: string): string => t.replaceAll('{base}', base);
const list = (ev: SimEvent[], empty = '_None recorded in this period._'): string => ev.length ? ev.map(e => `- **${dateOf(e.month)}**: ${esc(e.text)} \`${e.id}\``).join('\n') : empty;

export interface UpdateCtx { n: number; fromEvent: number; fromMonth: number; fromArticle: number }
export function update(w: World, meta: Meta, x: UpdateCtx, now = Date.now()): string {
  const s = w.s, ev = s.events.slice(x.fromEvent), of = (...t: string[]) => ev.filter(e => t.includes(e.type));
  const prev = Object.values(s.founders).map(f => f.worth[Math.min(x.fromMonth, f.worth.length - 1)]!);
  const rows = w.active().filter(c => c.history.length).sort((a, b) => b.valuation - a.valuation).slice(0, 10).map(c => { const h = c.history.at(-1)!, o = c.history.find(r => r.month >= x.fromMonth); return `| ${esc(c.name)} | ${w.fname(c.founderId)} | ${usd(h.revenue)} | ${o && o !== h ? pct(h.revenue, o.revenue) : 'new'} | ${usd(h.profit)} | ${usd(c.valuation)} |`; });
  const thoughts = Object.values(s.founders).map(f => { const d = s.decisions.filter(z => z.founderId === f.id && z.month >= x.fromMonth && z.phase === 'main' && z.results.some(r => r.ok)).at(-1); return d ? `- **${f.name}** (${dateOf(d.month)}): ${esc(d.thought)} Actions: ${d.results.filter(r => r.ok).map(r => r.type.replace(/_/g, ' ')).join(', ')}.` : ''; }).filter(Boolean);
  const arts = s.articles.slice(x.fromArticle).filter(a => a.author === 'ai').slice(-3), said = s.messages.filter(m => m.channel !== 'private' && m.month >= x.fromMonth).slice(-6);
  const stories = s.storylines.filter(t => t.beats.some(b => b.month >= x.fromMonth));
  return based(`# Update ${String(x.n).padStart(3, '0')}: ${dateOf(Math.max(0, s.month - 1))}

${banner(meta)}Published ${new Date(now).toISOString()}. Elapsed experiment time ${mins(now - (meta.startedAt ?? now))}. The economy is in **${s.macro.regime}**.

## Standings

${table(w, prev)}

${arts.map(a => `## ${esc(a.headline)}\n\n_Startup Wars Daily, ${dateOf(a.month)}. ${a.kind}, ${a.label}._\n\n${esc(a.body)}\n\nSources: ${a.eventIds.map(i => `\`${i}\``).join(', ')}`).join('\n\n')}

## New companies

${list(of('company_founded'))}

## Business results

${rows.length ? `| Company | Run by | Monthly revenue | Change | Monthly profit | Valuation |\n|---|---|---:|---:|---:|---:|\n${rows.join('\n')}` : '_No company has filed accounts yet._'}

## What the founders decided

These are the founders' own diary notes. Rivals cannot see them; spectators can.

${thoughts.join('\n') || '_No actions taken._'}

## Deals and negotiations

${list(of('investment', 'acquisition', 'merger', 'partnership', 'noncompete', 'founder_loan', 'founder_payment', 'offer_made', 'offer_rejected', 'control_change', 'share_sale').slice(-14))}

## Successes and failures

${list(of('net_worth_milestone', 'revenue_milestone', 'breakthrough', 'category_invented', 'market_dominance', 'bankruptcy', 'company_closed', 'distress', 'wealth_crash', 'contract_broken', 'loan_default', 'pivot').slice(-14))}

## Storylines on the move

${stories.map(t => `- [${esc(t.title)}](../storylines/${storyFile(t)}) (${t.status}): ${esc(t.beats.at(-1)!.text)} \`${t.beats.at(-1)!.eventId}\``).join('\n') || '_No storyline moved._'}

## In their own words

${said.map(m => `> “${esc(m.text)}”\n>\n> ${w.fname(m.from)}, ${dateOf(m.month)}${m.channel === 'interview' ? ', to Startup Wars Daily' : ''}`).join('\n\n') || '_No public statements._'}
`, '../');
}

const storyDoc = (w: World, t: Storyline, meta: Meta): string => {
  const quotes = w.s.messages.filter(m => m.channel !== 'private' && t.founders.includes(m.from) && m.month >= t.startMonth && m.month <= t.lastMonth + 1).slice(-5);
  return `# ${esc(t.title)}

${banner(meta)}**Type:** ${t.kind}. **Status:** ${t.status}. **Began:** ${dateOf(t.startMonth)}.

${esc(t.summary)}

**Founders:** ${t.founders.map(f => `[${w.fname(f)}](../founders/${f}.md)`).join(', ') || 'the whole economy'}
**Companies:** ${t.companies.map(c => esc(w.s.companies[c]?.name ?? c)).join(', ') || 'none'}

## How it began

${esc(t.beats[0]!.text)} \`${t.beats[0]!.eventId}\`

## Timeline

${t.beats.map(b => `- **${dateOf(b.month)}**${b.turning ? ' (turning point)' : ''}: ${esc(b.text)} \`${b.eventId}\``).join('\n')}

## Money

${t.founders.map(f => { const z = w.s.founders[f]!; return `- ${z.name}: ${usd(z.worth[t.startMonth] ?? C.startingCash)} when it began, ${usd(z.worth[Math.min(t.lastMonth + 1, z.worth.length - 1)]!)} at the latest development.`; }).join('\n') || 'Not tied to one founder.'}

## Public statements at the time

${quotes.map(m => `> “${esc(m.text)}” (${w.fname(m.from)}, ${dateOf(m.month)})`).join('\n\n') || '_None recorded._'}

## Outcome

${esc(t.ending ?? 'Still unfolding.')}
`; };

export function founderDoc(w: World, f: Founder, meta: Meta, journey?: string | null): string {
  const s = w.s, ev = s.events.filter(e => e.founders.includes(f.id)), mine = Object.values(s.companies).filter(c => c.founderId === f.id || ev.some(e => e.type === 'company_founded' && e.companies[0] === c.id));
  const said = s.messages.filter(m => m.from === f.id && m.channel !== 'private');
  const step = Math.max(1, Math.ceil(f.worth.length / 24));
  return `# ${f.name}, ${f.archetype}

${banner(meta)}${f.bio}

| | |
|---|---|
| Personality | ${f.personality} |
| Philosophy | ${f.philosophy} |
| Ambition | ${f.ambition} |
| Risk | ${f.risk} |
| Starting capital | ${usd(C.startingCash)} |
| Net worth now | **${usd(f.netWorth)}** |
| Peak | ${usd(Math.max(...f.worth))} |

${journey ? `## The journey\n\n${esc(journey)}\n\n` : ''}## Where they stand

- **Strategy, in their words:** ${esc(f.memory.strategy) || 'not yet stated'}
- **Next objective:** ${esc(f.memory.objective) || 'not yet stated'}
- **How they see themselves:** ${esc(f.outlook)}

## Lessons they recorded

${f.memory.lessons.map(l => '- ' + esc(l)).join('\n') || '_None yet._'}

## Companies

${mine.map(c => `- **${esc(c.name)}** (${c.status}${c.endedMonth !== null ? ', ' + dateOf(c.endedMonth) : ''}), founded ${dateOf(c.createdMonth)}. ${esc(c.description)} ${c.status === 'active' ? `Valued at ${usd(c.valuation)}.` : `Peak valuation ${usd(Math.max(0, ...c.history.map(h => h.valuation)))}.`}`).join('\n') || '_None yet._'}

## Key moments

${list(ev.filter(e => e.importance >= 2 && !e.private).slice(-45), '_Nothing yet._')}

## Relationships

| Founder | Trust | Rivalry | Loyalty | Latest |
|---|---:|---:|---:|---|
${Object.entries(f.relations).map(([k, r]) => `| [${w.fname(k)}](${k}.md) | ${Math.round(r.trust)} | ${Math.round(r.rivalry)} | ${Math.round(r.loyalty)} | ${esc(r.notes.at(-1) ?? '')} |`).join('\n')}

## Said in public

${said.slice(-8).map(m => `> “${esc(m.text)}” (${dateOf(m.month)})`).join('\n\n') || '_Nothing yet._'}

## Net worth

| Date | Net worth |
|---|---:|
| Start | ${usd(f.worth[0]!)} |
${f.worth.slice(1).map((v, i) => ({ v, i })).filter(({ i }) => (i + 1) % step === 0 || i === f.worth.length - 2).map(({ v, i }) => `| ${dateOf(i)} | ${usd(v)} |`).join('\n')}
`; }

/** Everything that is regenerated in full each time. */
export function standing(w: World, meta: Meta, journeys: Record<string, string | null> = {}): Files {
  const s = w.s, f: Files = {};
  for (const x of Object.values(s.founders)) f[`${S1}/founders/${x.id}.md`] = founderDoc(w, x, meta, journeys[x.id]);
  for (const t of s.storylines) f[`${S1}/storylines/${storyFile(t)}`] = storyDoc(w, t, meta);
  const by = (st: string[]) => s.storylines.filter(t => st.includes(t.status)).map(t => `- [${esc(t.title)}](${storyFile(t)}) (${t.kind}): ${esc(t.beats.at(-1)!.text)}`).join('\n') || '_None._';
  f[`${S1}/storylines/README.md`] = `# Storylines\n\n${banner(meta)}## Active\n\n${by(['active'])}\n\n## Quiet\n\n${by(['dormant'])}\n\n## Resolved\n\n${by(['resolved'])}\n\n## Unresolved at the end\n\n${by(['unresolved'])}\n`;
  f[`${S1}/major-events/README.md`] = `# Major events\n\n${banner(meta)}${list(s.events.filter(e => e.importance === 3), '_Nothing major yet._')}\n`;
  return f;
}

export function readmeStatus(w: World, meta: Meta, now = Date.now()): string {
  const s = w.s, latest = s.events.filter(e => e.importance === 3).at(-1), done = meta.status === 'finished', r = ranking(s);
  return based(`${banner(meta)}${done ? `## Final results\n\n**${r[0]!.name} ${r[0]!.netWorth >= C.victoryNetWorth ? 'became the first billionaire' : 'finished first'} with ${usd(r[0]!.netWorth)}.** ${r[0]!.netWorth >= C.victoryNetWorth ? '' : 'Nobody reached $1 billion. '}Read the [final report](chronicles/season-01/final/FINAL_REPORT.md).` : `## Live status\n\nSeason 1, **${meta.status}**.`}

${table(w)}

| | |
|---|---|
| Simulated date | ${dateOf(Math.max(0, s.month - 1))} (${s.month} months completed) |
| Real time elapsed | ${mins((meta.endedAt ?? now) - (meta.startedAt ?? now))} |
${done ? `| Ended because | ${meta.termination} |` : `| Real time remaining | ${mins((meta.hardStopAt ?? now) - now)} |`}
| Active companies | ${w.active().length} of ${Object.keys(s.companies).length} founded |
| Total economic output | ${usd(s.consumerSpend)} |
| Latest major event | ${latest ? `${esc(latest.text)} \`${latest.id}\`` : 'none yet'} |
| Last update | ${new Date(now).toISOString()} |

**Storylines:** ${s.storylines.filter(t => done || t.status === 'active').slice(-6).map(t => `[${esc(t.title)}](chronicles/season-01/storylines/${storyFile(t)})`).join(' · ') || 'none yet'} ([all](chronicles/season-01/storylines/README.md))

**Reports:** ${meta.updates.slice(-5).map(u => `[${u.replace('.md', '')}](chronicles/season-01/updates/${u})`).join(' · ') || 'none yet'} ([all](chronicles/season-01/updates))`, 'chronicles/season-01/');
}
export const START = '<!-- LIVE-STATUS:START (generated, do not edit) -->', END = '<!-- LIVE-STATUS:END -->';
export function spliceReadme(readme: string, section: string): string {
  const a = readme.indexOf(START), b = readme.indexOf(END);
  if (a < 0 || b < a) throw new Error('README status markers missing');
  return readme.slice(0, a + START.length) + '\n' + section + '\n' + readme.slice(b);
}

export function launchReport(w: World, meta: Meta): string {
  const r = C.regimes;
  return `# Launch report: Startup Wars, Season 1

${banner(meta)}**Research question.** What happens when five artificial intelligences are given $10,000 each, economic freedom, zero human interference and only two hours to build their empires?

| | |
|---|---|
| Started | ${new Date(meta.startedAt!).toISOString()} |
| Hard stop | ${new Date(meta.hardStopAt!).toISOString()} (120 minutes at most, reporting included) |
| Economy stops by | ${new Date(meta.economyEndsAt!).toISOString()} |
| Model | \`${meta.model}\` for all five founders and the newsroom, via ${meta.provider} |
| Decision frequency | One strategic decision per founder per simulated month, a quarterly forum, one bounded reply round when others contact them, one annual reflection |
| Seed | \`${meta.seed}\` |
| Configuration hash (SHA-256) | \`${meta.configHash}\` |
| Code version | \`${meta.codeVersion}\` |
| Authorized model budget | ${meta.maxCalls} calls or $${meta.maxCost} at list-price equivalent, whichever comes first |

## The founders

Each starts with exactly ${usd(C.startingCash)} in virtual cash and nothing else.

${Object.values(w.s.founders).map(f => `### ${f.name}, ${f.archetype}\n\n${f.bio}\n\n- Personality: ${f.personality}\n- Philosophy: ${f.philosophy}\n- Ambition: ${f.ambition}\n- Risk: ${f.risk}`).join('\n\n')}

## Economic rules

${Object.keys(C.markets).length} starting markets, four customer segments, seeded economic cycles (demand ${r.recession.demand}x in recession to ${r.boom.demand}x in a boom) and seeded demand shocks. Customers buy on price, quality, reputation, fit and awareness, against established incumbents. Full rules: [EXPERIMENT_RULES.md](../../EXPERIMENT_RULES.md) and [the engine](../../docs/economic-engine.md).

## Valuation

Company value = cash - debt + the larger of operating value and liquidation value. Operating value = smoothed annual profit x a multiple of ${C.valuation.minPE} to ${C.valuation.maxPE} (set by growth and interest rates) + up to ${C.valuation.revenueMultiple}x annual revenue depending on margin, scaled down for companies under ${C.valuation.maturityMonths} months old. Net worth = personal cash + ownership share of each company's value + loans owed to the founder - loans the founder owes.

## Victory

First to a verified ${usd(C.victoryNetWorth)}. Otherwise the highest net worth at termination wins.

## No human interference

Nobody can change balances, markets, rules or decisions after launch. The spectator site is read-only apart from an emergency stop, whose use would be documented here. There is no director steering events.

## Known limitations

- One run of one small economy is an anecdote, not evidence about real markets or about AI in general.
- All founders share one language model, so their thinking has common habits.
- Demand, competition and valuation are stylised. Incumbents are a statistical force, not agents.
- Outside investors, the bank, staff and customers follow fixed formulas.
- Model replies are not reproducible, so the seed reproduces the economy's weather but not the founders' choices.
- Rehearsals with other seeds were run during development to test the software.
`; }
