# Contributing & Git Workflow — UEF Intelligent Course Planner

Every change in this repository must be **traceable, Docker-verified, and CI-validated** before merging or deploying.

## 1. Branching Strategy
- `main`: Always stable, production-ready code. Protected; no direct commits once remote protection is enabled.
- `feature/<short-name>`: New features (e.g., `feature/lukkarikone-ics-parser`).
- `fix/<short-name>`: Bug fixes (e.g., `fix/dst-overlap-calculation`).
- `refactor/<short-name>`: Internal restructuring without behaviour change.
- `docs/<short-name>`: Documentation-only updates.

*(Keep branching lightweight—do not add a long-lived `develop` branch unless multi-team release complexity requires it.)*

## 2. Conventional Commits
All commits and Pull Request titles must follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat: add lukkarikone ics feed parser`
- `fix: resolve partial overlap severity boundary`
- `refactor: extract campus travel matrix into uef-connectors`
- `test: add autumn dst transition recurrence tests`
- `docs: update deployment rollback instructions`
- `ci: add docker image build verification`
- `chore: bootstrap repository configuration`

## 3. Change-to-Commit Workflow
1. Create or switch to an appropriate branch (`feature/*`, `fix/*`, `refactor/*`, `docs/*`).
2. Implement the change following `AGENTS.md` and `/docs` specs.
3. Run all relevant checks **inside Docker** (`make typecheck`, `make lint`, `make test`, plus `make test-e2e` for UI changes).
4. Review `git status` and `git diff` to ensure no unrelated files, `.env` files, or secrets are included.
5. Commit using a descriptive Conventional Commit message.
6. Push to remote (when configured) and verify GitHub Actions CI passes completely.
7. Open a Pull Request using `.github/pull_request_template.md` and merge only after required checks and reviews pass.

**Safety rules:**
- Never commit secrets, credentials, `.env`, or personal `.ics` URLs.
- Never commit knowingly broken or unverified code.
- Never force-push, rewrite shared history, or discard user changes without explicit approval.

## 4. Bug-Fix Regression Protection
When fixing any bug:
1. Reproduce the issue deterministically.
2. Add an automated regression test (e.g., in Vitest or Playwright inside Docker) that fails before the fix.
3. Investigate the root cause and implement the fix (do not patch symptoms).
4. Run the targeted test and the full regression suite inside Docker.
5. Commit the verified fix and regression test together.

## 5. Pull Request Quality Gates & Recommended Branch Protection
Configure GitHub Branch Protection on `main` to require:
- Passing `CI` checks (`Validate Repo, Secrets & Docker Config` + `Containerised Build, Lint, Typecheck, Test & Security`).
- No unresolved critical/high vulnerability findings.
- Pull request review for significant architectural, security, or UI changes.
- No force-pushes or direct pushes to `main`.

## 6. Docker-Only Tooling
All builds, migrations, tests, and linters run inside Docker containers via `Makefile`. Never assume host-installed Node.js, pnpm, PostgreSQL, or Redis.
