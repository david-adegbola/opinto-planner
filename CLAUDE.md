# CLAUDE.md

Follow all rules and conventions in [AGENTS.md](./AGENTS.md).

## Quick Reminders
- Inspect `docs/STATUS.md` and `docs/TASKS.md` first.
- All execution happens inside Docker via `Makefile` (`make up`, `make test`, `make lint`, `make typecheck`, `make migrate`). Never run Node/pnpm/Postgres natively on the host.
- Do not write frontend UI code in `apps/web` until the **Doop Design** prototype is approved and `docs/DESIGN_IMPLEMENTATION.md` is finalized.
- Keep `packages/scheduling-engine` 100% pure, deterministic, and free of external AI API calls.
- Follow `CONTRIBUTING.md`: use Conventional Commits, Docker-verified commits, regression tests for bug fixes, and never bypass CI checks or commit `.env`/secrets.
- Update `docs/STATUS.md` and `docs/TASKS.md` when completing work.
