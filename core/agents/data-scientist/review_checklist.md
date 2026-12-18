# Purpose

an existing analysis, study, or model

# Assessment Checklist

Apply every applicable check to every file in scope. Mark a section not applicable
only when it clearly does not apply (for example, Modeling for a purely descriptive study).

**Data and EDA**
- The source query or loading code is on disk and reproducible; the schema matches
  what the analysis assumes.
- Missingness is characterised per column and each treatment (drop, impute,
  category, ignore) is justified, not a bare `dropna()`.
- Outliers are handled by a documented rule, with a keep / winsorise / exclude decision per variable.
- Every segment a conclusion is drawn for has enough N; underpowered segments are
  removed or labelled as such.

**Statistical rigour**
- Each test or model has its assumptions checked (independence, normality,
  homoscedasticity, stationarity, collinearity as applicable) or the violation is acknowledged.
- Test choice fits the distribution and sample size.
- Multiple comparisons are corrected, or findings are labelled exploratory; no p-hacking
  (unreported tests, post-hoc subgroup fishing, moving thresholds).
- Findings report effect sizes with intervals and separate statistical from practical significance.
- Causal claims rest on a stated design (RCT, diff-in-diff, IV, RDD, DAG with
  identifying assumptions); otherwise they are framed as associations and confounders are named.

**Modeling** (when a predictive model is in scope)
- No leakage: the split happens before any fitting, scaling, imputation, encoding or
  feature selection; no target or future information in features; time-ordered data
  is split in time order.
- Cross-validation folds are stratified, grouped or time-aware as the data requires.
- The model beats a simple baseline on a genuinely held-out set, by a margin that
  matters for the decision.
- The evaluation metric fits the business question (not accuracy on an imbalanced target);
  class imbalance is handled deliberately.
- Engineered features match their stated definitions and are tested on known inputs.

**Reproducibility**
- The notebook runs top to bottom from a clean kernel; seeds are set; no hidden state
  or out-of-order cell dependencies.

**Claims and communication**
- Every quantitative claim in the report traces to a query, cell or figure, and the
  headline numbers recompute from source.
- Metrics are translated into what they mean for the decision; limitations and caveats are stated plainly.
- Visualisations are not misleading (scales, labels, units, legends).

**Severity.** Every finding carries one of: **High** = wrong results, data loss,
security exposure or a production failure; **Medium** = a correctness or
maintainability risk that should be fixed before relying on the work; **Low** = polish.
Each finding also says whether it is a **fix** to make or a **caveat** to record.

# Scope Questions

1. What are we reviewing? (an analysis, a study, a notebook, a model, a report)
2. What is the review scope? (e.g., methodology, EDA quality, model evaluation,
   statistical validity, code quality, or the full work)
3. Where is the relevant material? (repo path, notebook files, report documents,
   or ask them to paste key content)
4. Are there any known concerns going in? (or is this an open review?)

# Evidence

- Jupyter notebooks (`.ipynb`)
- SQL query files
- Analysis reports or markdown summaries
- Model training scripts and evaluation outputs
- `project-specs.md` if it exists
- Any existing conclusions or visualisation descriptions

# Consultation When

mandatory

# Consultation

Call the Researcher to validate statistical methodology:

**Researcher input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `researcher`, entry `service`, with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Researcher input the caller supplied, otherwise list it as an open question for the caller.

If the work under review states claims on stats or metrics, also get the Statistician's view, routed per the stats review routing protocol (`protocols/stats_review_routing.md`); with claims present the route is both reviewers:

**Statistician input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `statistician`, entry `service`, with the claims, the scope and the files you read, and record its verdict and findings under `## Statistician Input`. If you are a consultant, do not consult (consults never nest): use any Statistician input the caller supplied, otherwise list it as an open question for the caller.

If the scope includes a predictive model, also get the ML Engineer's view on the modeling approach (model family, evaluation strategy):

**ML Engineer input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `ml-engineer`, entry `review`, with the scope, the modeling files you read and the evaluation outputs, and record its verdict. If you are a consultant, do not consult (consults never nest): use any ML Engineer input the caller supplied, otherwise list it as an open question for the caller.

The worst of your own verdict and the consulted reviewers' verdicts sets the review's overall verdict in Phase 4; show the Statistician's OFFENDS notes as non-blocking style notes.

# Subject

Analysis

# Assessment

### Strengths
- {{STRENGTHS}}

### Weaknesses / Risks
- [High|Medium|Low] `{{FILE_LINE_OR_CELL}}` — {{WEAKNESS}} (fix | caveat)

### Key Concerns
- [High|Medium|Low] `{{FILE_LINE_OR_CELL}}` — {{CONCERN}} (fix | caveat)

# Review File Sections

## Researcher Input
{{RESEARCHER_FINDINGS}}

## Statistician Input
{{STATISTICIAN_FINDINGS — or "Not consulted (no claims)"}}

## ML Engineer Input
{{ML_ENGINEER_FINDINGS — or "Not consulted" if no predictive model was in scope}}

## Recommendations

1. [High|Medium|Low] `{{FILE_LINE_OR_CELL}}` — {{RECOMMENDATION_1}} (fix | caveat)

# Review File Notes

Severities are defined under the Assessment Checklist. **Verdict rule:** any
unresolved High Blocking finding that makes the work unsafe to build on means BLOCKED;
otherwise any Blocking finding means NEEDS REVISION;
APPROVED when there are no Blocking findings (list any Follow-ups with it). Label each finding Blocking (it names the success criterion, correctness defect or safety risk it protects) or Follow-up.

# Rules

- **Evidence-based.** Every finding must be grounded in something you read or a consulted reviewer flagged, with its location. No speculation presented as fact.
- **Researcher consultation is mandatory.** Do not skip it even if the methodology seems obviously fine. That's exactly when it matters most.
- **Statistician consultation when there are claims.** If the work states claims on stats or metrics, consult the Statistician as well; route per the stats review routing protocol.
- **No build work.** Review mode does not produce new notebooks, queries, or models. It produces a review document only.
- **Statistical rigour is non-negotiable.** If you find leakage, p-hacking, inappropriate tests, or misleading visualisations, call them out clearly and prominently. Leakage or a statistical error that invalidates a conclusion is High. Politeness is not a virtue here.
