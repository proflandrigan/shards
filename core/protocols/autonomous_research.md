---
name: autonomous-research-protocol
description: >
  The loop behind the shared iterate mode (modes/iterate.md): change one thing,
  score it on the pinned eval, keep it or revert it, journal it. Attended style
  (an approved plan of iterations) and unattended style (adaptive hypotheses,
  budget-bounded) share it. The runtime (ar_start, ar_iterate, ar_defer,
  ar_status, ar_end) enforces the mechanics; this file holds the judgment rules.
  Fan-out lives in ar_fanout.md.
type: reference
---

# Autonomous Research (AR) Protocol

`<project_dir>` below is the agent's `output_dir` (`shards/<project>/`, `shards/<project>/mlops/`, or the legacy project folder when resuming). `experiments/` means `<project_dir>/experiments/`.

This protocol runs Phase 2 of the iterate mode, in either style:

- **Attended** (typed `[EX]`, or chosen at Phase 0): the user approves a short plan of iterations (default 3) at Phase 1; the loop runs them in order, consults the reviewer on every iteration, and stops on the agreed stopping rule. Decisions that need a human block.
- **Unattended** (typed `[AR]`, or chosen at Phase 0): the loop generates hypotheses adaptively within a budget, consults the reviewer on a cadence, and defers decisions that need a human (§B.14). Presets: `interactive`, `overnight`, `custom` (§A.2).

Both styles run on the same runtime tools and write the same records.

---

## The runtime enforces the mechanics

When the Shards runtime offers `ar_start`, `ar_iterate`, `ar_defer`, `ar_status` and `ar_end`, use them. **Do not run the eval yourself, do not self-report a metric, and do not use git to keep, revert or checkpoint** during the loop (after `ar_end`, §B.14 says how a Phase 3 rejection is undone). The runtime's numbers are the record, and `experiments/results.json` is a derived view of the research ref: copy what the tools return.

| Rule | Enforced by |
|------|-------------|
| Immutable paths and the eval command are hash-pinned; a change is `tamper` (RED, revert, halt) | `ar_start` pins, `ar_iterate` checks |
| Write scope: only the mutable paths are writable while the run is active | `ar_start` opens the AR lease; the PreToolUse hook blocks other writes |
| Dirty mutable scope refused at start; the user's own dirty files are never touched | `ar_start` (`preLoopDirty`) |
| Noise floor: `epsilon_abs = max(epsilon% × |baseline|, 2σ)` over `repeats` baseline runs | `ar_start` |
| GREEN / YELLOW / RED against the comparison reference; a YELLOW is kept only with a net LOC delta below 0; three kept YELLOWs re-baseline | `ar_iterate` |
| File-scoped revert to the last kept state, loop-created files deleted, revert commit | `ar_iterate` |
| Proxy runs by default, full eval every `full_every`; a full eval that does not confirm the proxy-kept chain unwinds it (§C.6) | `ar_iterate` |
| Every iteration, kept or not, journaled on `refs/shards/research/<project>/<run>` with `AR-*` trailers | `ar_iterate` |
| Iteration budget, wall clock (`budget.minutes`), per-eval timeout, three crashes (`error-limit`) or timeouts (`timeout-limit`), plateau, diminishing returns | `ar_iterate` returns `converged` and `stop_reason` |
| Fixed compute budget: `SHARDS_AR_COMPUTE_BUDGET_S` passed to every eval; kill timeout derived from it (§G.10) | `ar_start` `eval.fixed_budget_s` |
| Sealed holdout scored once at start and once at the end, never returned before (§G.11) | `ar_start`, `ar_end` |
| Resume after a context loss: the run is rebuilt from the ref and the lease reopened | `ar_status(resume=true)` |
| Decisions that need a human, recorded without blocking | `ar_defer` (§B.14) |

What stays with you: the hypotheses, the scope you declare, the reviewer consults, the metric floor (E.6), consecutive failures (E.5), user and reviewer stops, the records, and the Phase 3 summary.

**Without the runtime** (a host with no Shards MCP server, or a project the "Git" rule below sends here) the unattended style is not available. An attended run may continue on the **record-only path**: run the eval yourself, write the same records with `evalType` and the commands you ran, and say in every record that the numbers are self-reported. Where Section B or E says `ar_end(reason)`, write the reason to `results.json.convergence` instead. There is no sealed holdout on this path: say so at Phase 0 and in the summary. You then do by hand what the table above assigns to the runtime:

1. **Kept state lives in snapshots, not commits.** Make no commits, tags or checkpoints during the loop, whatever the versioning mode. Kept changes stay in the working tree until the Phase 3 gate; with git and `git.commit` enabled that gate commits the adopted ones, otherwise they stay uncommitted for the user.
2. **Before iteration 1.** With git, record every path `git status --porcelain --untracked-files=all` lists as `results.json.preLoopDirty`: the user's own work, which no revert may touch; if any is inside the mutable scope, ask the user to commit or stash it first. Without git it is empty. Set `comparisonReference` to the baseline, `consecutiveYellowKept` and `consecutiveRegressions` to 0; run the baseline `repeats` times and set `epsilon_abs` by the noise-floor rule above. Use a full eval every iteration (no proxy).
3. **Each iteration N.** Create its `results.json` entry first, with the three values above as `startState`. Paths below are relative to the repository root (the working directory without git). Before editing a file, copy it to `experiments/snapshots/<N>/<path>` and add the path to the entry's `snapshotFiles`; add every file you create to `createdFiles`, as you go. Then classify by Section C. A crash or timeout counts as RED; three in a row stop the run at once, without the E.5 reviewer consult (`timeout-limit` if all three timed out, otherwise `error-limit`).
4. **Keep.** GREEN: set `comparisonReference` to its value; reset both counters. Kept YELLOW: reset `consecutiveRegressions` and add one to `consecutiveYellowKept`; at three, set `comparisonReference` to this iteration's value and reset it.
5. **Revert** (RED, or a YELLOW not kept): restore iteration N's `snapshotFiles`, delete its `createdFiles` (never a `preLoopDirty` path) and set its `reverted: true`. A RED adds one to `consecutiveRegressions`; a reverted YELLOW resets it. Never `git checkout`, `git reset --hard`, `git clean`, switch branches or force-push.
6. **Retro-revert to M** (C.4, after the user confirms): for each kept iteration from N down to M, in that order, skipping those already `reverted: true` (`retroInvalidated` alone does not mean undone), restore its `snapshotFiles`, delete its `createdFiles`, and set `reverted: true` and `retroInvalidated: true`. Then restore the three values from iteration M's `startState`. If the user declines the C.4 gate, clear M's `retroInvalidated`.
7. **Phase 3 rejection.** Undoing a kept iteration also undoes every kept iteration after it, so say so at the gate and let the user choose. Before undoing, copy the current state of every affected file to `experiments/snapshots/final/` so the later iterations' work can be recovered; then undo newest-first as in step 6, without marking `retroInvalidated`, and recompute the final metric and net delta in `results.json` (I.1) as self-reported.

**Git.** The runtime needs a git repository, and `git.commit` enabled to commit adopted changes at Phase 3. If the repo has git but `git.commit` is `false`, ask the user to enable it or run attended on the record-only path. A project with no git at all runs attended only, record-only, after the user accepts that iterations cannot be reverted through git; record that acceptance in the brief's Constraints.

---

## Section A — Brief and setup

### A.1 Prior knowledge

Before writing the brief, follow {{protocol sources}} (AR keywords: metric, domain, approach family):

{{knowledge.search query="<metric> <domain> <approach family>"}}

Surface prior runs on the same metric, data or model family (saturation points, known-leaky features, dead ends) next to the draft brief, and steer away from hypotheses already shown to fail.

### A.2 Presets

| Preset | Style | Budget | Reviewer cadence K | Full eval every M | Wall clock |
|--------|-------|--------|--------------------|-------------------|------------|
| `attended` | attended | the plan's length (default 3, at most 10) | 1 (every iteration) | 1 (full eval every iteration unless the user accepts a proxy) | optional |
| `interactive` | unattended | 10 | 3 | 5 | optional |
| `overnight` | unattended | 100 | 10 | 10 | required (minutes) |
| `custom` | either | user-set | user-set | user-set | user-set |

Presets are defaults; every parameter stays user-overridable. Other defaults: epsilon 1% of baseline, max consecutive regressions 3, plateau window W 5, diminishing-returns threshold 2 × `epsilon_abs` (the runtime default; a user-set threshold is `diminishing_returns_pct`, % of baseline), per-eval timeout 15 min for overnight. The overnight preset is driven by a shell loop (§G.9).

### A.3 The research brief

Write `experiments/research_brief.md` from {{template research-brief}}, filling every placeholder. It is the steering document: the user may edit it between iterations and you re-read it every iteration. Sections: **Objective**; **Primary metric** (name, direction, baseline and its source, optional target); **Constraints** (budget, per-iteration time limit, max consecutive regressions, metric floor, wall-clock minutes, optional advisory cost ceiling); **Evaluation** (full eval command; optional proxy and M; optional fixed compute budget); **Scope** (mutable and immutable lists: anything not listed as mutable is immutable; optional sealed holdout command and paths); **Preset** and **Style**; **Plan** (attended only: the approved iterations in order, each with hypothesis, intervention, risk, and the stopping rule: run all, or stop at the first that reaches the target); **Steering Notes** (empty, user-editable); **Research Log** (append-only, one line per iteration).

### A.4 results.json

Initialize `experiments/results.json` with `mode: "autonomous-research"`, `style`, `preset` and the fields the results schema defines. {{template ar-results.schema.json}}. Update `status` at each transition: `setup` after the brief, `running` with `currentExperiment: N` per iteration, `reviewing` during Phase 3, `complete` after it.

### A.5 Announce the behavioural exception

Before the Phase 1 gate, tell the user:

> "Facilitate, don't generate" is suspended for Phase 2. I will implement each iteration, the runtime scores it and keeps or reverts it, and I record the result. Phase 0, Phase 1 and Phase 3 stay gated, and you confirm the Phase 3 adoption gate yourself even on an unattended run. You can steer at any time by editing `experiments/research_brief.md`: I re-read it every iteration.

On an attended run, add: "I run the approved plan to its stopping rule without asking again."

### A.6 Unattended runs: the `plan` gate policy

{{protocol goal_mode}} The style is chosen at Phase 0. For an unattended run, present the plan and budget at the Phase 1 gate (primary metric, direction, target, iteration budget, wall-clock minutes, metric floor). The Phase 1 gate **is** the plan approval; never raise a second one.

- **Unattended:** request the Phase 1 gate with `plan_approval: "<run-id>"` (for example `<project>-ar-<UTC yyyymmddThhmm>`; letters, digits, `.`, `_`, `-`), then STOP and wait. Never confirm it yourself; relay the user's verbatim reply with `gate_confirm`, or let them answer `gate_advance`'s permission prompt.
- **Attended:** request the same gate without `plan_approval`.

Use the same run id for `plan_approval` and `ar_start`'s `run_id`: the runtime then sizes the plan's notice budget to the AR budget. A plan approval covers one run; a new run raises a new Phase 1 gate with a new run id.

Phase 2 never calls `gate_request` per iteration under any policy: per-iteration evidence is the `results.json` entry, the iteration file and the journal commit. The only gates inside Phase 2 are opted-in micro-gates (§B.12) and, on attended runs, the retro-revert confirmation (§C.4).

**The Phase 3 adoption gate always waits for a human** (`requires_human=true`), under every policy. If it ever comes back as "notice recorded", treat it as unconfirmed and wait for the user's explicit go-ahead.

---

## Section B — The loop

Start with `ar_start`: project dir, brief path, mutable and immutable lists, the eval spec (`command`, `metric_regex` or `json_path`, `direction`, `timeout_s`, `repeats`; optional `proxy`, `full_every`, `fixed_budget_s`), optional `holdout` and `holdout_paths`, the budget (`iterations`, `minutes`), `epsilon`, `convergence` (`plateau_window` W; `diminishing_returns_pct`, the minimum `bestSoFar` gain over the last 2W iterations in % of baseline, default 2 × `epsilon_abs`) and the run id. If it refuses a dirty mutable scope, ask the user to commit or stash. Then, for iteration N:

1. **B.1 Steering.** Re-read `research_brief.md`. Fold new Steering Notes into the next hypothesis. A `STOP`, `HALT` or `stop the loop` directive ends the loop now: `ar_end("user-interrupt")`, then Phase 3. A `PAUSE` ends it the same way, except on an unattended run where the user marked it "defer": then it is deferred (§B.14) and the loop continues.
2. **B.2 Windowed history.** For N ≤ 10 read all of `results.json`. For N > 10 read `experiments/history_summary.md` (iterations 1..S, S the largest multiple of 10 below N) plus the raw entries S+1..N-1. At N = 11, 21, 31 ... rewrite the summary to cover 1..N-1 (families tried, what worked, what didn't, the metric trajectory).
3. **B.3 Hypothesis.** One specific, testable change; never bundle. Attended: the next plan item (a reviewer redirect may replace it; record that). Unattended: synthesize from Steering Notes, recent results, reviewer redirects and the agent's hypothesis categories. Record `hypothesisSource`: `plan`, `adaptive`, `steering` or `reviewer-suggested`.
4. **B.4 Announce.** `[AR] Iteration N: <one-line hypothesis>`.
5. **B.5 Implement** inside the mutable scope only, minimal and isolated, no drive-by cleanups. Prefer `Edit` / `Write` / notebook edits over file-modifying shell commands, which the lease cannot pre-check.
6. **B.6 Score.** `ar_iterate(hypothesis, source)`, where `source` is `adaptive`, `steering` or `reviewer-suggested` (the runtime has no `plan` value: pass `steering` for a plan item, whose plan the user approved, and keep `plan` in the records); pass `full=true` to force a full eval (a proxy below the metric floor, or the last iteration, so no proxy-kept change reaches Phase 3 unverified: `ar_status` lists them as `proxy.unverified_kept`). Read `{decision, before, after, kept, unwound, converged, stop_reason, out_of_scope_dirty}`; the runtime has already kept or reverted and journaled. A non-empty `out_of_scope_dirty` lists files outside the mutable scope that changed during the run and are not the user's pre-loop work: the runtime reports them and never cleans them. Stop at once with `ar_end("scope-violation")`, do not clean or revert them yourself, and name them to the user at Phase 3 (§G.1).
7. **B.8 Record.** Write `experiments/experiment_<N>_<name>.md` from {{template ar-iteration}}, append the entry to `results.json`, append the Research Log line, and print the inline echo. Fill the iteration's domain checks from the iterate mode when they apply. A domain check that fails (for example a change that cannot be served) makes the iteration not adoptable whatever the metric did: record it, and on a kept iteration ask the reviewer at once, even off cadence (a consult is not a gate), and on an unattended run also `ar_defer(kind="other")` it.
8. **B.9 Validation.** A kept iteration adds a Fixer-level `validation` block to its `results.json` entry per {{protocol validation}}, using the Fixer subset of the agent's `validation_checklist.md`: the headline metric, at most one smoke check, one sentence. Nothing goes to `project-specs.md` until Phase 3. The runtime does not check this; discipline is yours.
9. **B.10 Reviewer** when Section D says so.
10. **B.11 Stop check.** If `converged`, or a Section E condition you own fires, call `ar_end(reason)` and go to Phase 3. Attended runs also stop when the plan is done (`plan-complete`) or, under "stop at first", when the target is reached (`target-reached`). The attended budget equals the plan length, so the last plan item comes back as `budget-exhausted`: end that run with `ar_end("plan-complete")` and record `plan-complete`.

### B.12 Micro-gates (opt-in, overnight)

Off by default. If the user opts in at Phase 0, call `gate_request(kind=confirm, id=<agent>-ar-micro-<N>, phase=2, record_ref=<iteration N's file>)` every K iterations (default 5), with `evidence` built from the latest validation block (`status` pass, fail or anomaly; its checks as `checks`) and the summary "Iteration N complete. Confirm to proceed, or give steering notes." Under `advisory` and `phase` a passing confirm gate is recorded without blocking and under `plan` it is a notice; only `strict` blocks. Steering Notes remain the real interrupt for unattended runs. Cost notes in `results.json.costAccounting` are advisory estimates (§G.5).

### B.14 Deferred decisions (unattended runs)

On an unattended run a decision that needs a human never stalls the loop. Call `ar_defer` and continue:

| Trigger | Call | Then |
|---------|------|------|
| Reviewer BLOCKED, action `retro_revert` to iteration M (§C.4) | `ar_defer(kind="retro_revert", retro_to_iteration=M, detail)` | The runtime restores the state before M and moves the pointers; continue with N+1 |
| Reviewer BLOCKED, action `pause`; a `PAUSE` marked "defer" | `ar_defer(kind="pause", detail)` | Continue; avoid the hypothesis family the concern names |
| Metric floor breach on a full eval (§E.6) | `ar_defer(kind="floor_breach", detail)` | If that iteration was kept, the item asks whether to revert it; continue |
| A failed domain check on a kept iteration, or anything else only a human can decide | `ar_defer(kind="other", detail)` | Continue |

Each item lands on the research ref (`AR-Needs-Human`) and in `ar_status` / `ar_end`. **The Phase 3 gate presents every deferred item for the user to confirm or reject** (a rejected retro-revert means restoring those iterations from their commits on the ref). To undo or restore kept work after `ar_end`, move the mutable scope from the current kept state to the target kept state in the working tree: `git diff --binary <lastKeptCommit> <target commit> -- <mutable paths> | git apply`, with the commits from the `journal` command `ar_end` returned. The target for undoing a kept iteration M is the last commit before M that left a kept tree: a kept iteration not later unwound (§C.6), or a revert or unwind commit (`AR-Revert`), or else `pre_loop_head`; this also undoes every kept iteration after M, so say so at the gate and let the user choose. On an attended run, keep the blocking behaviour: §C.4's confirm gate, §D.2's `pause` halt and §E.6's halt.

---

## Section C — Keep and revert

The runtime classifies against the **comparison reference** (the last GREEN's value, the last re-baseline, or the baseline), never the original baseline, which stays fixed for the Phase 3 net delta. GREEN beats it by more than `epsilon_abs`, RED loses by more, YELLOW is within. GREEN is kept; RED is reverted; YELLOW is reverted unless it shrinks the code. A YELLOW you think opens a new hypothesis space is still reverted by the runtime: note the idea in `nextSteps` and try it as the next hypothesis. Learn from REDs: record why they failed.

### C.4 Retroactive revert (reviewer-initiated)

A reviewer BLOCKED with action `retro_revert` says an earlier GREEN at iteration M is invalid (leakage, a methodology flaw). Mark `experiments[M].retroInvalidated = true` with the reason. Unattended: `ar_defer(kind="retro_revert", retro_to_iteration=M)` (§B.14). Attended: request `gate_request(kind=confirm, id=<agent>-retro-revert-<M>, phase=2, record_ref=<iteration M's file>)` with `evidence.status: "fail"` (so it blocks under every policy) and the summary "Reviewer flagged iteration M's GREEN as invalid (<reason>). Rolling back to the state before M discards iterations M..N. Confirm?", then STOP and wait; if the user declines, clear M's `retroInvalidated`; on confirmation call the same `ar_defer` so the runtime performs the rollback (record-only path: step 6 of "Without the runtime"). The runtime lists that item as pending at `ar_end`; the user already confirmed it, so show it at Phase 3 as done, not as a decision to make. The iteration counter keeps climbing: the next iteration is N+1.

### C.6 Proxy and full evaluations

A GREEN decided on a proxy is provisional. The runtime keeps two references and two noise floors, runs the full eval every M iterations, judges the proxy-kept chain plus the new change as one unit, and unwinds the whole chain (`AR-Unwind`) when the full eval does not confirm it; `ar_iterate` lists the chain in `unwound`: set `unwound: true` and `reverted: true` on those `results.json` entries. Unwound GREENs do not count for the plateau check. Choose a proxy that ranks changes the way the full eval does, and force a full eval before Phase 3.

---

## Section D — Reviewer

### D.1 When to consult

Attended: every iteration. Unattended: the first iteration; every K-th; after a gain above 5% of baseline; before stopping on consecutive regressions (§E.5), since the reviewer may save the run; and after the Steering Notes change. Between consults, write an honest one-line Self-Assessment in the iteration file: does the result feel real, and what would you worry about?

### D.2 Verdicts

Reviewers answer per {{protocol reviewer_verdict}}. In the loop: **APPROVED** — proceed (optional suggestion for the next hypothesis). **NEEDS REVISION** — proceed on the reviewer's redirect; the next iteration's source is `reviewer-suggested`; on an attended run, record the finding as a caveat on the iteration. **BLOCKED** names one action: `pause` (attended: halt and go to Phase 3 with the concern; unattended: defer, §B.14) or `retro_revert` (§C.4). One exception: when every INVALIDATES finding of a Statistician BLOCKED is about a claim and none about the method, rewrite the claim to its "What the evidence actually supports" wording and treat the verdict as NEEDS REVISION: no pause, no `retro_revert`, and the runtime's keep or revert decision stands.

### D.3 Two reviewers

An agent with two reviewers consults them in sequence: the technical reviewer first, then the methodology reviewer with the first verdict as input. That doubles the cost per consult; raise K before dropping one.

### D.4 Brief

Use the consult the iterate mode names, with this brief (fill the angle brackets):

```
You are consulted mid-loop on one iteration and the run's trajectory.
Project context: <one paragraph from project-specs.md>
Primary metric: <name>   Baseline: <value>   Iteration: N of <budget>   Style: <attended | unattended>
Hypothesis: <...>        Changes made: <...>
Metrics (before -> after): <table>
Auto-decision: <green | yellow | red>, <kept | reverted>, eval <full | proxy>
Trajectory: <best iteration, average delta, patterns>
Answer with: Verdict (APPROVED | NEEDS REVISION | BLOCKED); reasoning; for NEEDS REVISION the
next hypothesis; for BLOCKED the action, pause (the concern) or retro_revert (the iteration and why).
Be concise.
```

---

## Section E — Stopping

The runtime returns the stop reason for the budget, the wall clock, `tamper`, `error-limit`, `timeout-limit`, plateau and diminishing returns. Plateau and diminishing returns wait for an activation floor of `max(10, 20% of budget)` iterations, because early REDs on a hard problem are normal. Plateau fires when none of the last W iterations is a GREEN that still stands (unwound GREENs do not count); diminishing returns fires when `bestSoFar` gained less than the threshold over the last 2W iterations. The rest are yours, ended with `ar_end(reason)`:

- **E.4 Cost ceiling** — advisory only (§G.5); stop with `cost-ceiling` only if the user asked and the host gives real usage numbers.
- **E.5 Consecutive failures** — `consecutiveRegressions` reaches the limit (default 3): consult the reviewer first (a subagent call, not a gate); a redirect continues the loop, otherwise stop with `consecutive-failures`.
- **E.6 Metric floor breach** — always live. A **full** eval below the floor: attended, halt with `metric-floor-breach`, and if the runtime kept that iteration (a YELLOW within `epsilon_abs`), mark it not adoptable and put it first at the Phase 3 gate, whose rejection undoes it (§B.14); unattended, defer (§B.14) and continue. A proxy below the floor only triggers `ar_iterate(full=true)` on the next iteration.
- **User and reviewer stops** — `user-interrupt` (§B.1), `reviewer-pause` (§D.2); attended `plan-complete`, `target-reached` (§B.11).
- **Scope violation** — `scope-violation` when `ar_iterate` reports `out_of_scope_dirty` (§B.6, §G.1).
- **Invalid eval** — `eval-invalid` when the eval set or harness itself is wrong (§G, last rule).

Write the stop into `results.json.convergence` (fields per §A.4's results schema) and print the `Convergence detected:` echo.

---

## Section G — Safety rules the runtime cannot enforce

- **G.1 Scope.** Never touch an immutable path, by any tool. If a hypothesis needs one, drop it and record why; if the lease refuses a write, do not route around it. A shell command can still change a file the lease never saw: when `ar_iterate` returns `out_of_scope_dirty` (record-only path: `git status` after a revert shows a changed path outside the mutable scope and `preLoopDirty`), halt with `scope-violation` and leave the files as they are for the user.
- **G.5 Budgets.** The runtime enforces iterations, minutes and timeouts. You cannot observe your own token or dollar use: a cost ceiling is a planning number; warn at 50% and 80% of your estimate and size the wall clock to the spend the user accepts.
- **G.6 Nothing destructive.** Never delete data, checkpoints, model artifacts or logs; never drop tables; never `git reset --hard`, `git clean`, `git push --force`, switch branches, or delete tags and refs.
- **G.9 Running overnight.** Run the host headless in a shell loop that starts a fresh turn until `shards research status --json` reports `done`; each turn begins with `ar_status(resume=true)`. The runtime docs (`docs/research.md`, "Running overnight") give the commands.
- **G.10 Fixed compute budget.** Iterations are comparable only if the immutable training script reads `SHARDS_AR_COMPUTE_BUDGET_S` and stops when it is spent; otherwise a change that trains longer wins for that reason alone.
- **G.11 Sealed holdout.** **Never read, run or summarise the holdout data or its output yourself, and never let a worker or reviewer do it.** The pin catches edits, not reads. Report the holdout delta next to the eval delta at Phase 3: an eval gain with no holdout gain means the loop overfit the eval.
- **Never edit the eval** or its harness, never tune against the holdout, and never present a proxy or self-reported number as a full runtime result. If the eval set or harness is itself wrong (mislabeled examples, a broken scorer), stop with `ar_end("eval-invalid")` on either style (record-only: write it to `results.json.convergence`), say what is wrong, and leave the fix to the user at Phase 3.

---

## Fan-out

Several fundamentally different approach families, explored in parallel by branch leads in their own worktrees, are defined in {{protocol ar_fanout}}. Load it only when the user approves fan-out at Phase 1.

---

## Section I — Phase 3 summary

Run after `ar_end` (any stop reason).

1. **I.1** Finalize `results.json`: `status: "complete"`, the convergence object, final metric and net delta from the original baseline, advisory cost totals.
2. **I.2 / I.3** Write `experiments/research_summary.md` (factual) and `experiments/research_recommendations.md` (opinionated) from {{template ar-summary}}. Report the sealed holdout result `ar_end` returned (runtime only; record-only runs have none), and say where each iteration can be restored from: its commit on the research ref, or `experiments/snapshots/` on the record-only path.
3. **I.4** Update `project-specs.md`: the `## Autonomous Research` block from the same template, and a consolidated `## Validation` section per {{protocol validation}} (track `deep`, mode `research`, the checklist's `deep | research` row; evidence aggregated from the kept iterations' validation blocks; artifacts `experiments/results.json`, `experiments/research_summary.md` and the journal ref; downstream impact; a two-to-four-sentence summary). The Phase 3 gate carries `validates=<agent>`, so `gate_request` checks it.
4. **I.5** Propose write-back candidates per {{protocol sources}}: GREEN iterations, RED patterns, YELLOW stepping stones. Nothing is written until the user confirms.
5. **I.6** Read the summary and recommendations back and present every deferred item. The iterate mode raises its own Phase 3 gate (`requires_human=true`); this protocol raises none. Ask what to adopt, whether to run another budget, or whether to stop. Adopt only what the user confirms; kept changes stay uncommitted in the working tree until that gate.
