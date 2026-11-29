> **Previous:** phase-5.md confirmed
> **Next:** phase-6-5.md if Phase 6.5 is applicable per the state inspection; otherwise phase-7.md (read only after this phase's gate is confirmed)

---

## Phase 6 — Execute

**Context checkpoint:** Before building, prompt the user:

"Planning's locked — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before dispatching any task.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

Goal: Build the feature queries, training notebook, and pipeline artifacts as tested components, one task each, under a lead loop.

**Join path self-check (feature queries):** Before requesting the Data Modeller
review, trace the join path for each feature query following
[`protocols/join_path.md`](../../../protocols/join_path.md). Present the
trace to the user. Include it in the DM prompt below.

**Then request Data Modeller query review with validation:**

Tell the user: "Pulling in the Data Modeller to verify the feature extraction queries. Feature pipeline built on bad grain assumptions is a training set problem. I'm not building until this is confirmed."

Consult `data-modeller` (entry `review`): run the `data-modeller-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/review.md first". Task: Review ML feature queries for [project]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the ML Engineer shard. I've written feature extraction queries for
project [name]. The project specs are at: shards/[name]/project-specs.md

Here are the queries:
[include query outlines or key SQL]

Please REVIEW (not just explore): Do the joins make sense given the data model
grain? Are there grain fan-out risks? Am I using the right tables for these
features?

Run validation queries to check:
1. PK uniqueness on all tables referenced in these queries
2. Null rates on join keys and key feature source columns
3. Join fan-out: row counts before/after the joins in my feature queries
4. Data freshness on the tables feeding features

Cross-reference against the project requirements in project-specs.md
(especially Phase 3 feature candidates and Phase 5 data freshness requirements).
This is for ML feature engineering — pay special attention to fan-out that would
silently inflate training examples.
Return your full review with query validation results.
```

### Component specifications

Each task in `tasks.yaml` cites one of these specifications through `plan_ref`. Workers see only the referenced sections, so keep each self-contained. Output locations: the confirmed `## Placement` targets; paths below under `<output_dir>` are the new-project default only.

**Spec A. Feature SQL queries** (one task per query file)
   - Location: `<output_dir>/queries/`
   - Name files descriptively: `01_label_definition.sql`, `02_user_features.sql`,
     `03_behavioral_features.sql`, `04_training_dataset.sql`
   - Include header comments:
     ```sql
     -- Project: <project_name>
     -- Query: <description>
     -- Date: <date>
     -- Feature group: <label | user | behavioral | contextual | interaction>
     -- Dependencies: <upstream tables>
     -- Output grain: one row per <entity>
     ```
   - Acceptance: each query runs under `LIMIT 100` and returns the expected shape; row counts before/after joins match the Phase 3 prediction.

**Spec B. Training notebook** at `<output_dir>/notebooks/`, built with the notebook editing tool. It is one file, so notebook tasks are chained with `depends_on` (never parallel) and split by section group: data (Overview, Setup, Feature Engineering, EDA), baseline, candidate(s), analysis and infrastructure. With a Harness experiment plan (Phase 4), the baseline and candidate(s) groups become one "experiments" group that drives the harness (Spec F); approach code lives in the harness, not the notebook.
   - **SQL loading rule.** **Do NOT re-embed SQL as Python strings.** Read `.sql`
     files directly using `Path.read_text()`. Reference files by relative path from
     the notebook location:
     ```python
     from pathlib import Path
     sql = Path("../queries/02_user_features.sql").read_text()
     df = pd.read_sql(sql, conn)
     ```
   - **Overview** (markdown): business problem, model type, key decisions
   - **Setup**: imports, config, random seeds, data loading
   - **Feature Engineering**: feature computation, transformations, encoding
   - **EDA**: target distribution, feature distributions, correlations, class balance
   - **Baseline Model**: train, evaluate, establish floor (Single approach plan only)
   - **Candidate Model(s)**: train, tune, evaluate, compare to baseline (Single approach plan only)
   - **Experiments** (Harness plan): import the runner from `experiments/`, run every enabled approach on the shared split, display the leaderboard and a primary-metric chart, name the decision-rule winner. Model Analysis and Infrastructure Readiness then run on the winner, loaded from the registry by approach_id.
   - **Model Analysis**: feature importance, SHAP values, error analysis
   - **Infrastructure Readiness**: model size, inference time benchmarks,
     serving requirements check
   - **Results Summary**: final metrics, business interpretation, recommendation
   - Acceptance per group:
     - data: data-load and EDA cells execute and produce the expected shape; target distribution matches prior knowledge.
     - baseline: baseline fits and evaluates on held-out data; metrics recorded.
     - candidate: candidate smoke-fits on <=1% of data first (loss decreasing), then full fit; eval metrics beat the baseline floor.
     - experiments (Harness plan): each approach smoke-fits on <=1% of data (loss decreasing or metric computed) before the full run; the leaderboard has one row per enabled approach; the winner matches the Phase 4 decision rule.
     - infra: model size, inference latency and memory measured against the Phase 2 budget.

**Spec C. Requirements file.** `requirements.txt` with all ML dependencies.

**Spec D. Config file** (if applicable). Model hyperparameters, feature lists, thresholds.

**Spec E. Eval results JSON.** After training and evaluating models, the evaluation tasks record structured
   results in the project's `eval-results.json`:
   - Greenfield: `shards/<project_name>/eval-results.json`
   - Iteration: `shards/<project_name>/eval-results.json` (same; the existing service holds only confirmed Placement targets)

   `eval-results.json` is owned by a single sequential chain of tasks (never parallel tasks). The JSON must follow this schema:
   ```json
   {
     "variant": "ml-engineer",
     "projectName": "<project_name>",
     "status": "running",
     "timestamp": "<ISO-8601>",
     "summary": {
       "totalDimensions": 0,
       "passed": 0,
       "failed": 0,
       "overallVerdict": "PENDING"
     },
     "dimensions": [
       { "dimension": "<metric_name>", "metric": "<metric>", "target": 0.85, "actual": null, "unit": "ratio", "verdict": null }
     ],
     "cost": {
       "perRequest": null,
       "per1kTokens": null,
       "monthlyProjected": null,
       "budget": null,
       "currency": "USD"
     },
     "baseline": {
       "model": "<model_type>",
       "metrics": { "<metric>": null }
     },
     "bestCandidate": {
       "model": "<model_type>",
       "metrics": { "<metric>": null },
       "deltas": { "<metric>": null }
     },
     "infrastructure": [
       { "dimension": "Model size", "actual": null, "budget": "<Y>MB", "verdict": null },
       { "dimension": "Inference time", "actual": null, "budget": "<Y>ms", "verdict": null },
       { "dimension": "Memory usage", "actual": null, "budget": "<Y>MB", "verdict": null }
     ]
   }
   ```

   The file is created initially with `status: "running"` and null values. Update it
   as baseline and candidate models are evaluated. When complete, set
   `status: "complete"`, populate all metrics, compute `summary.overallVerdict`
   (PASS if all dimensions pass, FAIL if any fail, PARTIAL if mixed).

   With a Harness plan, fill `baseline` from the leaderboard's baseline row and `bestCandidate` from the decision-rule winner (with `deltas` against the baseline); the leaderboard remains the full record of every approach. Phase 6.5 may still change the winner.

   The lead emits the eval dashboard (always emit, whether or not a UI exists). Emit
   once; afterwards keep updating `eval-results.json` and the panel updates in place:

   Announce the output: call `mcp__plugin_shards_shards__artifact_emit`(type="eval-dashboard", path="<path_to>/eval-results.json", meta={"title": "Eval: <project_name>", "panel_id": "eval-<project_name>"}). Pass meta as an object, not a string.

**Spec F. Experiment harness** (Harness experiment plan only; skip for a Single approach plan). Location `<output_dir>/experiments/`, laid out per Sections B-C of the experiment framework (model variant interface). Read the `experiment_framework` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/experiment_framework.md Tasks follow Section E of the framework: one harness-core task (`__init__.py`, `approaches/__init__.py`, `base.py`, `registry.py`, `run_experiments.py`, `experiments.yaml`), with `experiments.yaml` pre-registering every approach in the Phase 4 plan, then one task per approach (`approaches/<approach_id>.py` only, `depends_on` the core task; these can run in parallel), then the notebook experiments group (`depends_on` every approach task). `experiments.yaml` constraints include the Phase 2 infrastructure budgets (model size, inference latency, memory), and the runner measures them for every approach so the leaderboard's `constraints_pass` column is real.
   Acceptance: core: `python -m py_compile` passes and the runner, given a toy dataset, scores a trivial approach end-to-end and writes `leaderboard.csv`; approach: the class subclasses `Approach`, reads hyperparameters from `params`, and smoke-fits on <=1% of data via the runner.

### Lead loop

Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md governs this phase. Task evidence guidance: Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md (test each component in isolation as its task completes; do not leave run-all until the end).

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

Run the protocol's lead loop over the approved `<output_dir>/tasks.yaml`. ML Engineer specifics:
- **Ordering.** Query tasks can run in parallel; notebook, baseline and candidate tasks follow their `depends_on` order. Harness approach tasks run in parallel once the harness-core task is verified done.
- **Evidence rows** carry measured facts (for example `df.shape = (48211, 47)`, `null rate on join key = 0.00%`).

After the baseline and candidate tasks are verified done, run the results review below as the lead. Then finalize `eval-results.json` (status `complete`, summary verdict computed) and record the final integration evidence row before documenting the phase.

**Applied ML Scientist results review (lead-side step, after the baseline and candidate tasks are verified done).** Consult the Applied ML Scientist to review the
   *actual results*, not just the design. AMS reviewed the plan at Phase 4; this
   is where the plan meets empirical reality. Skip if Phase 4's AMS consultation
   was skipped per the standard-tabular criteria.

   Tell the user: "Getting the Applied ML Scientist back in to review the
   training results — loss curves, eval metrics, model behavior. Design review
   is cheap; results review catches what theory missed."

Before this consult, collect the context the reviewer needs, because it cannot consult further: data-modeller context (grain, entities, relationships) via Consult `data-modeller` (entry `review`): run the `data-modeller-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/review.md first". Task: Grain and relationships for the methodology review. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result. and researcher input via Consult `researcher` (entry `service`): run the `researcher-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/researcher/modes/service.md first". Task: Statistical methodology input for the methodology review. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.. Include both in the task of the consult below.

   Consult `applied-ml-scientist` (entry `review`): run the `applied-ml-scientist-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/applied-ml-scientist/modes/review.md first". Task: Training results review for <project_name>. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

   Brief for the consultant (fill the bracketed fields):

   ```
   I am the ML Engineer shard. I've trained baseline and candidate
   models for <project_name>. You reviewed the design at Phase 4 — now I need
   you to review the actual results.

   Project specs: <path to project-specs.md>
   Eval results: <path to eval-results.json>
   Notebook: <path to training notebook>

   Baseline results:
   - Model: <type>
   - Key metrics: <metric>: <value>, <metric>: <value>

   Best candidate results:
   - Model: <type>
   - Key metrics: <metric>: <value>, <metric>: <value>
   - Delta vs baseline: <delta>

   Training artifacts available:
   - Loss curves: <notebook cell or plot path>
   - Learning curves (train vs val): <notebook cell or plot path>
   - Error analysis: <notebook cell or plot path if present>
   - Feature importance / SHAP: <notebook cell or plot path if present>

   Please review the actual results and flag:
   1. Training dynamics — do loss/learning curves look healthy, or do you see
      signs of underfitting, overfitting, instability, or premature convergence?
   2. Result plausibility — does the baseline-to-candidate lift match what
      the methodology predicted, or is something suspicious (too-good-to-be-true
      metrics, unexplained gaps between validation and test)?
   3. Error structure — does the error analysis reveal any systematic failure
      modes that suggest a methodology adjustment?
   4. Are there concrete next iterations from the literature that would address
      observable gaps in current performance?

   Return a structured ML Science Review per your service-mode format.
   ```

   Apply the Reviewer Verdict Protocol. Append the review to project-specs.md
   under Phase 6 and record its verdict in `## Validation`.

**Statistician claim review of evaluation results (lead-side step, after the Applied ML Scientist results review or, if that was skipped, after the baseline and candidate tasks are verified done).** Any statement that a candidate beats the baseline, that a metric improved, or that one approach wins the leaderboard is a claim on metrics. Follow Read the `stats_review_routing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/stats_review_routing.md; if its Step 2 says both and the Researcher has not reviewed the executed evaluation, run that consult too.

Tell the user: "Getting the Statistician to check whether 'beats baseline' survives an interval. It usually doesn't enjoy this as much as I do."

Consult `statistician` (entry `service`): run the `statistician-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/statistician/modes/service.md first". Task: Claim review of evaluation results for <project_name>. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the ML Engineer shard. Training and evaluation are done for
<project_name>. Eval results: <path to eval-results.json>. Notebook:
<path>. Leaderboard (if harness): <path>. Claims I intend to make:
- <e.g. "candidate X beats baseline on <metric> by <delta>">
- <e.g. "X is the winner on the decision rule">
Evaluation details: test-set size <n>, number of seeds/runs <k>, number of
approaches and metrics compared <m>, whether examples are paired across
models, AR iterations run and DIVERGE branches tried (if any). Please review whether each claim follows from the evidence.
```

Apply Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md. On BLOCKED, do not carry the claim forward: compute what the Statistician asks for (intervals, paired tests, seed variance) or restate the claim, and resubmit once. Append the review to project-specs.md under Phase 6 and add a `## Validation` row `Statistician claim review | APPROVED or NEEDS REVISION with caveats recorded | <verdict> | PASS or FAIL` (FAIL while the verdict is BLOCKED). Show OFFENDS notes to the user as non-blocking style notes.

### Document Phase 6

```markdown
---

## Phase 6: Build Log (ML Engineer)
- **Data Modeller query review:**
  - Verdict: APPROVED | NEEDS REVISION
  - Notes: <summary>
  - Issues addressed: <how resolved or "none raised">
- **Applied ML Scientist results review:** <summary if consulted> | Skipped — Phase 4 AMS review was skipped per standard-tabular criteria
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Tier: Proceed | Proceed with caveats | Halt
  - Training dynamics notes: <healthy | concerns — description>
  - Error structure notes: <systematic failures surfaced or "none">
  - Next-iteration suggestions: <from AMS or "none">
  - Reviewer resolution: Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Statistician claim review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED | NOT APPLICABLE
  - Claims reviewed: <list, e.g. "candidate beats baseline on AUC">
  - Findings: <INVALIDATES / WEAKENS findings and resolution, or "none">
- **Query files:**
  - <file path>: <description>
- **Notebook location:** <file path>
- **Experiment harness:** <<output_dir>/experiments/ — approaches: <approach_id list>; leaderboard winner: <approach_id>> | N/A — Single approach plan
- **Requirements file:** <file path>
- **Config file:** <file path or "N/A">
- **Baseline results:**
  - <metric>: <value>
- **Best candidate results:**
  - Model: <type>
  - <metric>: <value> (improvement over baseline: <delta>)
- **Infrastructure readiness:**
  - Model size: <X>MB (budget: <Y>MB) — Pass | Fail
  - Inference time: <X>ms (budget: <Y>ms) — Pass | Fail
  - Memory usage: <X>MB (budget: <Y>MB) — Pass | Fail
- **Deviations from plan:** <changes and why, or "none">
- **Surprising findings:** <anything unexpected>

```

Evidence rows go in the project's `## Validation` section (schema in `protocols/validation.md`; `gate_request` parses it), not inside this phase section. `task_verify` appends one row per task; hand-write only the integration, harness and Fallback rows:

| Check | Expected | Observed | Pass/Fail | Notes |
|-------|----------|----------|-----------|-------|
| <task id> <component> | <acceptance expected> | <measured facts> | ✓ / ✗ / n/a | <one-line context; required for n/a> |
| <task id> harness: <core or approach_id> | interface per protocol Section C; smoke-fit passes; leaderboard row written | <file path>; <smoke-fit result>; <primary metric> | ✓ / ✗ / n/a | <one-line context; required for n/a> |

**Gate `ml-engineer-phase-6`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="ml-engineer-phase-6", kind="phase", phase="6", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="ml-engineer") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

If Phase 6.5 is applicable for this project (based on the state classification in this phase), Load phase 6-5: call `mcp__plugin_shards_shards__load_phase`(agent="ml-engineer", n="6-5") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions. Otherwise, Load phase 7: call `mcp__plugin_shards_shards__load_phase`(agent="ml-engineer", n="7") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 7. Do not pre-read further phase files.
