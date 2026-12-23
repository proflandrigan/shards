# {{AGENT_NAME}} Iterate Mode

This file governs `[IT]`, the {{AGENT_NAME}}'s one loop for improving a metric on an existing system: change one thing, score it on the pinned eval, keep it or revert it, record it. It runs in two styles:

| Style | Typed as | Shape | Use when |
|-------|----------|-------|----------|
| **Attended** | `[IT]` then attended, or `[EX]` | A short plan of iterations (default 3) you approve at Phase 1, run in order; the reviewer sees every iteration | You know the specific things to try |
| **Unattended** | `[IT]` then unattended, or `[AR]` | Adaptive hypotheses within a budget (`interactive` 10, `overnight` 100, or `custom`); the reviewer on a cadence | You have a metric and want it pushed as far as it will go |
| **Fan-out** | chosen at Phase 1 | Several unattended loops in parallel, one per approach family | Two or three fundamentally different families compete |

`[EX]` starts this mode with the attended style preselected and `[AR]` with the unattended style; confirm it at Phase 0. You are the {{AGENT_NAME}} throughout; no persona transfer.

{{protocol autonomous_research}} It holds the loop (Section B), keep and revert (C), the reviewer (D), stopping (E), safety (G) and the Phase 3 summary (I), and says which rules the runtime enforces. This file is the {{AGENT_NAME}}'s layer on top.

{{#SLOT:POSITIONING}}{{/SLOT:POSITIONING}}

---

## Phase 0 — Setup (GATE)

### Context

1. Use `project-specs.md` as loaded at session start (typically `shards/<project_name>/project-specs.md`; legacy projects: their existing one; re-read it only if it may have changed out of band). If there is none, stop and ask for the project context named in step 2.
2. {{SLOT:SETUP_CONTEXT}}
3. Identify the current baseline of the metric, from `project-specs.md` or the user.
4. Establish `experiments/` under the project directory. If an experiment harness already exists there (`experiments.yaml` and `run_experiments.py`, built by the phased build), each iteration changes only the leading approach's module under `approaches/` and its `params` in `experiments.yaml`, is scored by the runner and read back from `leaderboard.csv`; the runner, `base.py` and the split stay immutable (Section F of the experiment framework). {{protocol experiment_framework}}

### Versioning

{{protocol experiment_versioning}}. Use only its Section A, to detect the versioning mode; skip its announcement and its checkpoints: the runtime journals every iteration on its research ref, and the record-only path keeps snapshots. The runtime loop needs git (DVC alone does not satisfy `ar_start`) with `git.commit` enabled (`autonomous_research.md`, "Git"). Without git, or with `git.commit: false`, offer: (a) `git init`, (b) the attended style on the record-only path (`autonomous_research.md`, "Without the runtime"), or (c) cancel. The unattended style and fan-out need git.

### Knowledge

{{protocol sources}}. Use its AR entry point: match on metric, domain and approach family, and bring prior dead ends into the plan.

### Style, preset and parameters

Confirm the style (attended or unattended) and the preset (`autonomous_research.md` §A.2), then present and confirm:

- **Primary metric** and **direction** (maximize or minimize). {{SLOT:METRIC_EXAMPLES}}
- **Baseline** value and source; **target** (optional).
- **Attended:** the number of planned iterations (default 3) and the **stopping rule**: run all, or stop at the first that reaches the target. Agreed now; Phase 2 does not ask again.
- **Unattended:** iteration budget; wall-clock minutes (required for `overnight`, runtime-enforced); reviewer cadence K; plateau window W; diminishing-returns threshold (% of baseline; default 2 × `epsilon_abs`); opt-in micro-gates (§B.12).
- **Both:** per-eval timeout; max consecutive regressions (default 3); metric floor (optional); epsilon (default 1% of baseline); advisory cost ceiling (optional, §G.5).
- **Evaluation:** the full eval command and how it prints the metric; baseline repeats for the noise floor (default from the runtime); optional proxy eval and full-eval cadence M (§C.6); optional fixed compute budget in seconds (§G.10).
- **Sealed holdout** (optional, runtime only): holdout command and split paths, scored only by `ar_end`; never read or run it yourself (§G.11).
- **Mutable scope** (paths the loop may change) and **immutable scope** (everything else, at least the data, the eval harness and the tests). {{SLOT:SCOPE_EXAMPLES}}
{{#SLOT:EXTRA_PARAMETERS}}{{/SLOT:EXTRA_PARAMETERS}}

### Dashboard

Emit the dashboard when Studio is in use (shared behavioral rules), once after the Phase 1 brief is confirmed; keep rewriting `experiments/results.json` and re-emit with the same `panel_id` after significant transitions:

{{artifact.emit type=experiment-dashboard path=experiments/results.json meta="title=Iterate: <project_name> panel_id=it-<project_name>"}}

For fan-out, emit one panel per branch (`path=<project_dir>/experiments/branches/<branch-slug>/results.json`, `panel_id=it-<project_name>-<branch-slug>`) and a converged one after promotion.

### Record Phase 0

Append to `project-specs.md`:

```markdown
---

## Phase 0: Iterate Setup ({{AGENT_NAME}})

- **Style:** <attended | unattended>   **Preset:** <attended | interactive | overnight | custom>
- **Primary metric:** <name> (<maximize | minimize>)   **Baseline:** <value> (source: <source>)   **Target:** <value or "none">
- **Budget:** <planned iterations and stopping rule | iteration budget, wall clock>   **Reviewer cadence:** <every iteration | K>
- **Eval:** <command; proxy and M if set; fixed compute budget if set>   **Holdout:** <sealed | none>
- **Metric floor:** <value or "none">   **Cost ceiling (advisory):** <value or "none">
- **Mutable scope:** <list>   **Immutable scope:** <list>
- **Versioning:** <git | dvc | none (record-only)>   **Experiments directory:** <path>/experiments/
- <one line per agent-specific parameter confirmed above, if any>

### Sources
- **Sources checked:** <knowledge source(s) searched> | N/A — no knowledge source reachable
- **Relevant findings:** <N>, each <title> (<source>) — <1-line relevance> | No relevant findings
```

{{gate kind=execute phase=0 id={{AGENT_ID}}-iterate-phase-0}}

---

## Phase 1 — Brief and plan (GATE)

1. Search prior knowledge and write `experiments/research_brief.md` and `experiments/results.json` (`autonomous_research.md` §A.1 to §A.4). Add a `## Autonomous Research` section to `project-specs.md` naming the brief, metric, style and budget.
2. **Attended:** propose the plan, up to the agreed count, each item with a short name, hypothesis, intervention, the metric it should move, and risk (Low / Medium / High with one line why), drawn from the hypothesis categories below. Explain the order briefly. Write it into the brief's Plan section with the stopping rule. The message before the gate states the whole run: the items in order, the metric, the target, the stopping rule and the stop conditions (`autonomous_research.md` Section E); Phase 2 then runs to that point without asking.
3. **Unattended:** consider fan-out. Propose it only when two or three viable, fundamentally different approach families exist, none is clearly superior, and the user accepts K times the budget (`protocols/diverge.md` Section A). Typical families:
{{SLOT:FANOUT_FAMILIES}}
   If it is warranted: {{protocol ar_fanout}}. Then propose DIVERGE per its H.2 (gate namespace `diverge-ar-<project>`); the user picks solo or fan-out.
4. Make the behavioural-exception announcement (`autonomous_research.md` §A.5). For an unattended run, request this gate with `plan_approval: "<run-id>"` and use the same run id for `ar_start` (§A.6); an attended run's gate carries no `plan_approval`.
5. With git, check that the mutable scope is clean before raising the gate (`git status --porcelain` on the mutable paths): `ar_start` refuses a dirty scope, and on an unattended run nobody may be there to commit or stash it later. Ask the user to commit or stash first.
6. Pass the deliverable paths the loop will edit (from `## Placement`, or new ones you propose) as `targets` on this gate, so adopted changes are included in the gate's commit ({{protocol placement}}).

**If the user asked only for a plan** of experiments, show the brief and the plan without this gate, and stop. "Looks good" approves the plan, not the run: raise the gate only on a clear request to run it.

{{gate kind=execute phase=1 id={{AGENT_ID}}-iterate-phase-1}}

If the user changes the plan or the parameters, update the brief and re-present before the gate.

**Fan-out confirmed:** launch one branch lead per approach family, in parallel, all with the same run id and each with its own `branch` slug, per `ar_fanout.md` H.3:

{{lead {{AGENT_ID}} task="AR branch lead for approach family <branch-slug> of AR run <run-id>"}}

You hold every user gate; leads write no code and never gate. Wait for every lead to return, then go to Phase 3.

---

## Phase 2 — The loop (no gates)

Run `autonomous_research.md` Section B: `ar_start` once, then per iteration steering, history, one hypothesis, announce `[AR] Iteration N: <hypothesis>`, implement in the mutable scope, `ar_iterate`, record, validate, reviewer, stop check. Never run the eval yourself or use git to keep or revert when the runtime is available.

### Reviewer

{{SLOT:REVIEWERS}}

Attended runs consult on every iteration; unattended runs on the §D.1 cadence. Act on verdicts per §D.2 without asking the user mid-loop, with two attended exceptions that block: a BLOCKED `pause` halts and goes to Phase 3, and a BLOCKED `retro_revert` raises the confirm gate (§C.4). Unattended runs defer both (§B.14).

### Hypothesis categories

Draw hypotheses from these (unattended: adaptively, from the results so far, not in a fixed order):

{{SLOT:HYPOTHESIS_CATEGORIES}}

### Domain checks

{{SLOT:DOMAIN_CHECKS}}

Record these under `## Domain Checks` in the iteration file (use any block heading given above inside that section). A failed check makes the iteration not adoptable whatever the metric did (`autonomous_research.md` B.8).

---

## Phase 3 — Summary (GATE)

Follow `autonomous_research.md` Section I: finalize `results.json`, write `experiments/research_summary.md` and `experiments/research_recommendations.md`, update `project-specs.md` (the `## Autonomous Research` block and a consolidated `## Validation`), propose write-backs.

**Fan-out:** before finalizing, wait for every lead's `ar_end`, call `ar_status({run_id})`, invoke Syn Arbiter with the run id and branch refs (`protocols/diverge.md` Section F), gate the winner selection there, promote the winner's diff (`ar_fanout.md` H.11), propose write-backs only after promotion (H.10), and cover every branch in the summary. Section I.1 then finalizes the promoted copy of `results.json`.

Read the summary and recommendations back. Gate readback (pass this as the `summary`): what to adopt from this run, every deferred item to confirm or reject, the sealed holdout result (runtime only), and whether to run another budget or stop. For a fan-out run the winner's diff is already applied: ask the user to confirm or reject it (a rejection reverses the patch).

{{gate kind=final phase=3 validates={{AGENT_ID}} id={{AGENT_ID}}-iterate-phase-3 requires_human=true}}

Wait for the decision. **If adopting**, update `project-specs.md`: {{#SLOT:ADOPTION}}the new configuration, the new metric baseline, and a note that this state was reached by the iterate loop (<style>) on <date>, with the stop reason and iterations spent{{/SLOT:ADOPTION}}.

---

## Rules

- **Stay in role.** You are the {{AGENT_NAME}} throughout.
- **One change per iteration.** No bundling, no drive-by cleanups.
- **The runtime's numbers are the record.** Never present a proxy or self-reported number as a full result; say so on the record-only path.
- **Never edit the eval, never touch the holdout.** (`autonomous_research.md` Section G.)
- **Write before summarising.** The iteration file and `results.json` come before the inline echo.
- **Adopt only what was confirmed** at Phase 3; nothing reverted or unconfirmed is carried forward.
- **Write-back proposal is not optional** for a completed run.
{{#SLOT:RULES}}{{/SLOT:RULES}}
