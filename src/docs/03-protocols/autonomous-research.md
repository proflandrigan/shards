# Autonomous Research (AR)

This is the protocol behind every agent's `[IT]` Iterate mode. The specialist proposes a change, evaluates it against a metric, keeps or reverts it based on the result, and continues until the budget is exhausted or the metric converges.

Available on: Data Scientist, ML Engineer, AI Engineer, Applied ML Scientist, Deep Learning Engineer. Each has one mode file, `modes/iterate.md`, with menu entry `[IT]`.

## Two styles

- **Attended** (type `[EX]`, or choose it inside `[IT]`): you approve a short plan of iterations (default 3) at the Phase 1 gate. The reviewer sees every iteration, and decisions block until you answer.
- **Unattended** (type `[AR]`): the specialist adapts hypotheses within a budget. Presets are `interactive` (10 iterations), `overnight` (100) and `custom`. The reviewer runs on a cadence, and human decisions are deferred with `ar_defer`.

Choose attended when you have a few specific things to try, or want to approve each decision. Choose unattended when you have a metric and a budget, cannot enumerate the experiments ahead of time, and want adaptive hypotheses. Both need a single primary metric and changes that can be reverted.

Both styles use the same runtime (`ar_start`, `ar_iterate`, `ar_defer`, `ar_status`, `ar_end`), which needs a git repository with `git.commit` enabled (DVC alone is not enough). Without that, only the attended style is available, on a record-only path: the numbers are self-reported and reverts use per-iteration file snapshots instead of git.

Both styles write the same files under `experiments/`, and the gate ids are `<agent>-iterate-phase-0`, `-phase-1` and `-phase-3`.

## The core loop

1. **Setup**: you define the metric, the budget (iterations, wall-clock minutes, optional metric floor; a token or dollar ceiling is advisory only) and the starting point. The specialist first checks the knowledge source for prior runs (see [Knowledge](knowledge.md)).
2. **Hypothesis**: the specialist adapts a hypothesis based on prior iterations and the steering document.
3. **Implement**: a small, reversible change to the current candidate.
4. **Evaluate**: run the eval and record the metric.
5. **Auto-keep or auto-revert**: if the metric improved, keep the change, otherwise revert.
6. **Log**: the iteration file, the Research Log line in the brief and `results.json` are updated; the runtime journals the iteration on the research ref (on the record-only path, per-iteration file snapshots under `experiments/snapshots/`; no checkpoints).
7. **Check**: budget exhausted, converged, or steering updated? If not, go back to step 2.

With the Shards runtime, steps 4 to 6 belong to the runtime, not the specialist. `ar_start` pins the eval harness and measures a baseline noise floor. `ar_iterate` runs the eval itself, classifies the result as GREEN, YELLOW or RED, and keeps or reverts the change. It also commits every iteration, kept or reverted, to the git ref `refs/shards/research/<project>/<run>`, with `AR-*` trailers; your branch is never touched. `ar_status` and `ar_end` report and close the run. After a context loss, the run is rebuilt from that ref. Details: `docs/research.md`.

Phase 0, Phase 1 and Phase 3 stay gated. Facilitate-don't-generate is suspended only for the Phase 2 loop, and the specialist announces that before the Phase 1 gate.

## Key artifacts (under `experiments/`)

| File | Purpose |
|---|---|
| `research_brief.md` | The steering document (with Style and Plan sections). You can edit it mid-loop, and the specialist re-reads it every iteration. |
| `results.json` | Summary state: best candidate, convergence record, cost, budget remaining. Carries `mode: "autonomous-research"` and `style`. |
| `experiment_<N>_<name>.md` | One file per iteration: hypothesis, changes, metrics, auto-decision, reviewer note or self-assessment. |
| `research_summary.md` | Written in Phase 3 after the loop exits. |
| `research_recommendations.md` | Written in Phase 3: what to adopt and what to try next. |

## Rigor options

These are set at setup and passed to `ar_start`; all are optional.

- **Proxy and full evals.** A cheaper proxy eval (fewer epochs, a data subsample) runs on most iterations, and the full eval runs every M iterations. Each eval has its own noise floor. A GREEN on the proxy is provisional: when the next full eval does not confirm the changes kept on the proxy since the last full eval, they are unwound, back to the last state the full eval verified. The journal marks this with an `AR-Unwind` trailer.
- **Fixed compute budget.** Every eval gets the same training budget in seconds (`SHARDS_AR_COMPUTE_BUDGET_S`), and the kill timeout is derived from it. This keeps iterations comparable, so a change cannot win just by training longer. Your training script must read the variable and stop when the budget is spent.
- **Sealed holdout.** A second split that the loop never sees. Its files are immutable, and it is scored once on the starting state and once on the final kept state at `ar_end`, which reports the baseline, final value and delta. Until then the value stays sealed. A gain on the eval that does not show on the holdout means the loop overfit the eval.

## Steering mid-loop

Edit `experiments/research_brief.md` while the loop runs. The next iteration reads the updated brief and adjusts. This is the "let it run but keep a hand on the wheel" control.

## Unattended loops: the `plan` gate policy

Goal mode is the `plan` gate policy, used by the unattended style. You choose the style at Phase 0; for an unattended run the Phase 1 gate is the plan approval, and once you approve the plan and budget the loop runs without prompts and stops on a failure, an anomaly or budget exhaustion. The Phase 3 adoption gate always waits for you. For the approval flow, the budget rules, deferred decisions and running overnight, see the [runtime reference](https://github.com/proflandrigan/shards/blob/main/docs/research.md#unattended-runs-h3). See also [Gate Pattern](gate-pattern.md).

## Reviewer cadence

- **Attended**: a reviewer (Statistician, Data Scientist and others, depending on the agent) sees every iteration.
- **Unattended**: the reviewer runs on a cadence (the first iteration, every K-th, after a large gain, before stopping on consecutive failures). Between consults the specialist writes a one-line self-assessment in each iteration file.
- A reviewer can trigger a retroactive revert: attended, you confirm it; unattended, it is deferred to the Phase 3 gate.

## Convergence detection

Convergence checks start only after an activation floor of `max(10, budget * 0.2)` iterations, so a hard problem is not stopped early. The loop stops on:

- **Plateau**: no GREEN in the last W iterations (default 5).
- **Diminishing returns**: the best-so-far metric gained less than the threshold (default 2 × epsilon) over the last 2W iterations.
- **Budget exhausted** or **cost ceiling** reached.
- **Consecutive failures** (default 3), after a reviewer consult that may redirect.
- **Metric floor breach** on a full evaluation. This check is always live. The runtime does not check the floor: the agent compares each result to it. A proxy result below the floor makes the agent call `ar_iterate` with `full=true`; a breach on that full evaluation is queued with `ar_defer(floor_breach)` on an unattended run, or stops the loop for the user otherwise.
- You pausing via the steering document.

## Fan-out (branch leads and worktrees)

When the approach space itself is unclear, the loop can fan out: 2 or 3 approach families explored in parallel, each by a branch lead in its own git worktree, so your checkout and branch are never touched. You confirm the fan-out at the Phase 1 gate, and pick the winning branch at the human gate. The fan-out rules live in `core/protocols/ar_fanout.md`, which is loaded only when fan-out is approved. For leads, worktrees, refs and promotion, see the [runtime reference](https://github.com/proflandrigan/shards/blob/main/docs/research.md#fan-out-branch-runs-and-worktrees-h4). See also [DIVERGE](diverge.md).

## Studio

The Studio `experiment-dashboard` panel type displays experiment and AR results (see the [Studio](../04-studio/overview.md) section).

## See also

- [DIVERGE](diverge.md)
- [Experiment Versioning](experiment-versioning.md)
- [Gate Pattern](gate-pattern.md)
- Runtime reference: [docs/research.md](https://github.com/proflandrigan/shards/blob/main/docs/research.md)
- Source: `core/modes/iterate.md`, `core/protocols/autonomous_research.md`, `core/protocols/ar_fanout.md`, `core/protocols/goal_mode.md`, `core/templates/research-brief.md`, `core/templates/ar-iteration.md`, `core/templates/ar-summary.md`, `core/templates/ar-results.schema.json`
