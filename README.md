# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. The first to $1 billion wins; if nobody gets there, the richest at the end does.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Final results

**Dorian Stroud became the first billionaire with $1.10B.** Read the [final report](chronicles/season-01/final/FINAL_REPORT.md).

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $1.10B | Stroud Ledger Works |
| 2 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $162.98M | Kestrel Analog |
| 3 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $116.10M | Quillon Advisory |
| 4 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $50.6K | Achterberg Learning |
| 5 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $696 | Plainwork Learning |

| | |
|---|---|
| Simulated date | September, Year 9 (105 months completed) |
| Real time elapsed | 1h 36m 47s |
| Ended because | Dorian Stroud reached a verified net worth of $1.10B |
| Active companies | 5 of 5 founded |
| Total economic output | $342.34M |
| Latest major event | Dorian Stroud's net worth passed $1.00B, reaching $1.10B. `EVT-00479` |
| Last update | 2026-12-26T17:16:40.200Z |

**Storylines:** [Kaldor Passes $100.00M in Net Worth](chronicles/season-01/storylines/story-24-rise-ines.md) · [Stroud and Quillon Split, Then Re-sign Twelve-Month Deal](chronicles/season-01/storylines/story-25-ties-dorian-rafa.md) · [Stroud's Partnership Pursuit of Quillon Hits Rejection](chronicles/season-01/storylines/story-26-courtship-dorian-rafa.md) · [Kestrel Analog Invents Ambient Timekeeping Networks](chronicles/season-01/storylines/story-27-industry-m1831.md) · [Dorian Stroud Breaks Faith With Ines Kaldor](chronicles/season-01/storylines/story-28-feud-dorian-ines.md) · [Rafa Quillon breaks faith with Abena Solheim](chronicles/season-01/storylines/story-29-feud-abena-rafa.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-013](chronicles/season-01/updates/update-013.md) · [update-014](chronicles/season-01/updates/update-014.md) · [update-015](chronicles/season-01/updates/update-015.md) · [update-016](chronicles/season-01/updates/update-016.md) · [update-017](chronicles/season-01/updates/update-017.md) ([all](chronicles/season-01/updates))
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
