# AR Summary Templates

Phase 3 of the iterate loop writes these three blocks.

## experiments/research_summary.md (factual)

```markdown
# AR Research Summary: <Project Name>

- **Date:** <date>
- **Agent:** <agent name>
- **Style:** <attended | unattended>
- **Brief:** `experiments/research_brief.md`
- **Primary metric:** <metric name>
- **Preset:** <attended | interactive | overnight | custom>

## Baseline vs Final
- **Baseline:** <value> (from <source>)
- **Final:** <value>
- **Net delta:** <+/->
- **Sealed holdout:** <baseline> → <final> (delta <+/->) | not configured | skipped | tampered
- **Target reached:** Yes | No | N/A (no target set)

## Plan vs Actual (attended runs)
- **Planned iterations:** <N from the brief's plan>
- **Completed:** <N>
- **Stopping rule:** <run all planned | stop at first reaching the target>

## Convergence
- **Detected:** Yes | No
- **Reason:** <plateau | diminishing-returns | budget-exhausted | cost-ceiling | consecutive-failures | metric-floor-breach | user-interrupt | reviewer-pause | scope-violation | eval-invalid | time-budget | tamper | error-limit | timeout-limit | plan-complete | target-reached>
- **Iterations completed:** N of <budget>
- **Activation floor reached:** Yes | No

## Keep/Revert Breakdown
| Color | Count | Kept | Reverted |
|-------|-------|------|----------|
| Green | <N> | <N> | 0 |
| Red | <N> | 0 | <N> |
| Yellow | <N> | <N> | <N> |

## Evaluation Type Breakdown
- **Full evaluations:** <N>
- **Proxy evaluations:** <N>
- **Proxy→full re-runs triggered:** <N>
- **Unwinds (proxy-kept iterations unwound by a full eval):** <N> (<iterations>)

## Cost Accounting (advisory estimates)
- **Wall-clock used:** <minutes of budget>
- **Tokens in:** <N>
- **Tokens out:** <N>
- **Dollars spent:** <value>
- **Reviewer consults spawned:** <N>
- **Cost ceiling:** <value or "none set">

## Deferred Decisions
<one line per `ar_defer` item: id, kind, iteration, detail; "none" if empty>

## Iteration Timeline
| # | Hypothesis | Source | Eval | Color | Kept | Delta | Reviewer |
|---|-----------|--------|------|-------|------|-------|----------|
| 1 | ... | adaptive | full | green | yes | +0.02 | APPROVED |
| 2 | ... | steering | proxy | yellow | yes | 0 | - |
| ... |

## Patterns
<factual observations across iterations — what clusters of hypotheses worked,
which failed for the same reason>

## Current State
<what is currently checked in — the state that would be preserved if the user
adopts this run>
```

## experiments/research_recommendations.md (opinionated)

```markdown
# AR Research Recommendations: <Project Name>

- **Date:** <date>
- **Agent:** <agent name>
- **Iterations run:** N
- **Primary metric:** <metric>
- **Baseline → Final:** <value> → <value> (<delta>)

## What I Tried
<narrative of the run — what I chased, why, and how the search evolved>

## What Worked
<GREEN iterations with your read on why>

## What Didn't Work
<RED and reverted YELLOW iterations with your interpretation>

## Surprises
<anything you did not expect — either pleasantly or otherwise>

## My Recommendation
<the clearest path forward — what to adopt, what to discard, what to try next
if the user wants to keep going. Opinionated.>

## If I Could Run Another Budget
<your top 3 hypotheses for a next run, prioritized>
```

## project-specs.md

```markdown
## Autonomous Research
- **Status:** Complete
- **Style:** <attended | unattended>
- **Preset:** <preset>
- **Iterations:** <N> of <budget>
- **Primary metric:** <metric>: <baseline> → <final> (<delta>)
- **Convergence reason:** <reason>
- **Cost spent:** <tokens / dollars>
- **Brief:** `experiments/research_brief.md`
- **Summary:** `experiments/research_summary.md`
- **Recommendations:** `experiments/research_recommendations.md`
```
