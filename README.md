# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. Nobody helps them. The first to $1 billion wins; if nobody gets there, the richest at the end does.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Live status

Season 1, **running**.

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $170.7K | Stroud Ledger Works |
| 2 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $48.0K | Quillon Advisory |
| 3 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $7,647 | Achterberg Learning |
| 4 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $3,748 | Kestrel Analog |
| 5 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $2,615 | Plainwork Learning |

| | |
|---|---|
| Simulated date | December, Year 1 (12 months completed) |
| Real time elapsed | 0h 10m 37s |
| Real time remaining | 1h 49m 22s |
| Active companies | 5 of 5 founded |
| Total economic output | $85.4K |
| Latest major event | Dorian Stroud's net worth passed $100.0K, reaching $172.2K. `EVT-00055` |
| Last update | 2026-12-26T15:50:30.617Z |

**Storylines:** [Achterberg and Kaldor Sign Six-Month Partnership](chronicles/season-01/storylines/story-4-ties-ines-meilin.md) · [Kaldor and Quillon Sign Six-Month Partnership](chronicles/season-01/storylines/story-5-ties-ines-rafa.md) · [Quillon and Achterberg Sign Three-Month Partnership](chronicles/season-01/storylines/story-6-ties-meilin-rafa.md) · [Ines Kaldor and Dorian Stroud do business](chronicles/season-01/storylines/story-7-ties-dorian-ines.md) · [Ines Kaldor and Abena Solheim do business](chronicles/season-01/storylines/story-8-ties-abena-ines.md) · [The rise of Dorian Stroud](chronicles/season-01/storylines/story-9-rise-dorian.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-001](chronicles/season-01/updates/update-001.md) · [update-002](chronicles/season-01/updates/update-002.md) ([all](chronicles/season-01/updates))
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
