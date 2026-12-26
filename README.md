# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. Nobody helps them. The first to $1 billion wins; if nobody gets there, the richest at the end does.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Live status

Season 1, **running**.

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $972.7K | Stroud Ledger Works |
| 2 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $140.5K | Achterberg Learning |
| 3 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $32.6K | Quillon Advisory |
| 4 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $12.6K | Plainwork Learning |
| 5 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $7,513 | Kestrel Analog |

| | |
|---|---|
| Simulated date | September, Year 3 (33 months completed) |
| Real time elapsed | 0h 30m 00s |
| Real time remaining | 1h 29m 59s |
| Active companies | 5 of 5 founded |
| Total economic output | $1.09M |
| Latest major event | Dorian Stroud's net worth passed $1.00M, reaching $1.05M. `EVT-00111` |
| Last update | 2026-12-26T16:09:53.455Z |

**Storylines:** [Kaldor and Quillon's Six-Month Deal Ran Its Term](chronicles/season-01/storylines/story-5-ties-ines-rafa.md) · [Quillon and Achterberg Extend to Twelve Months](chronicles/season-01/storylines/story-6-ties-meilin-rafa.md) · [Kaldor and Stroud Deals Stack Up Over Period](chronicles/season-01/storylines/story-7-ties-dorian-ines.md) · [The Rise of Dorian Stroud](chronicles/season-01/storylines/story-9-rise-dorian.md) · [Solheim and Achterberg's Partnership Ran Its Full Term](chronicles/season-01/storylines/story-14-ties-abena-meilin.md) · [Plainwork and Kestrel Sign Back-to-Back Twelve-Month Partnerships](chronicles/season-01/storylines/story-15-ties-abena-ines.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-002](chronicles/season-01/updates/update-002.md) · [update-003](chronicles/season-01/updates/update-003.md) · [update-004](chronicles/season-01/updates/update-004.md) · [update-005](chronicles/season-01/updates/update-005.md) · [update-006](chronicles/season-01/updates/update-006.md) ([all](chronicles/season-01/updates))
<!-- LIVE-STATUS:END -->

## Why

To see what happens, rather than to script it. There is no storyline, no director and no way for a person to intervene once it starts. Everything is virtual.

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
