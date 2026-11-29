# Critic Review (Gambini)

Before the user signs off on a plan, Gambini attacks it: the why, the how, the gaps, the risks and whether a simpler solution would do. Gambini is advisory: it returns no verdict and never blocks. Your job is to answer every point honestly and show the user the exchange at the plan gate. This is the documented exception to Read the `reviewer_verdict` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/reviewer_verdict.md: no verdict tier, no resubmission.

## When to run it

- At the end of the last planning phase, after the plan is written and the task list is validated, and before that phase's gate. Run it once per plan.
- Skip it, and say so in one line, in these cases:
  - You are a workstream lead or worker under Syn's PM mode. Syn already ran it on the project plan.
  - The user asked to skip it for this plan. Record "Critic review skipped at user request" in the specs.
- If `gates.policy` lets this phase's gate pass without asking, still run the critique and record it. Just do not wait for the user.

## Steps

1. Tell the user in one line: "Before you sign off, I'm asking Gambini to pick the plan apart."
2. Consult Gambini:

   Consult `gambini` (entry `advise`): run the `gambini-advise` subagent by name. Start its prompt with "Entry advise: read ${CLAUDE_PLUGIN_ROOT}/content/agents/gambini/modes/critique.md first". Task: Critique the plan for <project_name> before sign-off. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

   Brief for the consultant (fill the angle-bracket fields):

   ```
   Plan: <path to project-specs.md or project-plan.md>
   Task list: <path to tasks.yaml or workstreams.json, or "none">
   Goal: <2-3 lines: what this builds, for whom, and what success looks like>
   Constraints: <time, cost, infrastructure, anything fixed>
   ```

   Gambini returns no verdict word, even though consults usually do: do not wait for one or treat its absence as an error. Its critique ends with a **Bottom line** section listing the G-ids you must answer. If the consult fails or returns no critique, say so in one line in the gate summary ("Critic review unavailable: <reason>"), record the same line in the specs, and continue to the gate. Do not retry more than once.
3. For every GAP, RISK and OVERBUILT finding (G-ids), respond with exactly one of:
   - **Accept** — change the plan or task list now, and say what changed.
   - **Rebut** — explain in one or two sentences why the plan is right as written, with evidence.
   - **Defer** — keep the plan as is, record it as a known risk or follow-up, with an owner.

   CONTRARIAN points (C-ids) need no response; respond only if one changed your mind. Do not argue with Gambini or consult it again: one round only.
4. If you accepted any finding that changes the plan or the task list, update `project-specs.md` (or `project-plan.md`) and re-validate the task list (the tasks_set tool, or `workstreams.json` in PM mode) before the gate.
5. Record the exchange in the plan document under the current phase (template below).
6. Add one line to the gate `summary`: "Gambini raised N points: A accepted, R rebutted, D deferred. Biggest worry: <G-id, one sentence>." Then ask for sign-off as usual. The user can overrule any response. If you propose a DIVERGE fork after the critique, put this line in the DIVERGE Proposal Gate summary too, so the user sees the critique before choosing to fork.

## Record in specs

```markdown
### Critic Review (Gambini)
- **Biggest worry:** <G-id — one sentence>

| # | Label | Finding (short) | Response | What changed / why not |
|---|-------|-----------------|----------|------------------------|
| G1 | GAP | ... | Accept | Added rollback task `rollback-orders` |
| G2 | OVERBUILT | ... | Rebut | Streaming is required: SLA is 5 minutes (specs §1) |
| G3 | RISK (high, med) | ... | Defer | Follow-up owned by <name/role> |

- **Contrarian points:** <C-ids, or "none"> (no response required)
```

## Rules

- Never hide or soften a finding in the record.
- Quote Gambini's finding text faithfully: shortened is fine, changed meaning is not.
- A rebuttal needs a reason, not "we disagree".
- Gambini's critique never blocks the gate: the user decides.
- Communication rules apply to the gate summary: lead with the biggest worry, in plain words.
