# Workflow: Spec, Then Build

Use this when you want to review a plan before anything is built, or when the plan is all you need.

## How to ask

Ask for a plan, spec, proposal or design doc.

- "Write a spec for a churn model"
- "Plan a fix for the null emails"

Asking for the result ("build", "implement", "fix", "analyze") works as before. If it is not clear which you want, the agent asks once.

The agent records `**Outcome:** Spec | Build` in the `project-specs.md` header (`project-plan.md` in PM mode). You can change it at any time.

## What runs and where it stops

The planning phases run as usual, with their consults and task list. Every spec, on every track, gets both reviews of the [final spec review](../03-protocols/reviewer-verdicts.md#final-spec-review); Fixer, GitHub PR comment, update, iterate, clean and polish plans do not. No deliverables are written and no tasks are dispatched. With the default git binding, validating the task list still writes the local `TASKS.md` checklist. The plan gate waits for you, and approving it approves the spec only. The status then becomes `Spec complete`.

| Path | Stops at |
|---|---|
| Specialist, deep or single track | The plan gate, before the build phase |
| Data Engineer, Data Modeller or Analytics Engineer, quick track | The plan gate in Quick Phase 1 |
| Data Analyst | The Phase 2 gate, before any query is written |
| Quick fix, GitHub PR comments or an iterate plan | After the plan is shown. No fix is applied and no loop runs |
| PM mode | The Phase 2 gate. No workstreams start and nothing is written to Jira |

Agents follow this through their instructions. The runtime makes the plan gate wait, but it does not itself refuse a gate because a review is missing, or a build phase because the outcome is `Spec`.

## Next steps

After approval the agent gives you the path to the spec and offers three options. It starts none of them on its own.

- **Stop here.**
- **Turn it into an epic:** give the spec's path to Syn's [Epic Planning](../02-agents/syn.md#modes).
- **Build it:** now or in a later session.

## Change an approved spec

Ask for the change. The agent redoes only the planning it affects, has the affected sections rechecked and asks you to approve the revised spec again.

## Build it later

Ask clearly for the build. Approving the spec or saying "looks good" is not enough. The agent sets the outcome to `Build`, keeps the approved plan, checks what has changed since the reviewed revision and starts the build phase. An unchanged spec that was already reviewed is not reviewed again. Sections corrected because something changed are rechecked. An older spec with no review record, or one whose review never approved it, is reviewed before the build.

For a specialist in a new session, it may ask you to confirm the plan gate once more before the build phase loads. PM mode resumes at Phase 3. You can also ask Syn: it switches to the specialist named in the spec without a new triage.

Build requests that did not ask for a spec are unchanged.

## See also

- [The Gate Pattern](../03-protocols/gate-pattern.md)
- [Syn](../02-agents/syn.md)
