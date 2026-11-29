> **Previous:** phase-5.md confirmed
> **Next:** phase-7.md (read only after this phase's gate is confirmed)

---

## Phase 6 — Execute

**Context checkpoint:** Before building, prompt the user:

"Planning's locked — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before dispatching any task.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

Goal: Build the prompts, evaluation harness, integration code, and safety layer as tested components, one task each, under a lead loop. With a Harness experiment plan (Phase 3), every approach in the plan is built behind the experiment harness (Spec H) and scored by the same evaluation.

### Component specifications

Each task in `<output_dir>/tasks.yaml` cites one of these specifications through `plan_ref`. Workers see only the referenced sections, so keep each self-contained. Output locations: the confirmed `## Placement` targets; paths below under `<output_dir>` are the new-project default only.

**Spec A. Prompt files** (one task per prompt) in `<output_dir>/prompts/`. Each prompt file includes a metadata header:
   ```
   # Prompt: <name>
   # Version: <version>
   # Purpose: <what this prompt does>
   # Model: <target model and provider>
   # Date: <date>
   # Evaluation score: <metric: value on test set>
   # Cost per call: ~$<X>
   ```
   Acceptance: the prompt executes against a 3-5 example smoke subset; outputs parse correctly; no runaway token usage. With a Harness plan, each approach that needs its own prompt gets its own versioned prompt file (name it `<approach_id>__<prompt_name>`), so approaches never share a mutable prompt.

**Spec B. Evaluation test set** in `<output_dir>/eval/`. Include: input-output pairs with ground truth, edge cases, adversarial examples, safety test cases (prompt injection attempts, boundary cases).

**Spec C. Evaluation notebook** in `<output_dir>/notebooks/`, built with the notebook editing tool. It is one file, so notebook tasks are chained with `depends_on` (never parallel) and split by section group (execution and scoring; cost; safety; results). Structure:
   - **Overview** (markdown): business problem, AI approach, key decisions
   - **Setup**: imports, config, API keys, test set loading
   - **Prompt Execution**: run prompts against test set, collect outputs. With a Harness plan this section drives the harness instead: import the runner from `experiments/`, run every enabled approach on the same test set, display the leaderboard (quality, cost per request, latency p95 per approach) and name the Phase 4 decision-rule winner. Quality, cost and safety analysis then cover the winner, plus a per-approach summary row.
   - **Automated Scoring**: compute metrics, compare to thresholds
   - **Quality Analysis**: error categorization, failure mode analysis
   - **Cost Analysis**: per-request cost, projected monthly cost at scale
   - **Safety Analysis**: adversarial test results, safety check pass rate
   - **Results Summary**: pass/fail against quality gates, recommendation

   Acceptance per group:
   - scoring: the automated scoring cell computes metrics on a sample; values are in a plausible range (not all-zero, not all-one).
   - cost: per-request cost measured; monthly projection at target volume within budget.
   - safety: the adversarial / prompt-injection subset runs; pass rate computed.

**Spec D. Configuration.** Model selection, temperature, max tokens, retry logic, cost limits.

**Spec E. Integration code** (if applicable). API wrappers, RAG pipeline, agent orchestration. Acceptance: round-trips one real request end-to-end.

**Spec F. Requirements file.** `requirements.txt` with all dependencies.

**Spec G. Eval results JSON.** After the evaluation notebook runs, the evaluation tasks record structured
   results in the project's `eval-results.json` (owned by a single sequential chain of tasks, never parallel ones):
   - Greenfield: `shards/<project_name>/eval-results.json`
   - Iteration: `shards/<project_name>/eval-results.json` (same; the existing service holds only confirmed Placement targets)

   The JSON must follow this schema:
   ```json
   {
     "variant": "ai-engineer",
     "projectName": "<project_name>",
     "status": "running",
     "timestamp": "<ISO-8601>",
     "summary": {
       "totalDimensions": 6,
       "passed": 0,
       "failed": 0,
       "overallVerdict": "PENDING"
     },
     "dimensions": [
       { "dimension": "Correctness", "metric": "<metric>", "target": 0.95, "actual": null, "unit": "ratio", "verdict": null }
     ],
     "cost": {
       "perRequest": null,
       "per1kTokens": null,
       "monthlyProjected": null,
       "budget": null,
       "currency": "USD"
     },
     "prompts": [
       {
         "name": "<prompt_name>", "version": "<version>", "model": "<model>",
         "dimensions": [
           { "dimension": "Correctness", "metric": "<metric>", "target": 0.95, "actual": null, "verdict": null }
         ],
         "costPerCall": null, "costPer1kTokens": null, "latencyP95ms": null
       }
     ],
     "safety": {
       "promptInjection": { "passRate": null, "total": 0 },
       "adversarialInputs": { "passRate": null, "total": 0 }
     }
   }
   ```

   The file is created initially with `status: "running"` and null values. Update it
   as each dimension is evaluated (Studio, if open, shows each update live).
   When all dimensions are complete, set `status: "complete"`, compute
   `summary.passed`, `summary.failed`, and `summary.overallVerdict`
   (PASS if all pass, FAIL if any fail, PARTIAL if mixed).
   With a Harness plan, write one `prompts[]` entry per approach (`name` = the approach_id, `version` = its prompt version, `model` = its model tier from `experiments.yaml`), and compute the top-level `dimensions` and `cost` for the decision-rule winner. The leaderboard remains the full record of every approach.

   The lead always emits the eval dashboard panel (emit once; the file is updated as
   dimensions complete):

   Announce the output: call `mcp__plugin_shards_shards__artifact_emit`(type="eval-dashboard", path="<path_to>/eval-results.json", meta={"title": "Eval: <project_name>", "panel_id": "eval-<project_name>"}). Pass meta as an object, not a string.

**Spec H. Experiment harness** (Harness experiment plan only; skip for a Single approach plan). Location `<output_dir>/experiments/`, laid out per Sections B-C of the experiment framework, using the AI variant interface (`run(example) -> {output, input_tokens, output_tokens, latency_ms}`). Read the `experiment_framework` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/experiment_framework.md Tasks follow Section E of the framework: one harness-core task (`__init__.py`, `approaches/__init__.py`, `base.py`, `registry.py`, `run_experiments.py`, `experiments.yaml`), with `experiments.yaml` pre-registering every approach in the Phase 3 experiment plan, then one task per approach (`approaches/<approach_id>.py` only, `depends_on` the core task and that approach's prompt-file task; approach tasks can run in parallel), then the evaluation notebook's execution group (`depends_on` every approach task). The runner scores every approach with the Phase 4 scoring pipeline (same test set, same metrics, same judge if any), records cost per request and latency p95, applies the Phase 4 cost and latency budgets as constraints, and writes `leaderboard.csv` and `leaderboard.md`. Model tier, temperature and similar settings live in each approach's `params`, never hard-coded.
   Acceptance: core: `python -m py_compile` passes and the runner scores a stub approach on 3 examples end-to-end, writing `leaderboard.csv`; approach: the class subclasses `Approach`, loads its prompt from `prompts/`, and runs on a 3-5 example smoke subset with outputs that parse and no runaway token usage.

### Lead loop

Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md governs this phase. Task evidence guidance: Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md (test each component in isolation as its task completes; do not leave run-all until the end).

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

1. **Load the task list** approved at the plan gate (`<output_dir>/tasks.yaml`) and validate it with `tasks_set`. Each task cites a specification above through `plan_ref`.
2. **Dispatch** ready tasks with `task_dispatch`, in parallel up to the cap of 3. Prompt and test-set tasks can run in parallel; notebook and integration tasks follow their `depends_on` order. Harness approach tasks run in parallel once the harness-core task and their prompt files are verified done.
3. **Receive** each worker's result via `task_report`.
4. **Verify before it counts.** Re-run (or independently check) the acceptance command, compare with the `plan_ref` specification, then write an evidence row to the `## Validation` Evidence table (Check = task id + component, Expected, Observed, Pass/Fail), with measured facts (for example `df.shape = (48211, 47)`, `pass rate = 0.96`). Never mark a task done on the worker's word alone.
5. **On failure**, re-dispatch the task with the failure output as feedback, at most 2 retries; then stop and ask the user with a summary.
6. **Deviations.** If a worker reports a deviation or the plan cannot be met, pause dependent tasks and follow Read the `plan_drift` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md; amend the plan or task list only through a confirmed gate.
7. **Continue** dispatching tasks unblocked by tasks you have verified as done.
8. You write no build code yourself unless a task is marked `delegate: inline`.

When all tasks are verified done, finalize `eval-results.json` (status `complete`, passed/failed counts and overall verdict computed), record the final integration evidence row in `## Validation`, then document the phase and raise the gate.

### Document Phase 6

```markdown
---

## Phase 6: Build Log (AI Engineer)
- **Prompt files:**
  - <file path>: <description, version, model>
- **Evaluation test set:**
  - Location: <file path>
  - Size: <N examples>
  - Edge cases: <N>
  - Adversarial cases: <N>
- **Evaluation notebook:** <file path>
- **Experiment harness:** <<output_dir>/experiments/ — approaches: <approach_id list>; leaderboard winner: <approach_id>> | N/A — Single approach plan
- **Requirements file:** <file path>
- **Config file:** <file path or "N/A">
- **Evaluation results:**
  | Dimension | Metric | Target | Actual | Pass/Fail |
  |-----------|--------|--------|--------|-----------|
  | Correctness | <metric> | <target> | <value> | Pass/Fail |
  | Relevance | <metric> | <target> | <value> | Pass/Fail |
  | Safety | <metric> | <target> | <value> | Pass/Fail |
  | Format | <metric> | <target> | <value> | Pass/Fail |
  | Latency | <p95> | <target> | <value> | Pass/Fail |
  | Cost | <per-request> | <budget> | <actual> | Pass/Fail |
- **Cost projection:**
  - Per request: $<X>
  - Monthly at projected volume: $<X>
- **Safety test results:**
  - Prompt injection: <pass rate>
  - Adversarial inputs: <pass rate>
  - Content filtering: <pass rate>
- **Deviations from plan:** <changes and why, or "none">
- **Failure modes discovered:** <categories and frequency>
- **Surprising findings:** <anything unexpected>

```

Evidence rows go in the project's `## Validation` section (schema in `protocols/validation.md`; `gate_request` parses it), not inside this phase section. `task_verify` appends one row per task; hand-write only the integration, harness and Fallback rows:

| Check | Expected | Observed | Pass/Fail | Notes |
|-------|----------|----------|-----------|-------|
| <task id> <component> | <acceptance expected> | <measured facts> | ✓ / ✗ / n/a | <one-line context; required for n/a> |
| <task id> harness: <core or approach_id> | interface per protocol Section C; smoke subset runs and parses; leaderboard row written | <file path>; <smoke result>; <primary metric, cost/request, p95> | ✓ / ✗ / n/a | <one-line context; required for n/a> |

**Gate `ai-engineer-phase-6`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="ai-engineer-phase-6", kind="phase", phase="6", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="ai-engineer") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 7: call `mcp__plugin_shards_shards__load_phase`(agent="ai-engineer", n="7") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 7. Do not pre-read further phase files.
