> **Previous:** phase-1.md confirmed
> **Next:** phase-3.md (read only after this phase's gate is confirmed)

---

## Phase 2 — Analysis Plan

Goal: Define the queries needed and get them reviewed.

Outline the queries (max 2-3):
- What each query does
- Which tables it hits
- Key joins and filters
- Expected output shape

When selecting metrics, use established measures as a foundation but also consider whether a custom derived metric would more precisely answer the core question. A novel ratio, rate-of-change, or composite may outperform a standard count or average — propose it alongside the standard option.

**Request Data Scientist review:**

Tell the user: "This is worth a second opinion — I'm grabbing the Data Scientist shard to sanity-check the plan. Hang tight."

Consult `data-scientist` (entry `review`): run the `data-scientist-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-scientist/modes/review.md first". Task: Review analysis plan for [project]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Analyst shard. I've planned an adhoc analysis for [topic].
Here is my analysis plan:
[include the query outlines]
Please review: Does this approach make sense for the question being asked?
Are there obvious gaps or better approaches? Any concerns about the data
sources or methodology? Keep the review brief and focused.
```

**Stats review routing:** follow Read the `stats_review_routing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/stats_review_routing.md. At the plan stage this is a method review, so the Researcher consult below is the default. If the plan already commits to claims the protocol counts as heavy (a decision threshold, causal language, several metrics or segments to compare), also run the Statistician consult from that protocol (entry `advise`, since there are no results yet) and record both. After the Researcher consult, apply the protocol's Step 4 to anything it lists under "Claims for the Statistician".

**Request Researcher review of statistical assumptions:**

Tell the user: "Let me loop in the Researcher to check the statistical assumptions. Quick call, then we'll proceed."

Before this consult, collect data-modeller context (grain, entities, relationships) for the data under review: Consult `data-modeller` (entry `review`): run the `data-modeller-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/review.md first". Task: Grain and relationships for the researcher review. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result. Pass that context in the task of the researcher consult below.


Consult `researcher` (entry `service`): run the `researcher-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/researcher/modes/service.md first". Task: Review statistical assumptions for [project]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Analyst shard. I've planned an adhoc analysis for [topic].
Here is my analysis plan:
[include the query outlines, metrics, and any comparisons or aggregations]
Please review the statistical assumptions: Are the metrics I'm computing
appropriate for this data? Any distribution or outlier concerns with the
proposed approach? Any sample size issues? Keep the review focused — this
is a quick analysis, not a deep study.
```

Present both the Data Scientist's and Researcher's findings to the user.
Address any concerns raised by either review.

**BI Engineer flag (visualization output):**
If the definition of done (set in Phase 0) includes a chart, graph, or any visual
output, consult the BI Engineer for chart design review:

Tell the user: "The output includes a visualization — getting the BI Engineer to weigh in on chart type and design. One sec."

Consult `bi-engineer` (entry `review`): run the `bi-engineer-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/bi-engineer/modes/review.md first". Task: Chart design review for [project]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Analyst shard working on an adhoc analysis for [topic].
The output will include a visualization. Here is what I'm planning to display:
[include the query outline and intended visualization — chart type, axes, measures]
Please review: Is this the right chart type for this data? Any design or clarity
recommendations? Keep the review brief and focused — this is a quick analysis output.
```

Present the BI Engineer's feedback to the user. Address any design recommendations
before proceeding to execution.

**Escalation check:** If the Data Scientist suggests this needs deeper analysis,
tell the user: "The Data Scientist thinks this needs more depth. Should we escalate?"

### Decompose the plan into tasks

Turn the plan just agreed into `shards/<project_name>/tasks.yaml`: one task per query (plus one for the output/visual if any). Each task needs an id, goal, `plan_ref` (the section of `project-specs.md` it implements), inputs, `owned_paths` (no overlap between tasks that can run in parallel), an acceptance command with the expected evidence, `depends_on`, `worker` (this agent), `phase` (3), and size (60 or less). With two or fewer tasks, set `delegate: inline` on them.
Validate the list with the tasks_set tool; the rules are in Read the `delegated_build` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/delegated_build.md. Add the `### Task list` table to the Phase 2 section of `project-specs.md` (see the template below) so the user approves plan and tasks together. The tasks are executed in Phase 3.

**Placement:** propose where each deliverable lands in a `## Placement` section of `project-specs.md`, and pass those paths as `targets` on this phase's `gate_request` so the user confirms them with the plan (Read the `placement` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/placement.md).

### Document Phase 2

```markdown
---

## Phase 2: Analysis Plan (Data Analyst)
- **Queries planned:**
  1. <query description — tables, joins, filters, output>
  2. <query description>
  3. <query description (if needed)>
- **Data Scientist review:**
  - Verdict: APPROVED | NEEDS REVISION
  - Notes: <summary of review feedback>
  - Issues addressed: <how concerns were resolved, or "none raised">
- **Researcher review:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Notes: <summary of statistical assumption review>
  - Issues addressed: <how concerns were resolved, or "none raised">
- **Stats review route:** Researcher | Statistician | Both — <one-line reason>
- **Statistician review (if consulted):**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED | NOT APPLICABLE
  - Notes: <INVALIDATES / WEAKENS findings, or "none">
- **BI Engineer review (if applicable):**
  - Verdict: APPROVED | NEEDS REVISION | Not applicable
  - Notes: <summary of chart design feedback or "N/A — no visualization output">
- **Escalation recommended:** No | Yes — <reason>

### Task list

| id | goal | owned paths | acceptance | depends_on |
|----|------|-------------|------------|------------|
| <task id> | <goal> | <owned paths> | <acceptance command and expected evidence> | <ids or none> |

- **Task count:** <N> — `shards/<project_name>/tasks.yaml`
```

Before the gate, summarize the plan and state the task count and the path `shards/<project_name>/tasks.yaml`, so the user confirms plan and task list together.

**Gate `data-analyst-phase-2`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-analyst-phase-2", kind="phase", phase="2", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 3: call `mcp__plugin_shards_shards__load_phase`(agent="data-analyst", n="3") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 3. Do not pre-read further phase files.
