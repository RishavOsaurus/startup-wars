# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. The richest when the two-and-a-half-hour race ends wins.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Live status

Season 1, **running**.

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $5.60B | Stroud Ledger Works |
| 2 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $4.45B | Plainwork Learning, Kestrel Analog, Kestrel Energy, Lumen AI |
| 3 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $688.07M | Quillon Advisory |
| 4 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $154.14M | Quietline Media |
| 5 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $41.3K | Achterberg Learning |

| | |
|---|---|
| Simulated date | March, Year 12 (135 months completed) |
| Real time elapsed | 2h 08m 49s |
| Real time remaining | 0h 21m 10s |
| Active companies | 8 of 8 founded |
| Total economic output | $4.17B |
| Latest major event | Stroud Ledger Works now takes 35% of all spending in Inventory Ledger Automation. `EVT-00813` |
| Last update | 2026-12-26T17:48:42.740Z |

**Storylines:** [Kaldor Buys 20% of Plainwork from Solheim](chronicles/season-01/storylines/story-41-ties-abena-ines.md) · [Lumen AI invents Autonomous Reasoning Agents](chronicles/season-01/storylines/story-42-industry-m2598.md) · [Plainwork Learning invents Adaptive Learning Pathways](chronicles/season-01/storylines/story-43-industry-m2600.md) · [Plainwork Learning invents Living Curriculum Graphs](chronicles/season-01/storylines/story-44-industry-m2648.md) · [Stroud Ledger Works takes over Ledger Audit Automation](chronicles/season-01/storylines/story-45-monopoly-m2199-c5.md) · [Stroud Ledger Works takes over Inventory Ledger Automation](chronicles/season-01/storylines/story-46-monopoly-m2446-c5.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-015](chronicles/season-01/updates/update-015.md) · [update-016](chronicles/season-01/updates/update-016.md) · [update-017](chronicles/season-01/updates/update-017.md) · [update-018](chronicles/season-01/updates/update-018.md) · [update-019](chronicles/season-01/updates/update-019.md) ([all](chronicles/season-01/updates))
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
