# DIVERGE Protocol — Time-Travel Branching

`<project_dir>` below is the agent's `output_dir` (`shards/<project>/`, `shards/<project>/mlops/`, or the legacy project folder when resuming).

This protocol governs parallel experimentation in Shards. It is referenced by
DIVERGE-capable specialists during planning phases when multiple viable approaches
are identified.

---

## A. When to Propose DIVERGE

DIVERGE is appropriate when ALL of the following are true:

1. You are in an **allowed phase**:
   - (a) A **planning phase** (methodology, architecture, or model design), or
   - (b) The **start of an `[AR]` (Autonomous Research) session** — specifically before the Phase 1 research-brief gate, per `autonomous_research.md` Section H. DIVERGE inside an already-executing AR loop is forbidden; only at AR session start.
2. You have identified **2-3 mutually exclusive approaches** that are genuinely viable.
3. **No single approach is clearly superior.** If one approach dominates on every dimension (accuracy, complexity, interpretability, cost), just pick it. DIVERGE is for genuine uncertainty.
4. The approaches are **fundamentally different** — different model families, different analytical methodologies, different architectural paradigms. Not minor hyperparameter variations (that is Experiment Mode or the inner AR loop).

**Do NOT propose DIVERGE when:**
- One approach is clearly better — just pick it
- The difference is a tuning choice (learning rate, regularization) — use Experiment Mode or let AR's own loop explore it
- The user has already expressed a strong preference for one approach
- The project is in an execution phase **other than** the allowed AR-session start — DIVERGE is never mid-loop

Gate ids for planning-phase and AR-start DIVERGE differ; see Section B.

---

## B. DIVERGE Proposal Gate

Present the fork to the user. Do not spawn any branches until the user explicitly confirms.

**Proposal format:**

```
**DIVERGE PROPOSED — Time-Travel Fork**

I've identified [N] viable but mutually exclusive approaches for this project.
Rather than committing to one and hoping it works, I can run them in parallel
as isolated branches, then compare results side by side.

| Branch | Approach | Rationale | Risk |
|--------|----------|-----------|------|
| `<branch-slug-1>` | <approach summary> | <why this is viable> | <Low/Med/High> |
| `<branch-slug-2>` | <approach summary> | <why this is viable> | <Low/Med/High> |

**What this means:** Each branch runs autonomously in its own directory,
produces artifacts and a branch report, then Syn compares them as an arbiter
so you can pick the winner.

**Proceed with DIVERGE, or pick one approach and go straight?**
```

**Branch slug rules:** lowercase, hyphenated, descriptive. Examples: `xgboost-raw-features`, `linear-pca-transformed`, `transformer-architecture`, `rule-based-baseline`.

**Gate to emit:**

- **Planning-phase DIVERGE:** emit with ID
  `diverge-phase-<N>`, where `<N>` is the fork-point phase number (the phase whose gate you are at). The phase number keeps the ID unique when a project forks more than once.
- **AR-session-start DIVERGE:** emit with ID
  `diverge-ar-<project>` (substitute
  the project slug). This is required to avoid collision with planning-phase
  IDs when both DIVERGE forms occur in the same project's state file.

Then call `gate_request(kind=phase)` with the proposal above as the `summary`, STOP and wait for the user. Never confirm the gate yourself.

The user must explicitly confirm DIVERGE. If they pick a single approach, proceed with the standard phased workflow — no fork. If they confirm DIVERGE, continue to Section C.

---

## C. Branch Directory Setup

For each confirmed branch, create the directory:

```
<project_dir>/.shards/branches/<branch-slug>/
```

Branches do NOT get their own `project-specs.md`. They produce a `branch-report.md` instead. The main `project-specs.md` remains the single source of truth for the project.

---

## D. Document DIVERGE to project-specs.md

Before spawning any branch subagents, append the following to the main `project-specs.md`:

```markdown
---

## DIVERGE: Time-Travel Fork

- **Specialist:** <agent name>
- **Fork point:** After Phase <N>
- **Trigger:** <why you proposed forking — what made the approaches equally viable>
- **Branches:**
  - `<branch-slug-1>`: <approach summary>
  - `<branch-slug-2>`: <approach summary>
- **Branch directories:**
  - `<project_dir>/.shards/branches/<branch-slug-1>/`
  - `<project_dir>/.shards/branches/<branch-slug-2>/`
- **Status:** Spawning
```

---

## E. Branch Subagent Calls

Spawn one subagent per branch. **All branch subagents must be called in parallel** — do not run them sequentially. (The one exception is a host that cannot spawn subagents; see the end of "Concurrent git strategy" below.)

**AR fan-out** does not use this section's fan-out workers: it launches one AR branch lead per approach family (`autonomous_research.md` Section H.3). The slug and specialist-type rules below still apply.

**Specialist type across branches:**
- A fork initiated by a specialist typically spawns branches of the same specialist type (a data-scientist fork spawns data-scientist branches).
- **AR fan-out explicitly allows multiple branches of the same specialist type**, each constrained to a different approach family. Example slugs for an ML Engineer AR fan-out: `ml-xgboost`, `ml-neural-net`, `ml-linear-baseline`. The same agent repeats across the parallel branch calls — that is expected and correct.
- A Syn-initiated fork may mix specialist types across branches (e.g., one `ml-engineer` branch + one `ai-engineer` branch, each with its own approach). Arbitration (Section F) handles mixed-type comparison by reading `branch-report.md` files regardless of which specialist produced them.

**Branch slug conventions:**
- Lowercase, hyphenated, descriptive.
- AR fan-out slugs should reflect the approach family, not the specialist type (since multiple branches share the specialist). Examples: `xgboost-raw-features`, `transformer-architecture`, `rule-based-baseline`, `ml-linear-baseline`, `ml-neural-net`.

Fan out one worker per slice (shown for `ml-engineer`; use the specialist that owns the slices and name the slices accordingly):

Fan out to `ml-engineer` workers (slices: branch_a,branch_b). Precondition (ADR 0011): `mcp__plugin_shards_shards__fanout_start` is refused while a gate is pending or suspended, so confirm or close the open gate first; if it is refused, resolve that gate (confirm it, or `mcp__plugin_shards_shards__gate_force_close` / `mcp__plugin_shards_shards__gate_resume` as appropriate), then call it again. Call `mcp__plugin_shards_shards__fanout_start`(agent="ml-engineer", slices=[{id, paths, acceptance}, ...]) with one object per slice (branch_a,branch_b): `id` is the slice name, `paths` the non-overlapping paths that slice owns, `acceptance` its done check. It returns a lease and one contract card per slice. Then launch one `ml-engineer-worker` subagent per slice in a single message, giving each worker its own contract card. Each worker starts with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/worker.md first" plus its card, calls `mcp__plugin_shards_shards__fanout_claim`(lease_id, slice_id) first, writes only inside its owned_paths and returns verdict JSON. Workers hold no gates, do not change the plan and do not delegate. When all workers return, call `mcp__plugin_shards_shards__fanout_collect`(lease_id, results) with one result per slice, then verify the merged result before continuing.

Per-slice task: Time-Travel branch: <branch-slug>

Brief for each worker (fill the angle-bracket fields):

````
You are in BRANCH MODE — an isolated Time-Travel branch execution.

**Branch name:** <branch-slug>
**Branch directory:** <project_dir>/.shards/branches/<branch-slug>/
**Approach to execute:** <detailed description of the specific approach this branch must implement>

## Project Context (from completed planning phases)

<Insert the full text of all completed phase sections from project-specs.md here,
verbatim — every phase from Phase 0 through Phase N (the fork point). Include
documented decisions, reviewer verdicts, and data discovery findings. Do NOT
include the DIVERGE section itself or any brainstorm transcripts.>

## Your Task

Execute the approach described above through a condensed autonomous workflow.
You are autonomous within this branch — no user gates, no phase-by-phase
confirmation. Work efficiently and produce results.

1. **Implement** — write all code, queries, configs, and notebooks to the branch
   directory. Do NOT write to the main project directory or any other branch's
   directory.
2. **Evaluate** — run training, evaluation, or analysis and collect metrics.
   Use the best proxy available for the primary success metric.
3. **Write branch-report.md** — produce `<branch_dir>/branch-report.md` using
   the template below. This is the artifact Syn will read during arbitration.
4. **Return the verdict JSON** — your return value must follow the fan-out
   contract in `protocols/worker_contract.md` ("Fan-out workers"), not the report.

## Branch Report Template

Write the report using Copy and fill in the template ${CLAUDE_PLUGIN_ROOT}/content/templates/branch-report.md. Keep every section; the
arbiter parses them. Add one Metrics row per secondary metric.
````

After spawning all branch subagents, wait for all of them to complete before proceeding.

### Concurrent git strategy for parallel branches

Shards never switches branches (ADR 0005), and parallel branches share one
working tree, so concurrent `git checkout` or index writes would clobber each
other. Parallel branches therefore isolate by **directory**, not by git ref.

**Each branch MUST select one strategy at spawn time** and record it in
`results.json.branchContext.gitStrategy`. The initiating specialist must name
the chosen strategy in each branch's prompt.

- **`branch-dir` (default):** the branch writes only inside its own directory
  `<project_dir>/.shards/branches/<branch-slug>/` (or its leased slice paths)
  and makes **no git commits, tags or branch switches**. Lineage lives in the
  per-iteration markdown and `results.json`. The solo-AR Section B checkpoint
  calls are skipped inside a branch. Promotion (Section G) copies the winner's
  files into the main project directory, and the runtime commits them at the
  next confirmed gate under `git.commit` and `git.denylist`.

- **`worktree` (opt-in only):** only if the user explicitly asks for it at the
  DIVERGE proposal gate, each branch gets its own `git worktree` under
  `<project_dir>/.shards/branches/<branch-slug>/worktree/` and commits there,
  honouring `git.commit` and `git.denylist`. Tags are namespaced
  `research/<project>/<branch-slug>/<N>-<name>`. Never the default, and the
  agent never checks out a branch in the main working tree.

- **`no-vcs`:** same file layout as `branch-dir`, stated explicitly for when git
  is unavailable or `git.commit` is `false`. No checkpoint calls at all.

The chosen strategy is included in each branch's prompt above. Planning-phase
DIVERGE with parallel implementation work should also pick a strategy
explicitly.

**AR fan-out does not use these strategies.** Its branches are AR branch leads
(not fan-out workers), each in a runtime-owned git worktree under
`.shards/worktrees/<run-id>/<branch-slug>` with its own research ref; see
`autonomous_research.md` Sections H.3 and H.5. `no-vcs` is its fallback only for a project with no git repository, and only after the user accepts that reverts are not git-backed (`autonomous_research.md` Section H.5).

Solo (non-fanned-out) AR uses the main working tree directly. If the host cannot spawn subagents, branches run one at a time in the main session; this is the only exception to parallel spawning, and each branch still writes only inside its own branch directory.

---

## F. Post-Branch Convergence

After ALL branch subagents have completed:

1. Update the DIVERGE section in `project-specs.md`:
   ```markdown
   - **Status:** Converged — awaiting arbiter
   ```

2. Call Syn in Arbiter Mode:

Consult `syn` (entry `arbiter`): run the `syn-arbiter` subagent by name. Start its prompt with "Entry arbiter: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/arbiter.md first". Task: ARBITER MODE: Time-Travel branch comparison. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
ARBITER MODE

Compare the following Time-Travel branches for project: <project_name>

**Project specs:** <path to project-specs.md>
**Branch reports:**
- `<project_dir>/.shards/branches/<branch-slug-1>/branch-report.md`
- `<project_dir>/.shards/branches/<branch-slug-2>/branch-report.md`

Read all branch reports and the project-specs.md, then follow your Arbiter Mode
instructions to produce a leaderboard and comparison.
```

For an AR fan-out, replace **Branch reports** with `**AR run:** <run-id>` and
the branch refs (`refs/shards/research/<project>/<run-id>/<branch-slug>`, from
`ar_status({run_id})`); the arbiter compares refs and trailers, not prose
(`autonomous_research.md` Section H.9).

3. Write the leaderboard Syn returned to `<project_dir>/.shards/branches/leaderboard.md` (AR fan-out: `<project_dir>/experiments/branches/leaderboard.md`), then present it and Syn's recommendation to the user.

4. Ask the user to select the winning branch:
   ```
   **Time-Travel complete.** Syn has compared the branches.

   <present leaderboard summary>

   Which branch do you want to promote? Or would you like to:
   (a) Pick a winner and continue
   (b) Run additional branches
   (c) Abandon the fork and pick a different approach entirely
   ```

**Gate to emit (convergence/arbitration):**

- **Planning-phase DIVERGE:** emit with ID
  `diverge-phase-<N>-converge`, using the same `<N>` as the proposal gate.
- **AR-session-start DIVERGE:** emit with ID
  `diverge-ar-<project>-converge` to
  avoid collision with the planning-phase convergence ID.

Then call `gate_request(kind=final)` with the selection prompt above as the `summary`, STOP and wait for the user.

Wait for user to select a winner before proceeding.

---

## G. Promotion Protocol

When the user selects a winning branch:

1. **Handle the git strategy** recorded in the winning branch's
   `results.json.branchContext.gitStrategy`:
   - **`branch-dir` / `no-vcs`:** nothing to merge. Step 2 copies the files.
     The agent runs no `git commit`; the runtime commits the promoted files at
     the convergence gate when `git.commit` is enabled, excluding denylisted
     files. Mention any excluded file in the gate summary.
   - **`worktree`:** copy the winner's files from its worktree (step 2) rather
     than merging refs. Losing worktrees and their refs remain for reference.
     **Do NOT remove them** without explicit user confirmation.
   - **AR fan-out:** promote per `autonomous_research.md` Section H.11 (apply
     the winner's kept diff from its research ref; no ref merge, no branch
     switch); steps 2 to 4 apply to its records under
     `<project_dir>/experiments/branches/<winning-branch>/`.

2. **Copy artifacts** from `<project_dir>/.shards/branches/<winning-branch>/` to the
   appropriate locations. Deliverable files go to the confirmed
   `## Placement` targets (re-pass them as `targets` on the convergence gate); bookkeeping
   and `experiments/` records stay in the project folder. For AR fan-out, copy the
   winner's records from `<project_dir>/experiments/branches/<winning-branch>/`
   (brief, results.json, iteration files, history_summary.md) to
   `<project_dir>/experiments/`.

3. **Do NOT copy `branch-report.md`** to the main directory — it stays in the branch
   directory as historical record.

4. **Preserve all branch directories** — do not delete losing branches. They remain
   in `<project_dir>/.shards/branches/` for future reference.

5. **Document CONVERGE** in `project-specs.md`:

```markdown
---

## CONVERGE: Time-Travel Resolution

- **Winner:** `<winning-branch-slug>`
- **Approach:** <winning approach summary>
- **Key metrics:**
  | Metric | Value |
  |--------|-------|
  | <primary metric> | <value> |
- **Runners-up:**
  - `<branch-slug>`: <approach> — <primary metric value> — <one-line why not chosen>
- **Arbiter leaderboard:** `<project_dir>/.shards/branches/leaderboard.md` (AR fan-out: `<project_dir>/experiments/branches/leaderboard.md`)
- **Artifacts promoted to:** <main project directory paths>
- **Date:** <date>
```

6. **Update DIVERGE status:**
   ```markdown
   - **Status:** Resolved — winner: `<winning-branch-slug>`
   ```

7. **Resume normal workflow** at the phase after the fork point. The winning branch's
   artifacts are now in place as if they had been produced by the standard phased
   workflow. Continue with remaining phases (output format, review, handoff, etc.)
   using the promoted artifacts.

   For AR fan-out specifically, the parent specialist continues at AR Phase 3
   (see `autonomous_research.md` Section I) and proposes knowledge write-backs (Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md §4) at that
   point (not during the branch loops — see Section H.10 of that protocol).
