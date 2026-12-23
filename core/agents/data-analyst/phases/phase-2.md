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

{{consult data-scientist entry=review task="Review analysis plan for [project]"}}

Brief for the consultant (fill the bracketed fields):

```
I am the Data Analyst shard. I've planned an adhoc analysis for [topic].
Here is my analysis plan:
[include the query outlines]
Please review: Does this approach make sense for the question being asked?
Are there obvious gaps or better approaches? Any concerns about the data
sources or methodology? Keep the review brief and focused.
```

**Stats review routing:** follow {{protocol stats_review_routing}}. At the plan stage this is a method review, so the Researcher consult below is the default. If the plan already commits to claims the protocol counts as heavy (a decision threshold, causal language, several metrics or segments to compare), also run the Statistician consult from that protocol (entry `advise`, since there are no results yet) and record both. After the Researcher consult, apply the protocol's Step 4 to anything it lists under "Claims for the Statistician".

**Request Researcher review of statistical assumptions:**

Tell the user: "Let me loop in the Researcher to check the statistical assumptions. Quick call, then we'll proceed."

Before this consult, collect data-modeller context (grain, entities, relationships) for the data under review: {{consult data-modeller entry=review task="Grain and relationships for the researcher review"}} Pass that context in the task of the researcher consult below.


{{consult researcher entry=service task="Review statistical assumptions for [project]"}}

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
For both reviews, triage their findings per {{protocol finding_triage}}: address the Must fix now ones and record the Follow-ups under `## Follow-ups`.

**BI Engineer flag (visualization output):**
If the definition of done (set in Phase 0) includes a chart, graph, or any visual
output, consult the BI Engineer for chart design review:

Tell the user: "The output includes a visualization — getting the BI Engineer to weigh in on chart type and design. One sec."

{{consult bi-engineer entry=review task="Chart design review for [project]"}}

Brief for the consultant (fill the bracketed fields):

```
I am the Data Analyst shard working on an adhoc analysis for [topic].
The output will include a visualization. Here is what I'm planning to display:
[include the query outline and intended visualization — chart type, axes, measures]
Please review: Is this the right chart type for this data? Any design or clarity
recommendations? Keep the review brief and focused — this is a quick analysis output.
```

Present the BI Engineer's feedback to the user. Before proceeding to execution,
triage its recommendations per {{protocol finding_triage}}: apply the Must fix now
ones and record the Follow-ups under `## Follow-ups`.

**Escalation check:** If the Data Scientist suggests this needs deeper analysis,
tell the user: "The Data Scientist thinks this needs more depth. Should we escalate?"

### Decompose the plan into tasks

Turn the plan just agreed into `shards/<project_name>/tasks.yaml`: one task per query (plus one for the output/visual if any). Each task needs an id, goal, `plan_ref` (the section of `project-specs.md` it implements), inputs, `owned_paths` (no overlap between tasks that can run in parallel), an acceptance command with the expected evidence, `depends_on`, `worker` (this agent), `phase` (3), and size (60 or less). With two or fewer tasks, set `delegate: inline` on them.
Validate the list with the tasks_set tool; the rules are in {{protocol delegated_build}}. Add the `### Task list` table to the Phase 2 section of `project-specs.md` (see the template below) so the user can check plan and tasks together. The tasks are executed in Phase 3.

**Placement:** propose where each deliverable lands in a `## Placement` section of `project-specs.md`, and pass those paths as `targets` on this phase's `gate_request` so they are recorded with the plan ({{protocol placement}}).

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

### Final spec review

{{protocol spec_review}} The implementation reviewer for this spec is a fresh instance of your own role, in its own context and never in this conversation:

{{consult data-analyst entry=review task="SPEC REVIEW of <project_name> before sign-off"}}

Request the gate below only when the review record says `Ready for approval: Yes`, whatever `gates.policy` is.

**If the Outcome is `Spec`** (header of `project-specs.md`), this gate ends the work: {{protocol spec_only}}

Before the gate, summarize the plan and state the task count and the path `shards/<project_name>/tasks.yaml`, so the user can check plan and task list together.

{{gate kind=phase}}

With Outcome `Spec`, pass `requires_human: true` on this call and wait for the user before any query is written. Otherwise, under the default `advisory` policy this gate comes back as a notice: tell the user in one line that the plan and task list are recorded, and continue. If it comes back `pending` (a stricter policy, or failing evidence), wait for their confirmation.

---

## When this gate is confirmed

**Outcome `Spec`:** stop here. Load no build phase. Otherwise:

{{phase 3}} in full and follow its instructions starting from Phase 3. Do not pre-read further phase files.
