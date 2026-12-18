---
name: ar-fanout-protocol
description: >
  AR fan-out: several fundamentally different approach families explored in
  parallel, one branch lead per family in its own git worktree, a worker per
  iteration, arbitration over the branch refs and promotion of the winner.
  Loaded only when the user approves fan-out at the iterate mode's Phase 1.
type: reference
---

# AR Fan-Out Protocol

This extends {{protocol autonomous_research}} (the loop). Load it only when fan-out is on the table at the iterate mode's Phase 1. Solo runs never need it.

This section defines how AR explores several approach families in parallel.
Solo AR remains the default and is the depth primitive. Fan-out is the breadth
primitive. Fan-out runs on the same lead → worker model as Syn's PM mode:

```
Initiator (Syn, or the specialist that ran AR Phase 0-1) ── user gates only here
 └─ AR branch LEAD, one per approach family (depth 1, lead contract: no gates,
    no user, consults allowed)
     └─ <specialist>-worker, one per iteration task card (depth 2, worker contract)
          card.owned_paths     = the branch's mutable scope inside its worktree
          card.acceptance      = the pinned eval command, run from the worktree
```

Each branch runs in its own git worktree with its own research ref, so every
branch has real git history and edits the real mutable paths, and the runtime
(not a subagent) measures every iteration.

### H.1 When to propose fan-out

Fan-out can be initiated by either:

- **The specialist** at its iterate mode Phase 1 gate, when writing the research
  brief surfaces 2-3 viable approach families that satisfy DIVERGE
  preconditions (see `protocols/diverge.md` Section A).
- **Syn** during triage or brainstorm, when the user's request is broad
  ("improve metric X, try everything") and Syn identifies distinct approach
  families warranting parallel exploration, possibly across different
  specialist types.

Fan-out preconditions (inherited from DIVERGE):
- 2-3 mutually exclusive approaches that are genuinely viable (at most 4
  branches; the runtime refuses a fifth).
- No single approach is clearly superior.
- The approaches are fundamentally different (not hyperparameter variations —
  that is what the AR loop itself already does).

Fan-out needs the AR runtime tools and a git repository. The `no-vcs` fallback
(H.5) is only for a project with no git repository, and only after the user
accepts that reverts are not git-backed.

### H.2 DIVERGE proposal at the iterate Phase 1

If fan-out is warranted, propose DIVERGE before the research brief gate.
Follow `protocols/diverge.md` Section B (proposal format + gate), with these
AR-specific adjustments:

- **Gate ID namespace:** use
  `diverge-ar-<project>` for the AR
  proposal gate. This avoids collision with planning-phase DIVERGE gate IDs.
- **Branch slugs:** reflect approach families, not specialists. Example slugs
  for an ML Engineer fan-out: `ml-xgboost`, `ml-neural-net`, `ml-linear-baseline`.
  A slug is also the `branch` name of its AR run (letters, digits, `.`, `_`,
  `-`).
- **Proposal context:** include the AR budget, primary metric, and per-branch
  budget split (each branch gets the full budget; the total AR budget is
  effectively multiplied by K branches — confirm with the user that cost
  implications are accepted).

The user confirms one of:
- (a) Solo AR with the current brief (no fan-out).
- (b) Fan-out with the proposed K approach families.

The Phase 1 gate (with `plan_approval: "<run-id>"` for an unattended run) is
the plan approval for every branch: all branches share that run id. It must be
confirmed before any lead starts (a pending gate blocks subagents).

### H.3 Branch leads

After the Phase 1 gate is confirmed, the initiator launches one lead per
approach family, in parallel (one message), each a subagent of the specialist
that owns the family:

{{lead ml-engineer task="AR branch lead for approach family <branch-slug> of AR run <run-id>"}}

(Shown for `ml-engineer`; use the specialist that owns each family. Different
families may use different specialists.)

Brief for each lead (fill the angle-bracket fields):

```
You are an AR BRANCH LEAD. Follow protocols/lead_contract.md and
protocols/ar_fanout.md Section H.3 (lead loop). You write no code:
every iteration is a task card for a <specialist> worker.

**Run id:** <run-id>          **Branch:** <branch-slug>
**Approach constraint:** <one paragraph: the family this branch must stay in,
e.g. "tree-based methods only; no neural networks; no linear models">
**Scope (task_* calls):** <project_dir>/experiments/branches/<branch-slug>
**Iteration budget:** <N>   **Minutes:** <M or none>   **Reviewer cadence:** <K>
**ar_start arguments:** project, brief_path, mutable, immutable, eval
(command, metric_regex|json_path, direction, timeout_s, repeats, and proxy,
full_every, fixed_budget_s when set), holdout and holdout_paths when set,
budget, epsilon, convergence — copied verbatim from the research brief; add run_id=<run-id>,
branch=<branch-slug>.
**Steering:** global <project_dir>/experiments/research_brief.md; this branch
<project_dir>/experiments/branches/<branch-slug>/research_brief.md (optional)

## Project Context (from completed planning phases)
<completed project-specs.md phases, without the DIVERGE section or
brainstorm transcripts>

Return the lead report (H.7). Never call gate_request; never talk to the user.
```

**Lead loop.** The lead runs the loop of `autonomous_research.md` Section B, with the
iteration's implementation delegated:

1. `ar_start({... , run_id, branch})`. The runtime creates the worktree
   `.shards/worktrees/<run-id>/<branch-slug>` (detached at the pre-loop HEAD;
   no new branch, the user's checkout is never switched), runs the baseline
   there and opens (or joins) the run's AR lease, scoped to this worktree.
   It returns `worktree`, `work_root` (the worktree's equivalent of the
   project root, usually the worktree itself) and `ref`
   (`refs/shards/research/<project>/<run-id>/<branch-slug>`).
2. Per iteration N: do `autonomous_research.md` B.1 to B.4 (steering, windowed history, one
   hypothesis inside the approach constraint, announce in the branch log).
3. Register the iteration card: `tasks_set` with `scope` (the first card),
   then `tasks_set` with `append: true` for each later card. The card:
   - `id: iter-<N>`, `goal`: the hypothesis, `plan_ref`: the brief section
   - `inputs`: read-only context (the brief, `results.json`), `size`: minutes, 1 to 60
   - `owned_paths`: the mutable scope inside the worktree
     (`<work_root>/<mutable path>`, e.g.
     `.shards/worktrees/<run-id>/<branch-slug>/src/model`)
   - `acceptance: {command: <pinned eval command>, expected: "eval prints the
     metric", cwd: <work_root>}`
   - `ar: {run_id, branch, iteration: N, hypothesis}`
   - `depends_on: [iter-<N-1>]` (iterations of a branch are sequential: the
     eval measures the whole worktree)
   - `worker: <specialist>`

   When the eval is expensive, the brief may name a cheaper smoke command
   (one fold, a data sample) for `acceptance.command`; `ar_iterate` always
   runs the full pinned eval, so the record never depends on the smoke run.
4. `task_dispatch` the card and hand it to one `<specialist>` worker
   (`max_parallel` is 1 inside a branch). The worker implements the
   hypothesis inside `owned_paths`, runs the acceptance command from `cwd`
   and returns its task-result (optionally with `metric`). `task_report` it.
5. `ar_iterate({hypothesis, source, run_id, branch})`. This is the lead's
   independent check: the runtime re-runs the pinned eval in the worktree,
   classifies, keeps or reverts and journals to the branch ref. The worker's
   own metric is never the record. A non-empty `out_of_scope_dirty` in the
   result stops the branch at once: `ar_end({reason: "scope-violation",
   run_id, branch})`, files left as they are and named in the lead report
   (`autonomous_research.md` §G.1).
6. `task_verify({id, pass, expected, observed, ar_iteration: N, scope})`.
   GREEN or kept YELLOW makes the card `done` (`kept`); RED or unkept YELLOW
   makes it `done` (`reverted`). A reverted iteration is a normal outcome:
   it is never `failed` and never uses a retry (AR's stop conditions bound the
   loop). A worker that reports `failed` (it could not implement the
   hypothesis) is retried with feedback as usual; if the card ends `blocked`,
   call `ar_iterate` anyway (the metric decides what the worktree keeps) and
   move on to a new hypothesis.
7. `autonomous_research.md` B.8 records, the B.2 `history_summary.md` and the
   Research Log line go under the branch dir
   `<project_dir>/experiments/branches/<branch-slug>/`: the log line goes in the
   `## Research Log` section of the branch `research_brief.md` (the lead creates
   the file with that section if it is absent), never in the global brief. B.10 reviewer
   consults run from the lead (the lead contract allows consults in an AR branch; if the host
   forbids a consult from a subagent, name the skipped consult in the
   report). Reviewer BLOCKED verdicts (`retro_revert`, `pause`) and floor breaches go to
   `ar_defer({..., run_id, branch})`; nothing blocks.
8. When `converged` is true or the budget is spent: `ar_end({reason, run_id,
   branch})`. The runtime records the stop on the branch ref and removes the
   worktree; the kept state stays on the ref as `lastKeptCommit`.

**Leads write no code.** Implementation is always a worker's card, so every
change to the mutable scope is lease-scoped, reported and independently
measured. A PM-mode workstream lead that runs the iterate loop (`[AR]`) follows the same rule:
its iterations are task cards and `ar_iterate` is its verification. A PM lead
cannot launch branch leads (depth cap); it runs one AR loop, as a branch run
(`branch: <workstream>`) so its worktree stays out of other workstreams' way.

**Depth and concurrency.** Initiator → lead (depth 1) → worker (depth 2),
never deeper. A lead never launches another lead; a worker never delegates.
Concurrency is bounded by `max_parallel` per lead (1: one iteration in flight
per branch) and the global cap on branch leads (at most 4 concurrent branch
runs per run id, enforced by `ar_start`).

### H.4 Per-branch layout

```
.shards/worktrees/<run-id>/<branch-slug>/        # git worktree (runtime-owned, removed by ar_end)
<project_dir>/experiments/branches/<branch-slug>/
  iter_<N>.log                # written by the runtime (ar_start/ar_iterate)
  research_brief.md           # optional branch-level steering; its Research Log holds this branch's log lines
  results.json                # derived view of the branch ref, branchContext set
  experiment_<N>_<name>.md    # B.8 iteration records
  history_summary.md          # B.2 windowed history for this branch
  tasks.yaml, TASKS.md        # the lead's iteration cards (scope)
  project-specs.md            # the lead's decisions and Validation evidence
refs/shards/research/<project>/<run-id>/<branch-slug>   # the branch journal
```

The main project dir keeps the global `experiments/research_brief.md` (applies
to all branches unless overridden) and the canonical `project-specs.md` with
the DIVERGE section written per `protocols/diverge.md` Section D.

Each branch's `results.json` sets `branchContext` (fields per `autonomous_research.md` §A.4's results schema).

`.shards/worktrees/` is git-ignored (the runtime adds it to the repo-local
`.git/info/exclude` when no ignore rule covers it) and lies outside every
tracked output dir.

### H.5 Branch isolation

Shards never switches the user's branch (ADR 0005), so parallel branches
cannot share one working tree. Each branch gets a **git worktree** (the
default and the only strategy with the runtime):

- `ar_start({branch})` creates `.shards/worktrees/<run-id>/<branch-slug>`
  with `git worktree add --detach` at the pre-loop HEAD. No branch is created
  and nothing moves `HEAD` of the main checkout.
- The eval runs with the worktree as its working directory. Immutable paths
  that the worktree lacks (untracked or ignored data) are symlinked to the
  main tree's copy and pinned there; a change to them is a tamper. List every
  untracked input the eval reads as immutable. The runtime refuses to start
  when the mutable or immutable scope has uncommitted changes in the main
  tree (the worktree starts from HEAD and would not see them).
- The AR lease holds each branch's mutable and immutable entries prefixed
  with its worktree path. A write inside `.shards/worktrees/` must match one
  branch's mutable scope; the `.shards/` state allowance does not cover
  worktrees. The main tree's mutable paths are not writable while branch
  runs are active. `git worktree add/remove/move/prune` is runtime-only.
- Each branch commits only to its research ref
  `refs/shards/research/<project>/<run-id>/<branch-slug>` (via plumbing; the
  worktree's index and HEAD stay at the pre-loop commit).
- `ar_end` removes the worktree (`keep_worktree: true` keeps it for
  inspection; a kept one is removed by hand with `git worktree remove`).
- `ar_status({run_id, branch, resume: true})` recreates a lost worktree at
  the branch's kept state.

**`no-vcs` (fallback only):** for a project without git, where the AR tools
cannot run, and only after the user accepts that reverts are not git-backed.
Each branch lead uses `<project_dir>/.shards/branches/<branch-slug>/`
as its working copy, runs the attended record-only path of `autonomous_research.md` (no runtime), reverts
with that path's snapshots inside its working copy, and records
`gitStrategy: "no-vcs"` in `results.json.branchContext`. Promotion copies the
winner's files (H.11).

Solo AR uses the main working tree directly.

### H.6 Steering in fan-out

Every iteration, each lead re-reads:
1. The **global** `research_brief.md` (applies to all branches).
2. Its **branch-level** notes at
   `<project_dir>/experiments/branches/<branch-slug>/research_brief.md` if
   present.

The user can edit either during the run: the global brief steers all branches,
a branch-level brief redirects one branch. A `STOP` in the global brief stops
every lead.

### H.7 Branch convergence and the lead report

Each branch runs `autonomous_research.md` Section E convergence inside its own run (the runtime
evaluates the stop conditions per branch). A branch terminates when it
converges, exhausts its budget, or breaches a safety rail. **Branches do not
wait for each other.** The initiator waits for every lead to return.

Each lead returns the lead-contract report plus:
- `branch`, `ref`, `lastKeptCommit`, `baseline`, `bestSoFar`, `iterations`,
  `stop_reason` and the `promote` command (from `ar_end`; H.11 applies it)
- pending deferred decisions (`ar_defer`)
- skipped consults, fallbacks, and one paragraph of observations

The report is a pointer; the numbers come from the ref.

### H.8 Branch gate policy

Leads and workers are subagents: they never call `gate_request` (lead
contract, worker contract). All human-facing gates stay with the initiator:

- Phase 0 and Phase 1 (brief, DIVERGE choice, plan approval): initiator.
- Phase 2: gate-free branch loops (leads and workers).
- Phase 3 (arbitration, winner selection, adoption): initiator; the adoption
  gate is `requires_human`.

### H.9 Arbitration

Arbitration compares branch refs, not prose. After all leads return, the
initiator calls `ar_status({run_id})`: for a branched run it returns every
branch (rebuilt from its ref when needed) with a leaderboard ranked by
`bestSoFar`, plus each branch's decisions, stop reason and deferred items. The
journal of each branch is
`git log --format='%h %s%n%(trailers:only)' <pre-loop HEAD>..refs/shards/research/<project>/<run-id>/<branch-slug>`.

The initiator then invokes Syn Arbiter Mode (`protocols/diverge.md` Section F)
with the run id and the branch refs. The arbiter reads `ar_status` and the
`AR-*` trailers, weighs gain against noise (`epsilon_abs`), simplicity (kept
LOC) and robustness, and returns the leaderboard. The arbiter is a read-only
consultant and writes no files. The initiator writes the leaderboard to
`<project_dir>/experiments/branches/leaderboard.md`, then presents it to the
user, who selects the winner at the human gate.

### H.10 Write-backs in fan-out

**Losing branches do NOT propose write-backs independently.** That would
flood the knowledge source with duplicate or conflicting candidates across
branches exploring similar territory.

- Only the **winning branch** contributes write-back candidates.
- The parent specialist proposes write-back candidates (per {{protocol sources}}) as part of its consolidated Phase 3
  **after promotion**.
- Write-back candidates come from:
  1. The winning branch's artifacts (brief, iteration files, results.json).
  2. Cross-branch patterns that Syn Arbiter flagged in the leaderboard (e.g.,
     "three of four branches hit the same data leakage issue" — a pattern
     worth proposing even though no individual branch would have flagged it).

### H.11 Promotion

Promotion runs after every branch's `ar_end` (the AR lease is closed by then)
and finishes at the human Phase 3 gate. The order is fixed: the user picks the
winner at the convergence gate (id `diverge-ar-<project>-converge`), the
winner's diff is applied and its records copied, and only then does the Phase 3
adoption gate confirm (commit) or reject (reverse) the applied change.

1. The user selects the winner (diverge Section F gate).
2. Apply the winner's kept diff to the user's working tree, using the
   `promote` command that `ar_end` returned for that branch:
   `git diff --binary <pre-loop HEAD> <lastKeptCommit> -- <mutable paths> | git apply`.
   This carries additions, edits and deletions in the mutable scope only. If
   the main tree changed since the run started and the patch does not apply,
   stop and show the user the conflict; never force it.
3. Copy the winner's branch records (`results.json`, iteration records,
   `history_summary.md`) into `<project_dir>/experiments/` as the run's record
   (append its `research_brief.md` Research Log lines to the global brief's
   `## Research Log` rather than overwriting the global brief), before the Phase 3
   finalization: `autonomous_research.md` I.1 then finalizes this copy
   (`status: "complete"`, the convergence object, net delta), keeping its
   `branchContext`.
4. The Phase 3 adoption gate (`requires_human`, with the mutable paths as
   `targets`) commits the promoted change under `git.commit` and
   `git.denylist`. No ref is merged into the user's branch and no branch is
   switched. If the user rejects it, reverse the applied patch
   (`git diff --binary <pre-loop HEAD> <lastKeptCommit> -- <mutable paths> | git apply -R`).
   The copied records stay as the run's record of the rejected adoption.

Losing branches keep their refs (and their records under
`experiments/branches/`) for reference. `no-vcs` branches promote by copying
the winner's files from its branch directory; save a copy of every file they
overwrite first, and on a Phase 3 rejection restore those copies.

