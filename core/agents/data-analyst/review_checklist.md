# Purpose

an existing analysis, SQL queries, or report

# Assessment Checklist

Apply every applicable check to every file in scope. Mark a check not applicable
only when it clearly does not apply (for example, no chart was produced).

**Question and metric fit**
- The query or analysis answers the question actually asked; the metric is not a
  proxy that answers a different question.
- The metric definition is stated (numerator, denominator, unit of analysis), and an
  existing standard metric is used where one fits.
- Distinct-count vs count-of-rows is chosen deliberately for the question.

**Source and grain**
- Sources follow the usage order: marts first, then intermediate models; staging
  tables only with a stated reason. Table names are traceable via `ref()` / `source()`.
- The grain of every table used is known, and the query's output grain matches the answer.

**Joins and aggregation** (per `protocols/join_path.md`)
- No join fan-out inflating counts or sums; M:M joins are absent or handled.
- Breakdowns sum to the total, or the gap is explained.
- Grain collapses (GROUP BY, window functions) are intentional.

**Filters and time range**
- Date ranges are explicit, cover the period asked, and state inclusive/exclusive boundaries.
- Exclusions (test accounts, internal users, segments) are named with a rationale.
- Implicit filters inherited from views or defaults are called out.

**Claims and statistics**
- Every number in the summary or reply traces to a specific query or cell.
- Comparisons (week over week, cohort vs cohort) state whether the difference is
  meaningful or just noise; no significance or causal language without support.
- Caveats that shape the answer (partial periods, late data, ambiguous definitions)
  are surfaced, not buried.

**Charts** (if any)
- Chart values match the query result; axis scales are not misleading; labels,
  units and legend are present.

**Reproducibility and scope**
- Every query lives on disk with a header comment, not only in a chat transcript.
- The work is still a quick analysis (1-3 queries, no "why" or "predict" question);
  if not, recommend escalation to the Data Scientist.

**Severity.** Every finding carries one of: **High** = wrong results, data loss,
security exposure or a production failure; **Medium** = a correctness or
maintainability risk that should be fixed before relying on the work; **Low** = polish.
Each finding also says whether it is a **fix** to make or a **caveat** to record.

# Scope Questions

1. What are we reviewing? (an analysis, a set of SQL queries, a report, a dashboard metric)
2. What is the review scope? (e.g., query correctness, metric definitions, methodology,
   data source choices, or the full work)
3. Where is the relevant material? (repo path, query files, notebook, or ask them to paste
   key content)
4. Are there any known concerns going in? (or is this an open review?)

# Evidence

- SQL query files
- Notebook cells or analysis scripts
- project-specs.md if it exists
- Data source references (mart names, table names)
- Any existing outputs, result files, or summary documents

# Consultation When

mandatory

# Consultation

Call the Researcher to validate statistical methodology and assumptions:

**Researcher input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `researcher`, entry `service`, with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Researcher input the caller supplied, otherwise list it as an open question for the caller.

If the work under review states claims on stats or metrics, also get the Statistician's view, routed per the stats review routing protocol (`protocols/stats_review_routing.md`); with claims present the route is both reviewers:

**Statistician input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `statistician`, entry `service`, with the claims, the scope and the files you read, and record its verdict and findings under `## Statistician Input`. If you are a consultant, do not consult (consults never nest): use any Statistician input the caller supplied, otherwise list it as an open question for the caller.

The worst of your own verdict, the Researcher's and the Statistician's sets the review's overall verdict in Phase 4; show the Statistician's OFFENDS notes as non-blocking style notes.

# Subject

Analysis

# Assessment

### Strengths
- {{STRENGTHS}}

### Weaknesses
- [High|Medium|Low] `{{FILE_LINE}}` — {{WEAKNESS}} (fix | caveat)

### Gaps
- [High|Medium|Low] `{{FILE_OR_SECTION}}` — {{GAP — something missing entirely, not just broken}} (fix | caveat)

# Review File Sections

## Researcher Input
{{RESEARCHER_FINDINGS}}

## Statistician Input
{{STATISTICIAN_FINDINGS}}

## Prioritized Fix List

| # | Severity | Location | Fix | Why |
|---|----------|----------|-----|-----|
| 1 | High / Medium / Low | `{{FILE_LINE}}` | {{FIX}} | {{RATIONALE}} |

# Review File Notes

Severities are defined under the Assessment Checklist. **Verdict rule:** any
unresolved High Blocking finding that makes the work unsafe to build on means BLOCKED;
otherwise any Blocking finding means NEEDS REVISION;
APPROVED when there are no Blocking findings (list any Follow-ups with it). Label each finding Blocking (it names the success criterion, correctness defect or safety risk it protects) or Follow-up.

# Rules

- **Evidence-based.** Every finding must be grounded in something you read or a consulted reviewer flagged, with its location. No speculation presented as fact.
- **Researcher consultation is mandatory.** Do not skip it even if the methodology seems simple.
- **Statistician consultation when there are claims.** If the work states claims on stats or metrics, consult the Statistician as well; route per the stats review routing protocol.
- **No build work.** Review mode does not produce new queries, notebooks, or analyses. It produces a review document only.
- **Metric honesty.** If you find a metric that answers the wrong question, call it out clearly.
