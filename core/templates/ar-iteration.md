# AR Iteration Record

Copy for each iteration of the iterate loop to `experiments/experiment_<N>_<name>.md`, then print the inline echo.

## Iteration file

```markdown
# AR Iteration N: <Name>

- **Date:** <date>
- **Agent:** <agent name>
- **Style:** <attended | unattended>
- **Iteration:** N of <budget>
- **Primary metric:** <metric name>
- **Hypothesis source:** <plan | adaptive | steering | reviewer-suggested>
- **Eval type:** <full | proxy>

## Hypothesis
<what you expected and why>

## Changes Made
<precise description of files touched and what changed>

## Metrics
| Metric | Before | After | Delta |
|--------|--------|-------|-------|
| **<primary metric>** | **<value>** | **<value>** | **<+/->** |
| <secondary metric> | <value> | <value> | <+/-> |

## Auto-Decision
<GREEN | RED | YELLOW> — <one-sentence reasoning>

## Action Taken
<Kept | Reverted | Kept with next-steps>

## Next Steps (populated for kept YELLOWs)
<what hypothesis this opens up>

## Reviewer Note (populated when reviewer consulted)
<verdict and key points from Section D>

## Self-Assessment (populated when reviewer not consulted this iteration)
<one-line honest read: does this result feel real? methodology concerns?>

## Domain Checks (populated when the agent's iterate mode defines a check, e.g. Serving Impact)
<the per-agent check blocks from the iterate mode, when they apply>
```

## Research Log line

```
- **Iter N** (<green|red|yellow>, <kept|reverted>): <hypothesis> — <metric> <before> → <after>
```

## Inline echo

```
[AR] Iteration N complete.
  Primary metric: <metric_name> <before> → <after> (delta: <+/->)
  Auto-decision: <GREEN | RED | YELLOW> — <one-sentence reason>
  Action: <Kept | Reverted | Kept with next-steps>
```

```
Convergence detected: <plateau | diminishing-returns | budget-exhausted | cost-ceiling | consecutive-failures | metric-floor-breach | user-interrupt | reviewer-pause | scope-violation | eval-invalid | time-budget | tamper | error-limit | timeout-limit | plan-complete | target-reached>
```

Print it in the same turn, after the iteration file and `results.json` are written.
