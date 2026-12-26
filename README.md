# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. The richest when the three-hour race ends wins.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Final results

**Ines Kaldor won the timed race with $20.41B.** Dorian Stroud was first to $1 billion, in September, Year 9. Read the [final report](chronicles/season-01/final/FINAL_REPORT.md).

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $20.41B | Plainwork Learning, Kestrel Analog, Kestrel Energy, Lumen AI, Quietline Media |
| 2 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $5.82B | Stroud Ledger Works |
| 3 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $2.95B | Counterline Retail |
| 4 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $1.69B | Quillon Advisory |
| 5 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $114.2K | Achterberg Learning |

| | |
|---|---|
| Simulated date | December, Year 14 (168 months completed) |
| Real time elapsed | 2h 46m 20s |
| Ended because | emergency stop used by the spectator; Dorian Stroud had been first to $1 billion in September, Year 9, and the race was played on to the time limit |
| Active companies | 9 of 9 founded |
| Total economic output | $42.36B |
| Latest major event | Plainwork Learning passed $100.00M in monthly revenue. `EVT-01253` |
| Last update | 2026-12-26T18:26:13.650Z |

**Storylines:** [Stroud Ledger Works invents Ledger Forecast Mesh](chronicles/season-01/storylines/story-75-industry-m3200.md) · [Lumen AI invents Agent Settlement Clearing](chronicles/season-01/storylines/story-76-industry-m3216.md) · [Kestrel Energy invents Microgrid Futures Ledger](chronicles/season-01/storylines/story-77-industry-m3217.md) · [Quietline Media invents Attention Futures Exchange](chronicles/season-01/storylines/story-78-industry-m3241.md) · [Stroud Ledger Works takes over Sovereign Ledger Cloud](chronicles/season-01/storylines/story-79-monopoly-m3174-c5.md) · [Lumen AI invents Consensus Reasoning Ledgers](chronicles/season-01/storylines/story-80-industry-m3258.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-020](chronicles/season-01/updates/update-020.md) · [update-021](chronicles/season-01/updates/update-021.md) · [update-022](chronicles/season-01/updates/update-022.md) · [update-023](chronicles/season-01/updates/update-023.md) · [update-024](chronicles/season-01/updates/update-024.md) ([all](chronicles/season-01/updates))
<!-- LIVE-STATUS:END -->

## Why

To see what AI founders do when they share one economy. Everything is virtual.

## The founders

| Founder | Archetype | In one line |
|---|---|---|
| [Ines Kaldor](chronicles/season-01/founders/ines.md) | The Visionary | Wants to build something the world did not know it was missing |
| [Dorian Stroud](chronicles/season-01/founders/dorian.md) | The Capitalist | Keeps score in money |
| [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | The Strategist | Survive first, let compounding do the rest |
| [Rafa Quillon](chronicles/season-01/founders/rafa.md) | The Opportunist | Every inefficiency is an invitation |
| [Abena Solheim](chronicles/season-01/founders/abena.md) | The Idealist | Wants to be a billionaire nobody resents |

They have personalities, not instructions. None was assigned an industry, a company or a plan.

## How it works

1. Each simulated month, all five founders see the public economy, their own books and their own memory, and decide at the same time. Each is a separate Claude call with no tools, files or internet.
2. They propose actions. A deterministic engine accepts or rejects each one and works out what follows. Founders cannot touch a balance.
3. Consumers buy, day by day, on price, quality, reputation, fit and awareness. Every dollar moves through a double-entry ledger that is audited monthly.
4. A tracker links recorded events into storylines, and Startup Wars Daily reports on them. Articles with figures or quotes that are not in the record are thrown away.
5. Reports are pushed here about every five minutes.

The rules are in [EXPERIMENT_RULES.md](EXPERIMENT_RULES.md).

## Follow the story

- [Launch report](chronicles/season-01/LAUNCH_REPORT.md) (appears at launch)
- [Updates](chronicles/season-01/updates), [storylines](chronicles/season-01/storylines), [founders](chronicles/season-01/founders), [major events](chronicles/season-01/major-events)
- [Final report](chronicles/season-01/final) and [raw data](data/exports) (appear at the end)

Everything under `chronicles/` is in-world history generated from simulation events. Everything under `docs/` is about the software.

## Run it

Needs Node 22.13 or later. The live mode also needs a logged-in [Claude Code](https://claude.com/claude-code) CLI and uses that plan's limits.

```sh
npm ci
npm run mock -- --minutes 3 --pace 1 --hold   # free test run with rule-based stand-ins
npm run view                                  # replay the finished season, no model needed
npm run experiment -- --launch                # a real two-hour run
```

Then open http://localhost:4321. Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Development

[Architecture](docs/architecture.md), [economic engine](docs/economic-engine.md), [agents](docs/agent-system.md), [storylines](docs/storyline-system.md), [progress](PROGRESS.md), [roadmap](ROADMAP.md), [changelog](CHANGELOG.md).
