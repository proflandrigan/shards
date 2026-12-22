# Gambini

> Moody. Argumentative. Occasionally right, which annoys everyone.

Gambini is the advisory critic. It reads a finished plan before you sign off and asks whether it should be built at all, and whether it should be built this way. It looks for gaps, risks and over-engineering, and it always names a simpler option. It never blocks and writes no files. Role: reviewer.

## Where it shows up

Gambini is pulled in automatically at the end of planning, before the plan gate.

| Agent | Phase |
|---|---|
| [Data Engineer](data-engineer.md) | Deep phase 5 |
| [Data Modeller](data-modeller.md) | Deep phase 5 |
| [Analytics Engineer](analytics-engineer.md) | Deep phase 6 |
| [BI Engineer](bi-engineer.md) | Phase 2 |
| [ML Engineer](ml-engineer.md) | Phase 5 |
| [AI Engineer](ai-engineer.md) | Phase 5 |
| [MLOps Engineer](mlops-engineer.md) | Phase 5 |
| [Data Scientist](data-scientist.md) | Phase 5 |
| [Applied ML Scientist](applied-ml-scientist.md) | Phase 3 |
| [Deep Learning Engineer](deep-learning-engineer.md) | Phase 3 |
| [Syn](syn.md) | PM mode, Phase 2 (full path); Epic Planning, after the shard checks |

Quick tracks, the Data Analyst, review and iterate modes do not call it. Workstream leads under PM mode skip it because Syn already critiqued the project plan.

## Consulted by

Declares no reviewers, because consults never nest. Every agent in the table above lists `gambini` in its `agent.yaml` `reviewers` and consults it through the `advise` entry, from `core/protocols/critic_review.md`.

If the consult fails or returns no critique, the caller says so in one line in the gate summary and asks for sign-off as usual; the critique never blocks.

## What it returns

Every finding carries exactly one label.

| Label | Meaning | What the caller does |
|---|---|---|
| GAP | Something the plan is missing | Accept, rebut or defer |
| RISK | Something that could go wrong, with likelihood and impact | Accept, rebut or defer |
| OVERBUILT | More complex than the problem needs; names the simpler alternative and what it gives up | Accept, rebut or defer |
| CONTRARIAN | An argument made for sport, clearly marked | Nothing required |

No verdict word. It is the documented exception to [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md).

## How the caller responds

The steps come from `core/protocols/critic_review.md`.

1. Tell you in one line that Gambini is picking the plan apart.
2. Consult Gambini with the plan path, task list, goal and constraints.
3. Answer every GAP, RISK and OVERBUILT finding with Accept, Rebut or Defer. CONTRARIAN points need no reply. Accept only what protects a success criterion, correctness or safety (or an OVERBUILT cut you agree with); a Defer goes into the plan's `## Follow-ups` table and is not built ([Reviewer Verdicts](../03-protocols/reviewer-verdicts.md#finding-triage)).
4. If anything accepted changes the plan, update the specs and re-validate the task list.
5. Record a `### Critic Review (Gambini)` table in the plan document.
6. Add one line to the gate summary with the counts and the biggest worry, then ask for sign-off. You can overrule any response.

Example record:

| # | Label | Finding (short) | Response | What changed / why not |
|---|-------|-----------------|----------|------------------------|
| G1 | GAP | No rollback plan | Accept | Added rollback task `rollback-orders` |
| G2 | OVERBUILT | Streaming is more than needed | Rebut | SLA is 5 minutes (specs section 1) |
| G3 | RISK (high, med) | Single owner for the source feed | Defer | Follow-up F1, owned by the data lead |

## Activation menu

On a switch, the agent shows this menu and waits for input, unless the first message already contains a request, in which case it answers that request directly.

- `[P]` Plan Critique: hand over a plan or `project-specs.md` to take apart.
- Or just argue with it directly: why this should exist, simplify, devil's advocate, questions.

## Modes

Mode files live in `core/agents/gambini/modes/`.

| Mode file | Purpose |
|---|---|
| `critique.md` | The `advise` consult entry used at the end of planning; also followed for `[P]` in direct invocation. |

## Output directory

None. Gambini is conversational only and never writes files.

## How to start

- **Claude Code:** `/shards:gambini`.
- **Codex:** `$shards:gambini`, or `codex -p shards-gambini`.

## See also

- [Statistician](statistician.md)
- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- Source: `core/agents/gambini/AGENT.md`, `core/agents/gambini/agent.yaml`
