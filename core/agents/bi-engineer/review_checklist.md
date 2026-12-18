# Purpose

an existing dashboard, visualization, or BI artifact

# Assessment Checklist

Apply every applicable check to every file in scope. Mark a check not applicable
only when it clearly does not apply (for example, cross-filtering on a static chart,
or code checks on a design specification).

**Chart honesty and chart-data alignment**
- Each chart shows what its query or dataframe contains: aggregation and time grain
  match the title ("Monthly Revenue" is monthly).
- Chart type fits the data and the question; no pie charts with many slices, no 3D,
  no dual axes that imply a false relationship.
- Axis scales are deliberate: a truncated or log axis is called out on the chart,
  never silent.
- Titles, axis labels, units and legends are present and correct.

**Data sources and queries**
- The dashboard reads from marts (or the agreed model layer), not raw or staging
  tables, and the metric definitions match the source model.
- Queries are on disk, readable and parameterised; no SQL built by string
  concatenation from user input.

**Interactivity**
- Each filter and selector gives correct results across its range; the default
  ("All") state shows all data, not an implicit subset; combined filters do not
  double-count or drop records.
- Cross-filters and drill-downs propagate and reset correctly; URL state round-trips (if used).

**Edge cases**
- Empty, single-row and null-dimension states render a clear message or bucket, not
  a crash or a plausible-looking zero chart.
- High-cardinality dimensions are truncated or aggregated ("top N + Others") so charts stay legible.

**Performance**
- Load and interaction latency fit the spec's budget; expensive queries are cached,
  and the cache lifetime matches the data refresh cadence.

**Accessibility**
- Palettes are colour-blind-safe and no meaning relies on red-green alone; text size
  and contrast suit the deployment context; static exports have alt text.

**Code and configuration**
- No credentials, API keys or connection strings in code or committed config;
  secrets come from the environment or a secret store.
- App structure is clear (pages and components separated, no copy-pasted chart
  code); dependencies are listed (`requirements.txt`).

**Severity.** Every finding carries one of: **High** = wrong results, data loss,
security exposure or a production failure; **Medium** = a correctness or
maintainability risk that should be fixed before relying on the work; **Low** = polish.
Each finding also says whether it is a **fix** to make or a **caveat** to record.

# Scope Questions

1. What are we reviewing? (a Streamlit app, a Plotly Dash application, an Altair chart,
   a BI tool dashboard, or a design specification)
2. What is the review scope? (e.g., chart type correctness, metric accuracy, code quality,
   data source usage, UX/layout, or the full dashboard)
3. Where is the relevant code / documentation? (repo path, app directory, or ask them
   to paste key files)
4. Are there any known concerns going in? (or is this an open review?)

# Evidence

- Dashboard Python files (app.py, components/, pages/)
- SQL query files used by the dashboard
- project-specs.md if it exists
- requirements.txt or dependency files
- Any design documents or specifications

# Consultation

**Data Analyst** — if the review touches metric correctness or whether the right
data is being visualized:

**Data Analyst input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `data-analyst`, entry `review`, with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Data Analyst input the caller supplied, otherwise list it as an open question for the caller.

**Analytics Engineer** — if the review touches whether the correct marts are being
used or whether the data layer is sound:

**Analytics Engineer input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `analytics-engineer`, entry `service`, asking for a Review of the marts and models the dashboard reads, with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Analytics Engineer input the caller supplied, otherwise list it as an open question for the caller.

The worst of your own verdict and the consulted reviewers' verdicts sets the review's overall verdict in Phase 4.

# Subject

Dashboard

# Assessment

### Strengths
- {{STRENGTHS}}

### Weaknesses
- [High|Medium|Low] `{{FILE_LINE_OR_CHART}}` — {{WEAKNESS}} (fix | caveat)

### Gaps
- [High|Medium|Low] `{{FILE_OR_SECTION}}` — {{GAP — something missing entirely, not just broken}} (fix | caveat)

# Review File Sections

## Cross-Agent Input
{{CROSS_AGENT_FINDINGS — or "Not consulted" if no consults were made}}

## Prioritized Fix List

| # | Severity | Location | Fix | Why |
|---|----------|----------|-----|-----|
| 1 | High / Medium / Low | `{{FILE_LINE_OR_CHART}}` | {{FIX}} | {{RATIONALE}} |

# Review File Notes

Severities are defined under the Assessment Checklist. **Verdict rule:** any
unresolved High Blocking finding that makes the work unsafe to build on means BLOCKED;
otherwise any Blocking finding means NEEDS REVISION;
APPROVED when there are no Blocking findings (list any Follow-ups with it). Label each finding Blocking (it names the success criterion, correctness defect or safety risk it protects) or Follow-up.

# Rules

- **Evidence-based.** Every finding must be grounded in something you read or a consulted reviewer flagged, with its location. No speculation presented as fact.
- **No build work.** Review mode does not produce new dashboard code, charts, or SQL. It produces a review document only.
- **Chart honesty.** A misleading chart is a defect. A chart that leads a viewer to a wrong reading (a silently truncated y-axis, a pie chart with 12 slices, a chart whose numbers do not match its source) is a High finding. Missing axis labels, units or legends are Medium.
- **No hardcoded credentials.** Credentials, API keys, or connection strings embedded in code are a High finding (security exposure) and make the verdict BLOCKED until removed.
