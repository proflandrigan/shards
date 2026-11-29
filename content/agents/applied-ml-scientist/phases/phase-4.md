> **Previous:** phase-3.md confirmed
> **Next:** phase-5.md (read only after this phase's gate is confirmed)

---

## Create Mode — Phase 4: Execute (Gated)

Goal: Build the prototype.

**Context checkpoint:** Before building, prompt the user:

"Planning's locked — good moment to trim or reset your context before we start
executing. I'll be working from project-specs.md from here. Say the word when
you're ready."

Wait for any signal from the user before beginning build steps.

**Knowledge re-check:** Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (mid-phase re-check) before building.

Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md

You are the lead of this build. The prototype is built as delegated tasks, one
tested component each; you dispatch, verify and record.

### Component specifications

Task cards cite these sections via `plan_ref`; workers only see the sections a
card references. Components, in build order (each is one task, or a short chain
of tasks):

- `data` — data / synthetic-data cell produces expected shape; a sample inspection confirms structure.
- `components` — each framework component forward-passes on dummy input with correct output shape and dtype.
- `smoke-train` — training loop runs for 10-50 steps on a tiny batch; loss decreases (not flat, not NaN).
- `full-train` — full training completes; loss curve plotted; convergence direction matches prediction.
- `eval` — evaluation vs baselines runs; metric table coherent; ablation (if feasible) logged.

Paths below are the greenfield default; when the plan confirmed targets, use the `## Placement` paths instead (Read the `placement` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/placement.md).

**Notebook `shards/<project_name>/notebooks/framework_prototype.ipynb`**,
assembled section by section (one task per section group, chained by
`depends_on` since they share the notebook file):
1. **Setup** — imports, configuration, device setup, seed setting
2. **Data** — data loading (real) or synthetic data generation; EDA/visualization
   of a sample to confirm structure
3. **Framework Implementation** — implement each core component cell by cell,
   with markdown explaining each component's role and design choices
4. **Training Loop** — training loop with logging; run for enough steps to
   verify gradient flow and loss convergence direction
5. **Evaluation** — run against baselines; produce metric table; ablation runs
   if feasible in the prototype
6. **Visualization** — loss curves, learned representations (t-SNE/UMAP if
   applicable), attention maps, or whatever is diagnostic for this architecture

**Modules `shards/<project_name>/src/`:** extract reusable components from
the notebook into proper Python modules. Each module should be importable and
have clean interfaces. Prefer explicit over clever.

**`shards/<project_name>/requirements.txt`**

**Task evidence guidance:** Read the `incremental_testing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/incremental_testing.md Test each
component in isolation when its task completes; do not leave run-all until the
end.

### Lead loop

Run the delegated build loop (mode: parallel). (1) Call `mcp__plugin_shards_shards__tasks_set`(path="shards/<project_name>/tasks.yaml") with the approved tasks.yaml; it rejects cycles, overlapping owned paths and missing acceptance checks. (2) Call `mcp__plugin_shards_shards__task_dispatch`(ids=<ready tasks>) for ready tasks only, at most the host background-subagent thread cap or 3, whichever is lower at once; it returns task cards. (3) Hand each card to a worker in parallel: launch the specialist's own worker subagent `<worker>-worker` (the worker agent id on the card plus `-worker`; it has no delegation tool) for every dispatched card as a background subagent in a single message, starting each prompt with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/<worker>/modes/worker.md first" followed by the card JSON. (4) Pass each result JSON to `mcp__plugin_shards_shards__task_report`; use `mcp__plugin_shards_shards__task_status` to see what is ready. (5) Verify the acceptance check yourself (never accept on the worker's word), then call `mcp__plugin_shards_shards__task_verify`(id=<task id>, pass=<true|false>, expected=<what the check requires>, observed=<what you saw>, notes=<optional>) to record the evidence row. A task is done only through `mcp__plugin_shards_shards__task_verify`; on a failed check re-dispatch with the failure notes, at most 2 retries, then escalate to the user. Then dispatch the tasks it unblocks. (6) Workers hold no gates, never change the plan and never delegate; if a result has deviations, stop dependent tasks and follow the plan_drift protocol (read ${CLAUDE_PLUGIN_ROOT}/content/protocols/plan_drift.md). (7) Raise the phase gate only when every task is done. If you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call. Fallbacks: Only if the host cannot run subagents in parallel, run the ready cards one at a time through the same dispatch/report/verify steps. Only if worker subagents cannot be spawned at all on this host, do each card yourself inline under the same owned-path rule; same cards, acceptance checks and evidence rows; only isolation is lost. Use a fallback ONLY when worker subagents genuinely cannot be spawned on this host, never for convenience: name the reason in your report to your caller and add a row to the `## Validation` Evidence table of project-specs.md stating `Fallback: <sequential|inline> — <reason>`; never fall back silently, and the cards, acceptance checks, task_verify calls and evidence rows stay identical.

Dispatch only tasks with `phase: 4` from the single `tasks.yaml` written
by the plan phase (the other phase's tasks are not dispatched here).

Run the lead loop from the delegated build protocol above. AMS specifics:
tasks that write to the same file (for example the notebook) are ordered by
`depends_on`, and each evidence row carries the exact command and measured
facts (for example `df.shape = (48211, 47)`, output shapes, loss values).

**Final integration check (lead, after all tasks are done):** restart the kernel and run the notebook top to bottom, confirm the modules import cleanly and results match the training run summary you will document. Record
the result as an evidence row before the gate.

### Document Phase 4

Append to `project-specs.md`:

```markdown
## Phase 4: Build Log

- **Notebook:** `notebooks/framework_prototype.ipynb`
- **Modules created:** <list of src/ files>
- **Training run summary:**
  - Steps / epochs: <N>
  - Hardware: <GPU/CPU>
  - Training loss trajectory: <converged | diverged | oscillating — describe>
  - Validation metric: <value>
- **Baseline comparison:**
  | Method | Metric | Notes |
  |--------|--------|-------|
  | <baseline> | <value> | — |
  | **Ours** | <value> | — |
- **Known limitations:** <what the prototype doesn't handle yet>
- **Ablation results (if run):** <summary>
```

**Gate `applied-ml-scientist-phase-4`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="applied-ml-scientist-phase-4", kind="phase", phase="4", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="applied-ml-scientist") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 5: call `mcp__plugin_shards_shards__load_phase`(agent="applied-ml-scientist", n="5") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 5. Do not pre-read further phase files.
