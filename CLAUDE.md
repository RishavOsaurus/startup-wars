# Startup Wars: notes for future sessions

Five Claude-powered founders compete in a deterministic economy. Read `EXPERIMENT_RULES.md`, then `docs/architecture.md`.

- Never edit `chronicles/` or `data/exports/` by hand: they are generated from recorded events. Never present mock output as a real result.
- The experiment has run and is finished. Do not rerun or replace it. A new run needs its own folder and the owner's go-ahead before launch.
- Founders use the local Claude CLI login. Do not add another provider without asking.
- The live run needs `--launch` and a clean git tree. Crash recovery: `npm run experiment -- --launch --resume <run folder name>`.
- Runtime data: `%LOCALAPPDATA%/startup-wars/<run>/` (`world.db`, `run.log`).
- All money goes through `Ledger.transfer`, in whole dollars. New actions go in `src/engine/actions.ts` and must validate before moving anything; the fuzz test enforces this.
- TypeScript is type-stripped by Node: no enums, no parameter properties, and imports need `.ts`.
- `node scripts/tune.ts` prints ten-year mock economies for balance checks.
- Before committing: `npm run lint && npm run typecheck && npm test && npm run build`.
