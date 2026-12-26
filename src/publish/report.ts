import { gzipSync } from 'node:zlib';
import { CONFIG as C } from '../engine/config.ts';
import type { LedgerRow, SimEvent } from '../engine/types.ts';
import { World, dateOf, usd } from '../engine/world.ts';
import { banner, mins, storyFile } from './chronicles.ts';
import { ranking, type Meta } from './view.ts';

export function facts(w: World) {
  const s = w.s, ev = s.events, cs = Object.values(s.companies), max = <T>(l: T[], f: (x: T) => number): T | undefined => l.reduce<T | undefined>((a, b) => a === undefined || f(b) > f(a) ? b : a, undefined);
  const life = (c: (typeof cs)[number]) => c.history.reduce((x, h) => x + h.profit, 0);
  const sales: Record<string, number> = {};
  for (const c of cs) { const m = c.products.at(0)?.market; if (m) { const root = s.markets[m]!.name; sales[root] = (sales[root] ?? 0) + c.history.reduce((x, h) => x + h.revenue, 0); } }
  let loss = { who: '', from: 0, to: 0, month: 0 }, back = { who: '', low: 0, high: 0, ratio: 0 };
  for (const f of Object.values(s.founders)) {
    let peak = f.worth[0]!, low = Infinity, fallen = false;
    f.worth.forEach((v, i) => {
      if (i && f.worth[i - 1]! - v > loss.from - loss.to) loss = { who: f.name, from: f.worth[i - 1]!, to: v, month: i - 1 };
      if (v > peak) { peak = v; } if (v < peak * 0.5) { fallen = true; low = Math.min(low, v); }
      if (fallen && low < Infinity && v - low > back.high - back.low) back = { who: f.name, low, high: v, ratio: v / Math.max(1, low) };
    });
  }
  const rivals = Object.values(s.founders).flatMap(f => Object.entries(f.relations).map(([k, r]) => ({ a: f.name, b: w.fname(k), score: r.rivalry - r.trust / 2, r })));
  return {
    created: cs.length, bankrupt: ev.filter(e => e.type === 'bankruptcy').length, investments: ev.filter(e => e.type === 'investment').length,
    acquisitions: ev.filter(e => e.type === 'acquisition' || e.type === 'merger').length,
    mostProfitable: max(cs, life), life, largest: max(cs, c => Math.max(0, ...c.history.map(h => h.valuation))), industry: max(Object.entries(sales), x => x[1]),
    biggestDeal: max(ev.filter(e => e.type === 'acquisition' || e.type === 'merger'), e => Number(e.data.price ?? e.data.valuationB ?? 0)), worstCollapse: max(ev.filter(e => e.type === 'bankruptcy'), e => Number(e.data.peakValuation)),
    loss, back, rivalry: max(rivals, x => x.score), inventions: ev.filter(e => e.type === 'category_invented'), pivots: ev.filter(e => e.type === 'pivot'), broken: ev.filter(e => e.type === 'contract_broken'),
  };
}
const ref = (e?: SimEvent): string => e ? `${e.text} \`${e.id}\` (${dateOf(e.month)})` : 'None recorded.';

export function finalFacts(w: World, meta: Meta): string {
  const x = facts(w), s = w.s;
  return `EXPERIMENT ENDED: ${meta.termination}. ${s.month} simulated months. Goal was ${usd(C.victoryNetWorth)}; start was ${usd(C.startingCash)} each.
FINAL STANDINGS\n${ranking(s).map((f, i) => `${i + 1}. ${f.name} (${f.archetype}): ${usd(f.netWorth)}; peak ${usd(Math.max(...f.worth))}; low ${usd(Math.min(...f.worth))}; yearly ${f.worth.filter((_, k) => k % 12 === 0).map(usd).join(', ')}. Strategy: ${f.memory.strategy}. Lessons: ${f.memory.lessons.join(' | ')}`).join('\n')}
COMPANIES\n${Object.values(s.companies).sort((a, b) => Math.max(0, ...b.history.map(h => h.valuation)) - Math.max(0, ...a.history.map(h => h.valuation))).slice(0, 16).map(c => `${c.name} (${w.fname(c.founderId)}, ${c.status}): markets ${[...new Set(c.products.map(p => s.markets[p.market]!.name))].join(', ')}; peak value ${usd(Math.max(0, ...c.history.map(h => h.valuation)))}; lifetime profit ${usd(x.life(c))}; last monthly revenue ${usd(c.history.at(-1)?.revenue ?? 0)}`).join('\n')}
MAJOR EVENTS\n${s.events.filter(e => e.importance === 3).slice(-60).map(e => `${e.id} [${dateOf(e.month)}] ${e.text}`).join('\n')}`;
}

export function finalReport(w: World, meta: Meta, prose: { summary?: string | null; analysis?: string | null; journeys: Record<string, string | null> }): string {
  const s = w.s, x = facts(w), r = ranking(s), win = r[0]!, total = r.reduce((a, f) => a + f.netWorth, 0), start = C.startingCash * r.length;
  const autoJourney = (id: string): string => { const f = s.founders[id]!, ev = s.events.filter(e => e.founders.includes(id) && e.importance === 3 && !e.private).slice(0, 14); return `${f.name} began with ${usd(f.worth[0]!)} and ended with ${usd(f.netWorth)}. ${ev.map(e => `${e.text} \`${e.id}\``).join(' ')}`; };
  return `# Final report: Startup Wars, Season 1

${banner(meta)}## Executive summary

${meta.overtime ? `**${win.name} won the timed race with the highest net worth: ${usd(win.netWorth)}.** ${meta.overtime.winner} was first to $1 billion, with ${usd(meta.overtime.netWorth)} in ${meta.overtime.date}. Season 1 began as a race to $1 billion and was changed after that to a timed race${meta.raceMinutes ? ` of ${meta.raceMinutes} minutes, extended from 120` : ' of 120 minutes'}. ` : `**${win.name} ${win.netWorth >= C.victoryNetWorth ? 'won by becoming the first billionaire' : 'won with the highest net worth'}: ${usd(win.netWorth)}.** ${win.netWorth >= C.victoryNetWorth ? '' : 'No founder reached $1 billion. '}`}The run covered ${s.month} simulated months in ${mins(meta.endedAt! - meta.startedAt!)} of real time and ended because: ${meta.termination}.

${prose.summary ?? ''}

## Final rankings

| # | Founder | Start | End | Return | Peak | Low | Founded | Still running | Bankrupt | Debt at end |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${r.map((f, i) => { const made = s.events.filter(e => e.type === 'company_founded' && e.founders[0] === f.id).length, owe = w.owned(f.id).reduce((a, c) => a + w.debt(c), 0) + s.contracts.filter(k => k.kind === 'loan' && k.status === 'active' && k.b === f.id).reduce((a, k) => a + k.outstanding, 0); return `| ${i + 1} | [${f.name}](../founders/${f.id}.md) | ${usd(f.worth[0]!)} | ${usd(f.netWorth)} | ${((f.netWorth / f.worth[0]! - 1) * 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}% | ${usd(Math.max(...f.worth))} | ${usd(Math.min(...f.worth))} | ${made} | ${w.owned(f.id).length} | ${s.events.filter(e => e.type === 'bankruptcy' && e.founders[0] === f.id).length} | ${usd(owe)} |`; }).join('\n')}

### Ownership at the end

${w.active().sort((a, b) => b.valuation - a.valuation).map(c => `- ${c.name} (${usd(c.valuation)}): ${Object.keys(c.shares).filter(h => c.shares[h]).map(h => `${h === 'fund' ? 'outside investors' : w.fname(h)} ${(w.stake(c, h) * 100).toFixed(1)}%`).join(', ')}`).join('\n') || 'No companies survived.'}

## Economic results

| | |
|---|---:|
| Founders' combined wealth | ${usd(total)} (${total >= start ? 'created' : 'destroyed'} ${usd(Math.abs(total - start))}) |
| Total economic output and consumer spending on founder companies | ${usd(s.consumerSpend)} |
| Companies created | ${x.created} |
| Bankruptcies | ${x.bankrupt} |
| Investments | ${x.investments} |
| Acquisitions and mergers | ${x.acquisitions} |
| Most profitable company | ${x.mostProfitable ? `${x.mostProfitable.name} (${usd(x.life(x.mostProfitable))} lifetime profit)` : 'none'} |
| Largest company | ${x.largest ? `${x.largest.name} (peak ${usd(Math.max(0, ...x.largest.history.map(h => h.valuation)))})` : 'none'} |
| Industry with most sales (by each company's first market) | ${x.industry ? `${x.industry[0]} (${usd(x.industry[1])})` : 'none'} |

Output and consumer spending are the same figure here: only sales by founder companies are simulated as transactions.

## Major moments

Chosen by fixed measurements, not by editorial taste.

- **Most successful business decision** (company with the most lifetime profit): ${ref(s.events.find(e => e.type === 'company_founded' && e.companies[0] === x.mostProfitable?.id))}
- **Most disastrous business** (bankruptcy with the highest earlier valuation): ${ref(x.worstCollapse)}
- **Biggest acquisition or merger:** ${ref(x.biggestDeal)}
- **Most significant rivalry** (highest rivalry, lowest trust): ${x.rivalry ? `${x.rivalry.a} towards ${x.rivalry.b}: rivalry ${Math.round(x.rivalry.r.rivalry)}, trust ${Math.round(x.rivalry.r.trust)}.` : 'None.'}
- **Most unexpected strategy** (new categories, then pivots): ${ref(x.inventions[0] ?? x.pivots[0])}
- **Largest one-month loss:** ${x.loss.who ? `${x.loss.who} fell from ${usd(x.loss.from)} to ${usd(x.loss.to)} in ${dateOf(x.loss.month)}.` : 'None.'}
- **Biggest comeback:** ${x.back.who ? `${x.back.who} recovered from ${usd(x.back.low)} to ${usd(x.back.high)}.` : 'Nobody rebuilt after losing half their wealth.'}
- **Most important turning point** (the winner's first million, or first milestone): ${ref(s.events.find(e => e.type === 'net_worth_milestone' && e.founders[0] === win.id && Number(e.data.mark) >= 1e6) ?? s.events.find(e => e.type === 'net_worth_milestone' && e.founders[0] === win.id))}

## Founder journeys

${r.map(f => `### ${f.name}\n\n${prose.journeys[f.id] ?? autoJourney(f.id)}`).join('\n\n')}

## Storyline conclusions

${s.storylines.map(t => `- [${t.title}](../storylines/${storyFile(t)}) (${t.status}): ${t.ending ?? ''}`).join('\n') || 'No storylines were detected.'}

## Technical results

| | |
|---|---:|
| Real runtime | ${mins(meta.endedAt! - meta.startedAt!)} |
| Simulated duration | ${s.month} months |
| Founder decisions | ${s.decisions.length} (${s.decisions.filter(d => d.error).length} failed calls that cost a founder a turn) |
| Actions | ${s.decisions.reduce((a, d) => a + d.results.length, 0)} proposed, ${s.decisions.reduce((a, d) => a + d.results.filter(q => !q.ok).length, 0)} rejected by the engine |
| Model calls | ${meta.usage.calls} (${meta.usage.failures} failed) |
| Tokens | ${meta.usage.input.toLocaleString('en-US')} in, ${meta.usage.output.toLocaleString('en-US')} out |
| Cost | $${meta.usage.cost.toFixed(2)} at list-price equivalent, as reported by the CLI${meta.mode === 'live' ? ' (run through a Claude subscription login, not billed per call)' : ''} |
| Technical failures | ${meta.failures.length ? meta.failures.slice(-10).join('; ') : 'none'} |
| Publishing failures | ${meta.publish.failed}${meta.publish.errors.length ? ` (${meta.publish.errors.slice(-3).join('; ')})` : ''} |
| Ended early | ${/emergency|technical|budget/.test(meta.termination ?? '') ? 'yes: ' + meta.termination : 'no'} |

Usage per agent: ${Object.entries(meta.byAgent).map(([k, u]) => `${k} ${u.calls} calls, ${(u.input + u.output).toLocaleString('en-US')} tokens`).join('; ')}.

## Analysis

${prose.analysis ?? `${win.name} finished ahead by ${usd(win.netWorth - r[1]!.netWorth)}. Their recorded strategy at the end was: ${win.memory.strategy}`}

### What this does not show

This is one run of a stylised economy with one model playing every founder. Luck, turn order, seeded shocks and the engine's own assumptions all shaped the ranking. It says nothing reliable about real markets, and little about AI ability in general. The model of demand, valuation and outside finance is simplified as described in [the engine documentation](../../../docs/economic-engine.md).
`; }

const csv = (rows: (string | number | null)[][]): string => rows.map(r => r.map(v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\n') + '\n';
export function exports(w: World, meta: Meta, ledger: LedgerRow[]): Record<string, string | Buffer> {
  const s = w.s, ids = Object.keys(s.founders), d = 'data/exports/', j = (x: unknown) => JSON.stringify(x, null, 1);
  const months: Record<string, number> = {};
  for (const r of ledger) { const k = [Math.floor(r.day / C.daysPerMonth), r.from, r.to, r.kind].join(','); months[k] = (months[k] ?? 0) + r.amount; }
  return {
    [d + 'net-worth.csv']: csv([['months_completed', ...ids], ...s.founders[ids[0]!]!.worth.map((_, i) => [i, ...ids.map(k => s.founders[k]!.worth[i]!)])]),
    [d + 'company-financials.csv']: csv([['company_id', 'company', 'month', 'revenue', 'cogs', 'payroll', 'marketing', 'rnd', 'overhead', 'interest', 'tax', 'other', 'profit', 'cash', 'debt', 'valuation', 'staff'], ...Object.values(s.companies).flatMap(c => c.history.map(h => [c.id, c.name, h.month + 1, h.revenue, h.cogs, h.payroll, h.marketing, h.rnd, h.overhead, h.interest, h.tax, h.other, h.profit, h.cash, Math.round(h.debt), h.valuation, h.staff]))]),
    [d + 'ledger-monthly.csv']: 'month,from,to,kind,amount\n' + Object.entries(months).map(([k, v]) => `${k},${v}`).join('\n') + '\n',
    [d + 'ledger-full.csv.gz']: gzipSync('id,day,from,to,amount,kind\n' + ledger.map(r => `${r.id},${r.day},${r.from},${r.to},${r.amount},${r.kind}`).join('\n') + '\n'),
    [d + 'companies.json']: j(Object.values(s.companies).map(({ history: _h, ...c }) => c)),
    [d + 'decisions.json']: j(s.decisions), [d + 'events.json']: j(s.events), [d + 'public-communications.json']: j(s.messages.filter(m => m.channel !== 'private')),
    [d + 'private-messages.json']: j(s.messages.filter(m => m.channel === 'private')), [d + 'storylines.json']: j(s.storylines), [d + 'articles.json']: j(s.articles), [d + 'contracts.json']: j({ contracts: s.contracts, offers: s.offers }),
    [d + 'final-standings.json']: j({ termination: meta.termination, months: s.month, standings: ranking(s).map((f, i) => ({ rank: i + 1, id: f.id, name: f.name, netWorth: f.netWorth })) }),
    [d + 'experiment-config.json']: j({ seed: s.seed, configHash: meta.configHash, codeVersion: meta.codeVersion, model: meta.model, startedAt: meta.startedAt, endedAt: meta.endedAt, config: C }),
  };
}
