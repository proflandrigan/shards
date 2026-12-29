> **Previous:** phase-6.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Phase 7 — Review and Handoff

**Execution checks (first).** Phase 6 wrote the queries and the notebook without
running them, so the checks that need executed output are applied now
(`modes/validation_checklist.md`, "Where each check is applied"). Ask the user
whether the notebook has been run top to bottom in a clean kernel. If not, ask
them to run it, or offer to run it with `notebook_start` and `notebook_run_all`, and wait. If the data environment is greenfield or inaccessible, or the user cannot run the notebook now, keep those rows `n/a` with Notes `not executed — <reason>`, list them under Open Issues, and continue. Then fill those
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

{{consult backend-engineer entry=service task="Python code review for [project_name]"}}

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

{{consult ml-engineer entry=service task="Notebook code review for [project_name]"}}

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

{{consult analytics-engineer entry=service task="SQL code review + LIMIT 100 validation for [project_name]"}}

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
auto-verify block (`{{auto_verify start tool_budget=20 ttl=600}}` ... `{{auto_verify end}}`) if it speeds up your run.

Your job here is review + validation only — do not apply any fixes.
```

If two or more buckets are non-empty, fire all consults in parallel. If all
buckets are empty, report "No code artifacts — skipping code review."

Append all reviews to project-specs.md under a combined `Code Review` heading.

**After appending the reviews, branch on the worst verdict across all reviewers:**

- **APPROVED** → record any listed Follow-ups under `## Follow-ups`, then proceed directly to Syn review.
- **NEEDS REVISION** → tell the user: "Reviewer(s) flagged structural
  issues. Fixing before Syn review." Triage the findings per {{protocol finding_triage}}:
  address every Must fix now issue in the project files and record the
  Follow-ups under `## Follow-ups` without building them. Update project-specs.md. Re-gate: "Reviewer issues resolved:
  [summary]. Confirm to proceed to Syn?" Then proceed to Syn.
- **BLOCKED** → tell the user: "Reviewer has blocked this. Fixing critical
  issues before continuing." Address every critical issue. Update
  project-specs.md. Resubmit once and escalate a second BLOCKED per
  {{protocol reviewer_verdict}}. If the second verdict is APPROVED or
  NEEDS REVISION, or the user overrides, proceed to Syn. Triage the findings of both reviews per {{protocol finding_triage}} and record the Follow-ups under `## Follow-ups`.

**Statistician claim review (findings and report):**

This runs after the code-review branch above resolves and before Syn review: wherever that branch says "proceed to Syn", run this review first, then go to Syn.

A study's findings are claims on stats or metrics, so this review is required unless the study reports no inferential or comparative result. Follow {{protocol stats_review_routing}}; if its Step 2 calls for two reviews (heavy claims or complicated logic), run the consult below twice as independent fresh instances.

Tell the user: "Before Syn sees this, the Statistician gets to tell us which findings we're not allowed to say. Character-building."

{{consult statistician entry=service task="Claim review of findings for [study_name]"}}

Brief for the consultant (fill the bracketed fields):

```
SERVICE MODE — REPORT REVIEW
I am the Data Scientist shard. Study [study_name] is complete.
Report: [path, or "not written yet"]. Findings: [project-specs.md path]. Notebooks: [paths]. Top findings and recommended
actions I intend to state: [list]. Grain and clustering context: [from
data-modeller context in specs]. Please review the method as executed and whether
each claim follows from the evidence.
```

Apply {{protocol reviewer_verdict}}. Fix BLOCKED and NEEDS REVISION findings in project-specs.md, and in the report if it is already written (reword the claim to what the evidence supports, add intervals or caveats). A Statistician NEEDS REVISION needs no gate of its own: list its fixes in the code-review re-gate if one is pending, otherwise in the Syn brief. Resubmit once on BLOCKED, and append the review to project-specs.md. Show OFFENDS notes to the user as non-blocking style notes.

---

**Before finalizing**, invoke Syn for final review:

Tell the user: "I'm asking Syn to review the full project specs before we wrap this up..."

{{consult syn entry=final_review task="Final review of data science study"}}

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

If Syn returns NEEDS REVISION or BLOCKED, once or twice, follow the resolution loop and second-verdict escalation in {{protocol syn_review_resolution}}.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in {{protocol syn_review_resolution}}.

If the user wants the code pass: {{protocol code_review}}

Then:

1. **Write the report** to `shards/<project_name>/report.md` using the report template.
   Include: executive summary, background, methodology, key findings,
   recommendations with confidence levels, caveats, and next steps.
   State findings as the Statistician's review left them. A claim it did not see
   gets a new review of that claim first (not a resubmission), per
   {{protocol stats_review_routing}}.
   If the report goes to stakeholders outside the team, ask report-or-spec and
   PDF / HTML / Markdown, and wait for the answer before you go on to step 2.
   Then deliver it in the stakeholder style, with
   `report.md` as the working draft: {{protocol report_style}}. Syn's review
   above saw only the specs, so run that protocol's QA checklist yourself
   before you hand the document over.
   If the report cites outside sources, check those statements before you hand it
   over: {{protocol source_evidence}}

2. Summarize top findings in 3-5 plain-language bullet points
3. State top 2-3 recommended actions with confidence levels
4. Flag open questions or follow-up analyses
5. Ask if the result answered the original decision question

6. **If Deployment intent was "Productionized"** see [`modes/ml_engineer_handoff.md`](../modes/ml_engineer_handoff.md) for the full handoff instructions (Phase 7, Step 6 section).

7. **BI dashboard handoff (recurring visualizations):** See [`modes/bi_engineer_handoff.md`](../modes/bi_engineer_handoff.md) for the full handoff instructions (Phase 7, Step 7 section).

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
{{protocol sources}} (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Phase 7

```markdown
---

## Phase 7: Findings and Handoff (Data Scientist)
- **Execution checks:** notebook run in a clean kernel: Yes | No — <reason>; checks filled: <ids>
- **Backend Engineer Review (.py scripts):** <summary or N/A — list files reviewed, overall verdict>
- **ML Engineer Review (.ipynb notebooks):** <summary or N/A — list notebooks reviewed, overall verdict>
- **Analytics Engineer Review (.sql queries):** <summary or N/A — list files reviewed, overall verdict, LIMIT 100 validation findings (row counts / fan-out / null anomalies)>
- **Stats review route:** One review | Two independent reviews | None — <one-line reason>
- **Statistician Review (claims):** <verdict, count of claims reviewed, INVALIDATES / WEAKENS findings and resolution — or NOT APPLICABLE: no inferential claims>
- **Second Statistician review:** <verdict> — <summary> (only when the route is two)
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

{{gate kind=final validates=data-scientist}}

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.
