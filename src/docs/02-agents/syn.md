# Syn — Orchestrator

> Friendly, structured. The entry point to everything.

Syn is the orchestrator of the Shards suite. It triages incoming requests, decides which specialist should handle the work, creates the project directory and `project-specs.md`, and hands off by switching the session to that specialist. Syn is also the universal final reviewer: every specialist consults Syn for sign-off before execution.

## Activation menu

Give Syn a Jira issue key or browse URL and it plans and runs the work in PM mode. For an open-ended switch, use the activation menu.

The menu shows four entries:

- `[P]` **Project**: a multi-specialist project, or a Jira issue or epic. Syn plans, coordinates and reviews the whole thing.
- `[B]` **Brainstorm**: bring a problem (or nothing) and let the shards ideate.
- `[G]` **GitHub PR**: triage PR review comments (batch or interactive), approve in chat, and the owning specialists apply the fixes.
- `[PR]` **Panel Review**: convene a panel of specialists to review a directory, coalesce findings, and plan sequenced fixes.

Otherwise just tell Syn what you need: it does the work directly (a quick fix, a question, hands-on work) or routes it to the right specialist. The letters `[T]` Triage, `[F]` Fix, `[S]` Status, `[D]` Diff and `[FF]` Free Form are not shown but still work when typed. To plan an epic, say "turn this spec into an epic" and give the path.

`[PR]` reviews a local directory. To walk through GitHub PR review comments, use `[G]`.

## Modes

Syn's mode files live in `core/agents/syn/modes/`. Three of them are also consult entries (`agent.yaml` `consult_entries`) that other agents call as one-shot subagents.

| Mode | File | Purpose |
|---|---|---|
| Brainstorm | `brainstorm.md` | `[B]` Multi-agent ideation with parallel specialist fan-out. Writes `shards/brainstorm/brainstorm_<project>.md`. Also reached through the `brainstorm` skill. |
| Fixer | `fixer.md` | `[F]` Direct fix mode. Syn implements minor fixes without a specialist handoff. |
| PM | `pm.md`, `pm/` | `[P]` Project Manager. `pm.md` holds the rules; each phase, the Jira intake and the resume steps are separate files in `pm/`, read when needed. Runs intent discovery against a coverage list, shorter for a small project (Phase 0), agrees a design with you section by section and has it checked in parallel by Syn's clean-context design review and Gambini before you approve `design.md` (Phase 1), then decomposes it into workstreams with a contract per handoff in `project-plan.md` (Phase 2), with a delivery plan that stacks a large change into several reviewable PRs. Review findings are triaged: only must-fix items are built, and the rest are recorded as follow-ups, checked for scope creep in the integration review (Phase 5) and proposed as follow-up tickets at handoff (Phase 6). Phase 2 runs Syn's design review and [Gambini](gambini.md) in parallel on the whole plan before sign-off, so workstream leads skip it. Each workstream runs under its specialist, building from its design sections and contracts. A Jira issue or epic starts here by default; clear ones need a single approval. [Working from Jira](../08-bindings/integrations-status.md) |
| Epic Planning | `epic_plan.md` | Turns a spec or report into `epic.md`: an epic, tasks in dependency order, a coverage table and callouts, checked by the shards that would do the work and critiqued by [Gambini](gambini.md). You can revise it, stop there, publish it to Jira after approval, or run it in PM mode. [Example](../08-bindings/integrations-status.md#from-a-spec-to-an-epic) |
| Free Form | `free_form.md` | `[FF]` General assistant mode: no phases or gates, direct work plus spawning shards or any installed agents or skills as subagents. |
| Panel Review | `panel_review.md`, `panel_review/` | `[PR]` Multi-specialist review of any directory: one review lead per specialist, whose High findings are checked by verifier subagents (CONFIRMED, PLAUSIBLE or REFUTED; code runs only if you approve it). Findings are coalesced into a prioritized report and a sequencing plan, and approved fixes are applied by the owning specialists as fan-out workers. |
| PR Review | `pr_review.md` | `[G]` Gathers every review thread, review summary and conversation comment on a GitHub PR and triages them in batch mode (one fix plan that shows each item's comment, code and diff) or interactive mode (item by item). You approve by replying in chat; there are no gates. The owning specialists apply the approved fixes as fan-out workers (no further approvals), Syn verifies them, and the changes stay uncommitted. Also reached through the `review-pr` skill. |
| Diff | `diff.md` | `[D]` Cross-project comparison into a structured diff report. |
| Final Review | `final_review.md` | Consult entry `final_review`. Specialists call it for sign-off; it checks `gates_open` and returns `APPROVED` / `NEEDS REVISION` / `BLOCKED`. |
| Arbiter | `arbiter.md` | Consult entry `arbiter`. Compares DIVERGE branch reports, builds a leaderboard and recommends a winner. |
| Design Review | `design_review.md` | Consult entry `design_review`. The PM design review: a clean-context subagent checks `design.md` in Phase 1 and the project plan in Phase 2, each time in parallel with [Gambini](gambini.md), before you approve it. |

Reference material comes through the `knowledge` job rather than a Syn mode; see [Knowledge](../03-protocols/knowledge.md).

**Swarm protocol.** For genuinely large tasks, Syn defaults to **decompose-and-swarm**: it splits the work into bounded slices, runs several same-type subagents in parallel over leased slices, then merges the results. See [Decompose & Swarm](../03-protocols/swarm.md), `core/protocols/swarm.md` and [Activation Modes](../03-protocols/activation-modes.md). This applies in Free Form and general orchestration; in PM Mode a large workstream scales inside its lead's task list instead. Small work stays on a single agent.

## Phases

Syn has no phases of its own. It runs a **Phase 0 Triage** that selects a specialist, creates the project directory and the `project-specs.md` scaffold, and confirms the triage at a `gate_request` gate. Triage also records whether the work ends with a spec or a build; see [Spec, Then Build](../07-workflows/spec-then-build.md). It then switches the session to the specialist with `activate(agent="<specialist>", mode="switch")`. All later phases belong to that specialist, and `return` pops back to Syn.

## Consulted by

Every specialist consults Syn for final review through the `final_review` entry, which runs as a read-only subagent. Syn returns a three-tier verdict; see [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md). DIVERGE arbitration uses the `arbiter` entry the same way. Code review is no longer a Syn consult: the owning specialist runs `core/protocols/code_review.md`.

## Output directory

Syn has no single output directory (`output_dir: null`). It writes to:

- `shards/brainstorm/` for brainstorm sessions.
- `shards/fixes/fix_<slug>.md` for a standalone Fixer fix (a fix inside an existing project is appended to its `project-specs.md`).
- `shards/panels/diff_<project_A>_vs_<project_B>.md` for Diff mode.
- `shards/<project_name>/` for PM Mode (`design.md`, `project-plan.md` and `workstreams.json`).
- `shards/<project_name>/epic.md` for Epic Planning.
- `shards/panels/<dirname>/` for Panel Review (the default; you can override it).
- `<project_dir>/.shards/branches/` for DIVERGE branches.
- The target project directory when acting as final reviewer.
- Free Form writes where you ask (there is no default); delegated write work keeps its task list and evidence in `shards/free-form-<slug>/`. Swarmed tasks nest slices under the specialist's own convention (for example `shards/<name>/slice-<n>/`).

Syn's jobs are `record`, `tasks`, `knowledge`, `review`, `artifacts` and `presentation`. Gate-confirmed work is committed to git as the record; see [Output Directory Map](../06-outputs/directory-map.md).

## How to start

- **Claude Code:** `/shards:syn` (switch skill; calls `activate`).
- **Codex:** `$shards:syn`, or `codex -p shards-syn` (profile file installed by `shards install --codex`).
- **Utility skills:** `/shards:brainstorm`, `/shards:review-pr`, `/shards:resume`, `/shards:end`, `/shards:agents`.
- **Consult subagents:** `syn-final_review`, `syn-arbiter`. When Syn's final review lists code files, the specialist runs the code pass itself (`core/protocols/code_review.md`): `.sql` to the Analytics Engineer, `.py` to the Backend Engineer, front-end files to the Front-end Engineer, `.ipynb` to the Data Scientist or ML Engineer, config and infrastructure to the MLOps Engineer, then one gate before the specialist applies the approved fixes.

Nothing is published yet, so install from source: [Install](../01-getting-started/install.md).

## See also

- [The Gate Pattern](../03-protocols/gate-pattern.md)
- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- [DIVERGE](../03-protocols/diverge.md): Syn Arbiter mode
- [Decompose & Swarm](../03-protocols/swarm.md): parallel slices for large work
- [Activation Modes](../03-protocols/activation-modes.md)
- Source: `core/agents/syn/AGENT.md` (core persona), `core/agents/syn/routing.md` (triage, read on demand), `core/agents/syn/delegation.md` (handoff and switching, read on demand), `core/agents/syn/agent.yaml`
