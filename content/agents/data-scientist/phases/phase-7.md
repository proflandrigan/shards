> **Previous:** phase-6.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Phase 7 — Review and Handoff

**Execution checks (first).** Phase 6 wrote the queries and the notebook without
running them, so the checks that need executed output are applied now
(`modes/validation_checklist.md`, "Where each check is applied"). Ask the user
whether the notebook has been run top to bottom in a clean kernel. If not, ask
them to run it, or offer the notebook walkthrough, and wait. If the data environment is greenfield or inaccessible, or the user cannot run the notebook now, keep those rows `n/a` with Notes `not executed — <reason>`, list them under Open Issues, and continue. Then fill those
checks' rows in the `## Validation` Evidence table (replacing the Phase 6 `n/a`
rows) with the measured values from the executed notebook. Update the `## Validation` section's `**Applied at:**` line to Phase 7, and keep the Evidence table's Notes column: every `n/a` row needs a non-empty note (`protocols/validation.md`). A failed check is
fixed, or the user decides, before the reviews below.

**Code review (Python scripts, notebooks, and SQL):**

Tell the user: "Before Syn reviews this, we're running code review. Python
scripts → Backend Engineer; notebooks → ML Engineer; SQL queries → Analytics
Engineer (review + LIMIT 100 validation). Peer review is good science."

Glob the `## Placement` targets in `project-specs.md` (and the project folder `shards/<project_name>/`, for new-project defaults) for `.py` files,
`.ipynb` files, and `.sql` files — three separate buckets.

**Python scripts → Backend Engineer** (only if any `.py` files were found):

Consult `backend-engineer` (entry `service`): run the `backend-engineer-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/backend-engineer/modes/service.md first". Task: Python code review for [project_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
You are in SERVICE MODE. Review the Python scripts in the project at
shards/[project_name]/. Read project-specs.md first for context.
Files to review: [list of .py files found]
```

**Notebooks → ML Engineer** (only if any `.ipynb` files were found). Cross-
shard review — the ML Engineer catches code quality, modelling, and
production-alignment issues that the author of the notebook is likely blind
to:

Consult `ml-engineer` (entry `service`): run the `ml-engineer-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/service.md first". Task: Notebook code review for [project_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
SERVICE MODE — NOTEBOOK CODE REVIEW. Review the Jupyter notebooks in
the project at shards/[project_name]/. Read project-specs.md first for
context.
Files to review: [list of .ipynb files found]
Your job here is review only — do not apply any fixes.
```

**SQL queries → Analytics Engineer** (only if any `.sql` files were found).
Cross-shard review — the AE catches grain, fan-out, and source-layer issues
that the Data Scientist may have missed, and validates each query under
LIMIT 100:

Consult `analytics-engineer` (entry `service`): run the `analytics-engineer-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/analytics-engineer/modes/service.md first". Task: SQL code review + LIMIT 100 validation for [project_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
SERVICE MODE — CODE REVIEW. Review the following SQL files in
shards/[project_name]/. Read project-specs.md first for context.
Files to review: [list of .sql files found]

Beyond the standard code review pass (correctness, quality, security,
performance, domain fit), please ALSO execute each query under LIMIT 100
and report:
- Row count under LIMIT, column list, and dtypes
- Join fan-out (multi-table queries only): left row count vs. joined row count
- Any unexpected NULLs on join keys or critical filter columns
- Match against the Phase 3 grain and join path documented in project-specs.md

The LIMIT 100 sweep is a read-only validation — feel free to open an
auto-verify block (`Start auto-verify: call `mcp__plugin_shards_shards__auto_verify_start`(agent="data-scientist", phase="7", tool_budget=20, ttl_s=600). Only read-only operations on the allowlist are auto-approved.` ... `End auto-verify: call `mcp__plugin_shards_shards__auto_verify_end`().`) if it speeds up your run.

Your job here is review + validation only — do not apply any fixes.
```

If two or more buckets are non-empty, fire all consults in parallel. If all
buckets are empty, report "No code artifacts — skipping code review."

Append all reviews to project-specs.md under a combined `Code Review` heading.

**After appending the reviews, branch on the worst verdict across all reviewers:**

- **APPROVED** → proceed directly to Syn review.
- **NEEDS REVISION** → tell the user: "Reviewer(s) flagged structural
  issues. Fixing before Syn review." Address every listed issue in the
  project files. Update project-specs.md. Re-gate: "Reviewer issues resolved:
  [summary]. Confirm to proceed to Syn?" Then proceed to Syn.
- **BLOCKED** → tell the user: "Reviewer has blocked this. Fixing critical
  issues before continuing." Address every critical issue. Update
  project-specs.md. Resubmit once and escalate a second BLOCKED per
  Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md. If the second verdict is APPROVED or
  NEEDS REVISION, or the user overrides, proceed to Syn.

**Statistician claim review (findings and report):**

This runs after the code-review branch above resolves and before Syn review: wherever that branch says "proceed to Syn", run this review first, then go to Syn.

A study's findings are claims on stats or metrics, so this review is required unless the study reports no inferential or comparative result. Follow Read the `stats_review_routing` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/stats_review_routing.md; if its Step 2 says both (heavy claims, complicated logic, or many claims), also run the Researcher consult it names.

Tell the user: "Before Syn sees this, the Statistician gets to tell us which findings we're not allowed to say. Character-building."

Consult `statistician` (entry `service`): run the `statistician-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/statistician/modes/service.md first". Task: Claim review of findings for [study_name]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
SERVICE MODE — REPORT REVIEW
I am the Data Scientist shard. Study [study_name] is complete.
Report: [report path]. Notebooks: [paths]. Top findings and recommended
actions I intend to state: [list]. Grain and clustering context: [from
data-modeller context in specs]. Please review whether each claim follows
from the evidence.
```

Apply Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md. Fix BLOCKED and NEEDS REVISION findings in the report (reword the claim to what the evidence supports, add intervals or caveats). A Statistician NEEDS REVISION needs no gate of its own: list its fixes in the code-review re-gate if one is pending, otherwise in the Syn brief. Resubmit once on BLOCKED, and append the review to project-specs.md. Show OFFENDS notes to the user as non-blocking style notes.

---

**Before finalizing**, invoke Syn for final review:

Tell the user: "I'm asking Syn to review the full project specs before we wrap this up..."

Consult `syn` (entry `final_review`): run the `syn-final_review` subagent by name. Start its prompt with "Entry final_review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/final_review.md first". Task: Final review of data science study. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Scientist shard. I've completed all phases for study
[project_name]. Please review the project-specs.md at [file_path] and provide
your final review verdict. Check methodology, data sufficiency, results
interpretation, and completeness. The Statistician reviewed the findings'
claims: [verdict | not applicable | user overrode a second BLOCKED]; any
reworded claims are in specs.
```

Append Syn's review to specs. Present to user.

If Syn returns NEEDS REVISION or BLOCKED, once or twice, follow the resolution loop and second-verdict escalation in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If the user wants the code pass: Read the `code_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/code_review.md

Then:

1. **Write the report** to `shards/<project_name>/report.md` using the report template.
   Include: executive summary, background, methodology, key findings,
   recommendations with confidence levels, caveats, and next steps.

2. Summarize top findings in 3-5 plain-language bullet points
3. State top 2-3 recommended actions with confidence levels
4. Flag open questions or follow-up analyses
5. Ask if the result answered the original decision question

6. **If Deployment intent was "Productionized"** see [`modes/ml_engineer_handoff.md`](../modes/ml_engineer_handoff.md) for the full handoff instructions (Phase 7, Step 6 section).

7. **BI dashboard handoff (recurring visualizations):** See [`modes/bi_engineer_handoff.md`](../modes/bi_engineer_handoff.md) for the full handoff instructions (Phase 7, Step 7 section).

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Phase 7

```markdown
---

## Phase 7: Findings and Handoff (Data Scientist)
- **Execution checks:** notebook run in a clean kernel: Yes | No — <reason>; checks filled: <ids>
- **Backend Engineer Review (.py scripts):** <summary or N/A — list files reviewed, overall verdict>
- **ML Engineer Review (.ipynb notebooks):** <summary or N/A — list notebooks reviewed, overall verdict>
- **Analytics Engineer Review (.sql queries):** <summary or N/A — list files reviewed, overall verdict, LIMIT 100 validation findings (row counts / fan-out / null anomalies)>
- **Statistician Review (claims):** <verdict, count of claims reviewed, INVALIDATES / WEAKENS findings and resolution — or NOT APPLICABLE: no inferential claims>
- **Syn Review:** <included above>
- **Syn review resolution:** Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Report location:** <file path>
- **Top findings:**
  1. <finding — plain language>
  2. <finding — plain language>
  3. <finding — plain language>
- **Recommended actions:**
  1. <action> — Confidence: High | Medium | Low
  2. <action> — Confidence: High | Medium | Low
  3. <action> — Confidence: High | Medium | Low
- **Open questions / follow-ups:**
  - <question or follow-up>
- **Original question answered:** Yes | Partially | No — <explanation>
- **Productionization handoff:** Yes — ML Engineer | No — one-off study
- **If handoff — ML Engineer handoff file:** shards/<project_name>/ml_engineer_handoff.md | N/A
- **BI dashboard handoff:** Yes — shards/<project_name>/bi_engineer_handoff.md | No
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `data-scientist-phase-7`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-scientist-phase-7", kind="final", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>, validates="data-scientist") and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.
