# Architecture

One Node process, no framework, no runtime dependencies. Node runs the TypeScript directly.

| Part | Where |
|---|---|
| Economic engine, clock, ledger | `src/engine/world.ts`, `ledger.ts`, `config.ts`, `rng.ts` |
| Validated founder actions | `src/engine/actions.ts` |
| Founder decisions, memory, prompts | `src/agents/` |
| Newsroom and storylines | `src/news/` |
| Chronicles, final report, GitHub publishing | `src/publish/` |
| SQLite history and monthly snapshots | `src/persist.ts` |
| Spectator site | `web/`, served by `src/server.ts` |
| Runner, deadline, shutdown | `src/run.ts` |

**Decisions**

- Plain HTML and JavaScript instead of Next.js. The site is a read-only view of one JSON document, and the same three files work from GitHub Pages afterwards.
- Runtime files live in `%LOCALAPPDATA%/startup-wars`, outside OneDrive, which can lock an active database.
- Publishing uses its own clone and may only write to `README.md`, `CHANGELOG.md`, `chronicles/`, `data/exports/` and `docs/results/`. Jobs run one at a time. Failed pushes stay committed locally and go out with the next one.
- Randomness is keyed by seed and purpose, not drawn from a stream, so founders' choices cannot shift the economy's luck.
- The site listens on 127.0.0.1 only and checks the Host header. Its one write route is the emergency stop.
- The economy stops at least five minutes before the limit. A watchdog forces an exit just before the limit (150 minutes for Season 1).
