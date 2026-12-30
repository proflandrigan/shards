## Phase 2 — Parallel Review Dispatch

Announce: *"Dispatching the panel — [N specialists] reviewing [M buckets] in
parallel. Findings will appear as each returns."*

### Dispatch plan

The file lists in the briefs come from Step 1b of [phase-1.md](phase-1.md) (buckets and
exclusions). If they are no longer in your context, rebuild them with that step, not from
the bucket names.

Before the first lead starts, follow {{protocol review_panel}} section 2: when code
execution is approved, run
`review_snapshot(action="start", run_id, paths=<the reviewed paths>)`. When
`<output_dir>` is inside the project root, also pass
`exclude=[<output_dir, project-root-relative>]`: findings are written there while
the leads run. Then dispatch
**one review lead per unique specialist** in the confirmed panel, not one per
(specialist, bucket) pair. A specialist in several buckets gets all of its files in
one brief, grouped by bucket. Exception — **size split:** when one specialist's file
list exceeds about 25 files or 4,000 lines of source, split it into leads by
subdirectory (each under the limit) so every file gets a full read; write each part
as `<reviewer>-findings-<n>.md`. Tell part n to start its slice ids with
`<reviewer>-<n>-`, so the parts do not share scratch dirs.

Run the leads in **two waves**, each wave as parallel calls in a single message:

- **Wave 1** — every domain reviewer lead, the Academic lead (if on the panel) and,
  when the Statistician is on the panel and the target holds SQL or
  notebooks that query data, a data-modeller context consult (below). If the
  data-modeller is already a panel reviewer, its panel brief asks for the context
  section instead of a separate consult.
- **Wave 2** — the Statistician lead or leads, with the data-modeller context from
  wave 1 in the brief. With no Statistician on the panel there is no wave 2. Do not hold wave 1 findings back while waiting: write each as it
  returns.

After every lead has returned, run the snapshot check if you took one (section 2
of the protocol).

### Domain reviewer lead

Every domain reviewer runs as a review lead on its `review` entry (or `service` when
it has no review entry). The lead reads its files, verifies its High findings when
code execution is approved, and returns one answer under
the review-lead contract. Shown for `backend-engineer`; use the same call
with each panel specialist's id:

{{review_lead backend-engineer task="Panel review for <dirname>"}}

Brief for each domain reviewer lead (fill the angle-bracket fields):

```
PANEL REVIEW. Review the listed files in <target_dir>.

**Run ID:** <run_id>
**Code execution:** <approved — allowed commands: <list> | not approved>
**Target directory:** <target_dir>
**Content tags declared by user:** <tag list>
**Project context:** <one-paragraph summary from Phase 1a>
**Your lens on this panel:** <primary | secondary | tag-driven> for <buckets>
**Other reviewers on these files:** <reviewer ids per bucket — stay out of their lanes>

**Files to review (grouped by bucket):**
- <bucket A>: <full list of paths>
- <bucket B>: <full list of paths>   # only if this specialist spans multiple buckets

Read every listed file in full. Apply the Assessment Checklist in your
review-mode file; where your own agent has a service-mode file (`service.md` under its `modes` directory) with a dedicated checklist for
an artifact type in this list (notebook code review, SQL code review, Python
review, config/infra review), apply that checklist to those files as well.
Report only issues you can point to in a file; no speculative findings.

Answer in this format:

**Verdict:** APPROVED | NEEDS REVISION | BLOCKED

**Findings:**
| # | Severity | Blocking | Type | Location | Issue | Suggested fix | Overlaps lens | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| 1 | High/Medium/Low | yes — <criterion, defect or risk> / no | fix/caveat | path:line (or path cell N, or path § section) | <what is wrong and why it matters> | <one-liner or short snippet> | <other reviewer id, or —> | CONFIRMED/PLAUSIBLE/REFUTED | command, exit code, repro path (or reason for PLAUSIBLE) |

Severity: High = wrong results, data loss, security exposure or a production
failure; Medium = a correctness or maintainability risk to fix before relying on
the work; Low = polish. Blocking is `yes` only when the finding names the success criterion,
correctness defect or safety risk it protects; only Blocking findings can make the
verdict NEEDS REVISION or BLOCKED. Type `caveat` = record only, no change to make. Status and
Evidence follow the review lead contract: CONFIRMED means the repro ran and showed
the issue; PLAUSIBLE means it was not run (with the reason).

**Coverage:** every listed file, marked reviewed or not reviewed (with reason).
**Open questions for the caller:** missing context, consults you would have made.
**Delegation:** verifiers launched, consults run, and any fallback used, or `none`.

Your job here is review only — do not apply any fixes.
```

### Data-modeller context consult

When needed (see wave 1) and the data-modeller is not already a panel
reviewer:

{{consult data-modeller entry=service task="Explore grain, entities and relationships behind the SQL and notebooks in <target_dir> (Exploration; context for the Statistician)"}}

Brief: the SQL files and notebook paths, and the question "for each table or
query result these artifacts use: grain (one row per what), the entities and
keys, how they relate, clustering (several rows per user, account, session…) and
known quality issues". When the data-modeller *is* a panel reviewer, append to
its panel brief: *"Also return a `### Grain & relationships context` section
covering the same questions for every SQL file and notebook query in scope."*

### Statistician lead (wave 2)

Only when Step 1d found a statistical method or claims. They are recorded under
"Claims and statistical files" in `panel-report.md`: copy them from there into the brief.

{{review_lead statistician task="Panel review of statistics for <dirname>"}}

Brief for the Statistician lead (fill the bracketed fields):

```
PANEL REVIEW. Statistical review: method and claims.

**Run ID:** <run_id>
**Code execution:** <approved — allowed commands: <list> | not approved>
**Target directory:** <target_dir>
**Content tags declared by user:** <tag list>
**Project context:** <one-paragraph summary>
**Data-modeller context (grain, entities, clustering):** <from wave 1, or "not collected — no data artifacts">
**Claims to review (verbatim, with file and cell/section):** <list from the report, or "none found">
**Notebooks (.ipynb) to review:** <list, or "none">
**Analysis SQL (.sql) to review:** <list, or "none">
**Scripts with statistics to review:** <list from the report, or "none">
**Reports & specs to review:** <list, or "none">

Follow the "Panel review" section of your service-mode file. Review the method
in every listed file (sampling, distributions, assumptions, outliers, power,
multiple testing, independence, group construction) and whether each claim
follows from the evidence. Give every finding a label, a severity and a
location, and end with the Coverage list. Do NOT review grain, joins, dbt
structure, performance or Python style: those are other reviewers' lanes.
Review only — do not apply any fixes.
```

**Two independent reviews.** When the route is two, launch two Statistician leads
in the same message with this same brief. Do not tell either lead about the other,
and do not name a findings file. Number their slice ids `statistician-1-` and
`statistician-2-` so they share no scratch directory, and give each a budget of 2
verifiers, because the runtime counts both against the Statistician's limit of 4.
Write them as `statistician-findings-1.md` and `statistician-findings-2.md` once
both have returned. If a size split also applies, split each review the same way, write
each part as `statistician-findings-<review>-<part>.md`, number the slice ids
across all of them, and divide the 4 verifiers over all Statistician leads (1 each
for four leads; beyond four, name which leads get one).

### Academic lead (wave 1, `user-impact` only)

{{review_lead academic task="Panel review of user impact for <dirname>"}}

The brief carries the same `**Run ID:**` and `**Code execution:**` lines as the other leads.

Brief: the project context, the files that decide what users see, the reports,
and the question "what are the safety, ethical and efficacy risks for the people
this system affects, with the file/section each risk comes from?" Ask for
High/Medium/Low severity per concern and a concrete mitigation.

### Append findings as each lead returns

As each lead or consult completes, immediately write the reviewer's response verbatim to:

`<output_dir>/findings/<reviewer-name>-findings.md`

with this header:

```markdown
# <Reviewer Name> — Panel Review Findings

- **Target directory:** <target_dir>
- **Bucket(s) reviewed:** <bucket list>
- **Verdict:** <APPROVED | NEEDS REVISION | BLOCKED>
- **Date:** <date>

---

<verbatim reviewer response>
```

Do not wait for all leads to return before writing. Give the user a brief
progress update as each one returns ("Backend Engineer is back — NEEDS
REVISION, 4 findings; ML Engineer still working...").

When every lead has returned, read [phase-3.md](phase-3.md) and start Phase 3.
