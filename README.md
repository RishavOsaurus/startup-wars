# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. The richest when the two-and-a-half-hour race ends wins.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Live status

Season 1, **running**.

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $15.71B | Plainwork Learning, Kestrel Analog, Kestrel Energy, Lumen AI |
| 2 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $6.71B | Stroud Ledger Works |
| 3 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $1.27B | Quietline Media |
| 4 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $190.63M | Quillon Advisory |
| 5 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $38.2K | Achterberg Learning |

| | |
|---|---|
| Simulated date | May, Year 13 (149 months completed) |
| Real time elapsed | 2h 24m 27s |
| Real time remaining | 0h 05m 32s |
| Active companies | 8 of 8 founded |
| Total economic output | $14.67B |
| Latest major event | Stroud Ledger Works now takes 33% of all spending in Ledger Intelligence. `EVT-01012` |
| Last update | 2026-12-26T18:04:20.714Z |

**Storylines:** [Kestrel Energy Invents Grid Settlement Ledger Category](chronicles/season-01/storylines/story-52-industry-m2792.md) · [Stroud Ledger Works Invents Ledger Intelligence Category](chronicles/season-01/storylines/story-53-industry-m2844.md) · [Stroud Ledger Works Claims 26% of Technology Spending](chronicles/season-01/storylines/story-54-monopoly-technology-c5.md) · [Quietline Media Claims 27% of Entertainment Spending](chronicles/season-01/storylines/story-55-monopoly-entertainment-c2540.md) · [Stroud Ledger Works Claims 28% of Professional Services](chronicles/season-01/storylines/story-56-monopoly-services-c5.md) · [Stroud Ledger Works takes over Ledger Intelligence](chronicles/season-01/storylines/story-57-monopoly-m2844-c5.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-017](chronicles/season-01/updates/update-017.md) · [update-018](chronicles/season-01/updates/update-018.md) · [update-019](chronicles/season-01/updates/update-019.md) · [update-020](chronicles/season-01/updates/update-020.md) · [update-021](chronicles/season-01/updates/update-021.md) ([all](chronicles/season-01/updates))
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
