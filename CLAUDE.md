# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

The **shards** source repository: a suite of data-focused agents (Syn plus 17 shards) for Claude Code, Codex and generic Agent Skills hosts. This is the v2 layout. v1 (the `tools/install.js` installer that copied `src/agents` into a project's `.claude/`, `::GATE::` text fences, the gate hook and the web UI hooks) is legacy; only the pieces listed under "Legacy" below remain.

Three layers (ADR 0001): `core/` (content) -> `build/` (generated host packages) -> `runtime/` (the `shards-mcp` server that enforces gates and keeps session state). Git is the source of truth for everything agents write (ADR 0005); Shards owns no storage (ADR 0003).

Node.js 18+. Run the suite with `npm test` (`vitest run`; `vitest.config.js` already excludes `.claude/**` worktrees and `adapters/**`).

## Layout

| Path | Purpose |
|------|---------|
| `core/agents/<id>/` | One directory per agent: `AGENT.md` (persona, Phase 0, rules), `agent.yaml` (role, activation modes, consult entries, worker_rules, reviewers, output_dir, jobs), `persona-summary.md`, `review_checklist.md` and `advise_focus.md` (domain content for the shared review/advise templates), `modes/` (variants such as review, service, experiment, research), `phases/` (or `phases_quick/` + `phases_deep/`) |
| `core/modes/worker.md` | The one shared worker entry template; the build renders it per agent (to `content/agents/<id>/modes/worker.md`) with the agent's `display_name` and `worker_rules` from `agent.yaml` |
| `core/modes/lead.md` | The one shared PM workstream lead entry template; the build renders it per build specialist (to `content/agents/<id>/modes/lead.md`) from `lead_entry`, `lead_build_phase` and `worker_rules` in `agent.yaml` |
| `core/modes/review.md`, `core/modes/advise.md` | Shared review and advise entry templates; the build renders them per specialist (to `content/agents/<id>/modes/{review,advise}.md`) from the agent's domain files `review_checklist.md` and `advise_focus.md`, whose `# Slot Name` sections fill the template slots |
| `core/protocols/*.md` | Shared protocols (behavioral rules, validation, swarm, diverge, delegated build, worker contract, plan drift, auto-verify, critic review, final spec review, ...) |
| `core/templates/` | Output templates with `{{PLACEHOLDER}}` tokens (`project-specs.md`, `project-plan.md`, reports, model card) |
| `core/schema/` | JSON Schemas: `agent`, `binding`, `shards-config`, `gate-request`, `event`, `task-result`, `tasks`, artifact schemas |
| `build/` | Compiler: `compile.js`, `render.js`, `macros.js` (see `build/MACROS.md`), `emit.js`, `package.js`, `skills.js`, `activation-check.js` |
| `runtime/` | `shards-mcp` stdio MCP server: `server.js`, `registry.js`, `tools/` (one file per tool), `gates/`, `session/`, `sessions/`, `fanout/`, `leases/`, `review/`, `tasks/`, `config/`, `notebook/`, `state/` |
| `hooks/` | Host hook shims (SessionStart, UserPromptSubmit, PreToolUse, SubagentStop) for Claude Code and Codex; `hooks/lib/enforce.js` holds the write-blocking rules |
| `bindings/` | Binding files (`bindings/<name>.md`); git serves all jobs and Jira serves tasks. Format spec in `bindings/README.md` |
| `cli/` | The `shards` CLI (`cli/shards.js`, commands in `cli/commands/`) |
| `packages/studio/` | Studio, the optional browser view (`@proflandrigan/shards-studio`), frozen: no further development, do not update it for new agents; files-only add-on that reads `.shards/events.jsonl` and the v2 gate state in `.shards/state/` |
| `src/docs/` | The Developer Guide (sections 01-08, `manifest.json`, `README.md`) |
| `docs/` | Runtime and design docs (`runtime.md`, `gates.md`, `activation.md`, `delegation.md`, `sessions.md`, `config.md`, `release.md`, `compat.md`, `knowledge.md`, `studio.md`, `doctor.md`, `dev-install.md`) and `docs/adr/` |
| `test/` | vitest suite |
| `scripts/` | Lints, coupling ratchet, release dry run, MCP smoke client, nightly golden runner |

## Common commands

```bash
npm test                              # vitest
npm run build:all                     # build claude, codex and skills targets
npm run validate:agents               # node scripts/validate-agents.js
npm run lint:models                   # no model names in core/ (ADR 0007)
npm run lint:verdicts
npm run coupling:ratchet              # host-coupling ratchet; keep core/ at 0
npm run mcp                           # node runtime/server.js (stdio MCP server)
npm run release:dry-run               # pack, stage, fresh-install and smoke test; never publishes

node cli/shards.js --help
node cli/shards.js build --target claude --dev     # -> adapters/claude-code (gitignored)
claude --plugin-dir "$PWD/adapters/claude-code"    # load the dev plugin
node cli/shards.js doctor
node cli/shards.js sessions list
node cli/shards.js migrate --dry-run
```

`shards build --dev` points hooks and the MCP server at this repo's `hooks/` and `runtime/`, so edits there apply on the next session. Rebuild only after changing `core/` or the build macros. See `docs/dev-install.md`.

## Architecture notes

**Agent taxonomy** (from `agent.yaml` `role`): orchestrator (`syn`), specialists (`data-analyst`, `data-scientist`, `ml-engineer`, `ai-engineer`, `data-engineer`, `data-modeller`, `analytics-engineer`, `applied-ml-scientist`, `deep-learning-engineer`, `bi-engineer`, `mlops-engineer`), reviewers (`researcher`, `statistician`, `academic`, `backend-engineer`, `frontend-engineer`, `gambini`).

**Activation modes** (ADR 0002, 0009, 0013; `docs/activation.md`, `docs/delegation.md`): `switch` (the main thread becomes the agent via the `activate` tool; `return` pops back), `consult` (a one-shot read-only subagent returning a verdict; a reviewer's general subagent can act as a review lead that spawns verifier subagents one level down), `fan-out` (parallel workers over leased slices, or review leases for verified review), and delegated build (worker subagents execute a task list under a gate). The set an agent supports is in its `agent.yaml`. Every spec's plan gate (not update, iterate, Fixer, clean or polish plans), and PM mode Phases 1 and 2, runs the final spec review (`core/protocols/spec_review.md`): a fresh implementation reviewer (APPROVED required) and Gambini (advisory, every point answered) check the same revision in parallel; Epic Planning runs the critic alone.

**Statistical review and sources**: the Statistician owns all statistical review, method and conclusion, once or (heavy or complicated claims) twice independently (`core/protocols/stats_review_routing.md`). The Researcher finds and checks outside sources, on demand, through its `find` and `check` entries, and returns evidence with no verdict (`core/protocols/source_evidence.md`). In the main session its Write mode (`core/agents/researcher/modes/write.md`) produces research reports; Syn routes such requests to it. Specs, new ideas included, belong to the shard that would build them.

**Gates are tool calls** (ADR 0008; `docs/gates.md`): the agent calls `gate_request`; the runtime records it and the PreToolUse hook blocks writes while a gate is pending. Confirmation uses three tiers (1 elicitation form, opt-in via `gates.form: true`; 2 host permission prompt via `gate_advance`; 3 verbatim chat reply via `gate_confirm`, the default), and `gates.policy` in `shards.config.yaml` (`advisory` (default), `strict`, `phase` or `plan`) controls how often gates ask: under `advisory` phase and checkpoint gates are recorded as notices and the agent continues, while execute, final, plan-approval and `requires_human` gates still wait for a human; no text fences are involved. ADR 0011: a pending gate blocks subagents without a fan-out lease. Tools: `gate_request`, `gate_advance`, `gate_confirm`, `gate_force_close`, `gate_suspend`, `gate_resume`, `gates_open`, `load_phase`. Each phase file is served only after the previous gate is confirmed.

**Jobs and bindings** (`docs/config.md`): `shards.config.yaml` maps six jobs (record, tasks, knowledge, review, artifacts, presentation) to bindings. The agent calls the host's own MCP tools; the runtime never holds third-party credentials (ADR 0004). Jira issue intake and epic orchestration use the host’s Atlassian connection.

**Sessions** (`docs/sessions.md`): state under `.shards/state/`; `shards sessions list|show|resume|end` and the `resume`/`end` skills.

**Build targets** (`docs/release.md`): `claude` (plugin), `codex` (plugin + `shards install --codex`; verified on Codex 0.169.0, see `docs/compat.md`), `skills` (generic Agent Skills); `shards install --project/--permissions/--claude-md/--agents-md` for project-level opt-ins.

**No model names in `core/`** (ADR 0007): use tiers; `npm run lint:models` enforces it. **No host-specific coupling in `core/`** (ratchet at 0).

## Editing workflow

- **Agent persona, Phase 0, rules:** `core/agents/<id>/AGENT.md`. Metadata and activation: `agent.yaml` (validated by `core/schema/agent.schema.json` and `scripts/validate-agents.js`).
- **Phases:** `core/agents/<id>/phases*/phase-<N>.md`. Update `index.md` and the "When this gate is confirmed" (or "confirmed or recorded", for a gate that can come back as an advisory notice) pointers if you add or remove a phase. Gate ids follow `<agent>-phase-<N>`.
- **Worker entries:** edit the shared `core/modes/worker.md` for every worker, or an agent's `worker_rules` in `agent.yaml` for its specialist rules. Never add a per-agent `modes/worker.md`: the build rejects it.
- **Lead entries:** edit the shared `core/modes/lead.md` for every build specialist's PM workstream lead workflow; a specialist sets `lead_entry: modes/lead.md` and `lead_build_phase` (the phase file whose Component specifications the lead reads) in `agent.yaml`. Never add a per-agent `modes/lead.md`: the build rejects it. Backend and Front-end Engineers keep their own `modes/build.md` (`lead_entry: modes/build.md`).
- **Review and advise entries:** edit the shared `core/modes/review.md` / `core/modes/advise.md` for the skeleton, or a specialist's `review_checklist.md` / `advise_focus.md` for its domain content (checklist, scope questions, evidence, consultation, rules). Never add a per-agent `modes/review.md` or `modes/advise.md` unless the agent sets `review_mode: custom` / `advise_mode: custom` in `agent.yaml` (backend-engineer, frontend-engineer, statistician); the build rejects it otherwise.
- **Shared protocols:** `core/protocols/`. **Templates:** `core/templates/`.
- **Runtime behaviour:** `runtime/` plus its doc in `docs/`. If `runtime/` gains a `require` that reaches outside it, update `scripts/stage-runtime-package.js`, `MCP_FILES` in `build/package.js` and the allowed/required lists (`KINDS`) in `scripts/pack-check.js` (see `docs/release.md`).
- **Developer Guide:** edit pages under `src/docs/`; if you add or remove a page, update `src/docs/manifest.json` (every page must be listed there and linked).
- Never hand-edit generated output (`adapters/`, `plugins/`).
- Before finishing: `npm test`, `npm run build:all`, `npm run coupling:ratchet`, `npm run core:size`, `npm run lint:models`, `npm run lint:verdicts`.

## Legacy (v1) remnants

Kept for migration and compatibility; do not extend: `tools/install.js` (v1 installer), `src/commands/` (v1 slash commands) and `docs/history/` (repo only, not packed). Packed legacy bins: `tools/shards-gates.js`, `tools/shards-sessions.js`. `tools/shards-ui.js` is deleted; the UI moved to Studio. `shards migrate` is the supported path off v1 (`cli/commands/migrate.js`, `migrate-legacy.js`, `tools/legacy-layout.js`).
