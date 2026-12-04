# Project Status — UEF Intelligent Course Planner

- **Last Updated:** 2026-12-04
- **Current Phase:** Phase 0 Complete → Blocked on Phase 1 Tool Connections (Mobbin MCP, Chrome for Pinterest, Doop Design MCP)

## Completed
- Researched UEF ecosystem (Peppi, Opas Peppi, Lukkarikone, Moodle/eLearn, EXAM, Joensuu/Kuopio campuses, SuFoBe + Data Science curricula).
- Confirmed product & architectural decisions with the user (multi-user auth, zero AI API dependency, SuFoBe + Data Science demo data, TypeScript monorepo, Gen-Z lifestyle aesthetic, Mobbin + Pinterest research, Doop Design prototyping).
- Created complete `/docs` specification suite (18 documents).
- Created permanent AI agent instructions (`AGENTS.md`, `CLAUDE.md`).
- Created Docker-first development environment (`compose.yaml`, `Makefile`, `docker/Dockerfile.dev`, `.env.example`, `.dockerignore`, `.gitignore`).
- Established Git workflow & Docker-first CI/CD pipeline (`Dockerfile`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/pull_request_template.md`, `CONTRIBUTING.md`, ADR-006, updated `docs/DEPLOYMENT.md`, `AGENTS.md`, and `CLAUDE.md`).

## Blockers / Pending User Setup
1. **Mobbin MCP:** Disconnected after server restart (`https://docs.mobbin.com/mcp/introduction`).
2. **Chrome Browser (for Pinterest exploration):** macOS blocked reading `/Users/david/Library/Application Support/Google/Chrome/DevToolsActivePort` (`EPERM`). Needs Files & Folders permission + `chrome://inspect/#remote-debugging`.
3. **Doop Design (`doop.design`) MCP:** Not yet connected in this session; needed before building the interactive UI prototype in Doop Design.

## Recommended Next Action
- **Option A (Design-First):** Reconnect Mobbin MCP, grant Chrome Files & Folders access for Pinterest, and connect the Doop Design MCP server so we can run the full Mobbin + Pinterest exploration and build the Gen-Z lifestyle prototype in Doop Design.
- **Option B (Parallel Backend):** While setting up Doop/Mobbin/Chrome, we can start **Phase 2** (`packages/domain`, `packages/db`, and the 100% deterministic `packages/scheduling-engine` + Vitest tests inside Docker) while keeping `apps/web` untouched until the Doop Design prototype is approved.
