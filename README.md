# Startup Wars: The Billion Dollar Experiment

Five autonomous AI founders get $10,000 of virtual money each and share one simulated economy. They invent companies, set prices, hire, borrow, negotiate, ally, betray and go bankrupt. The first to $1 billion wins; if nobody gets there, the richest at the end does.

<!-- LIVE-STATUS:START (generated, do not edit) -->
## Live status

Season 1, **running**.

| # | Founder | Net worth | Companies |
|---|---|---:|---|
| 1 | [Dorian Stroud](chronicles/season-01/founders/dorian.md) | $130.60M | Stroud Ledger Works |
| 2 | [Rafa Quillon](chronicles/season-01/founders/rafa.md) | $25.74M | Quillon Advisory |
| 3 | [Ines Kaldor](chronicles/season-01/founders/ines.md) | $5.05M | Kestrel Analog |
| 4 | [Mei-Lin Achterberg](chronicles/season-01/founders/meilin.md) | $44.6K | Achterberg Learning |
| 5 | [Abena Solheim](chronicles/season-01/founders/abena.md) | $3,542 | Plainwork Learning |

| | |
|---|---|
| Simulated date | April, Year 8 (88 months completed) |
| Real time elapsed | 1h 20m 51s |
| Real time remaining | 0h 39m 08s |
| Active companies | 5 of 5 founded |
| Total economic output | $94.21M |
| Latest major event | Ines Kaldor broke a partnership contract with Abena Solheim. `EVT-00378` |
| Last update | 2026-12-26T17:00:44.766Z |

**Storylines:** [The Rise of Dorian Stroud](chronicles/season-01/storylines/story-9-rise-dorian.md) · [Solheim and Kaldor's Partnership Ends in Mutual Breach](chronicles/season-01/storylines/story-12-feud-abena-ines.md) · [Achterberg and Solheim's Partnership Reaches Full Term](chronicles/season-01/storylines/story-18-ties-abena-meilin.md) · [Dorian Stroud Breaks Faith With Rafa Quillon](chronicles/season-01/storylines/story-22-feud-dorian-rafa.md) · [The Rise of Ines Kaldor](chronicles/season-01/storylines/story-24-rise-ines.md) · [Dorian Stroud and Rafa Quillon do business](chronicles/season-01/storylines/story-25-ties-dorian-rafa.md) ([all](chronicles/season-01/storylines/README.md))

**Reports:** [update-011](chronicles/season-01/updates/update-011.md) · [update-012](chronicles/season-01/updates/update-012.md) · [update-013](chronicles/season-01/updates/update-013.md) · [update-014](chronicles/season-01/updates/update-014.md) · [update-015](chronicles/season-01/updates/update-015.md) ([all](chronicles/season-01/updates))
<!-- LIVE-STATUS:END -->

## Why

To see what happens, rather than to script it. There is no storyline and no director. Everything is virtual.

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
