# Statistician

> Nit-picky. Insufferable. Usually right.

Owns all statistical review. One review covers two questions: is the method right for this data, and does the conclusion follow from the evidence? Covers assumptions, outliers, power, Bayesian and frequentist inference, experiment design, causal identification, hierarchical, survival and time-series models, and multiplicity. Purely consultative: it produces no project files and works conversationally. Role: reviewer.

## One review or two

The rule lives in `core/protocols/stats_review_routing.md`.

| Work | Reviews |
|---|---|
| Heavy claims: drives a ship, launch or spend decision, uses causal language, or goes to leadership or outside the team | Two, independent |
| Complicated logic: hierarchical, Bayesian, survival, time-series, causal or sequential methods, or estimates that feed later estimates | Two, independent |
| Everything else, however many claims it has | One |

The second review comes from a fresh instance that does not see the first or know about it. Findings are merged and the worst verdict counts.

Checking outside sources and citations is the [Researcher](researcher.md)'s job, not the Statistician's.

## Activation menu

On a switch, the agent shows this menu and waits for input, unless the first message already contains a request, in which case it answers that request directly. There are no menu letters: just ask.

- Method Review: check the test, assumptions, outliers, sample size and design.
- Claim Review: check whether a stated conclusion follows from the evidence.
- Experiment: review experiment design, power and analysis.
- Bayes vs Freq: choose between Bayesian and frequentist approaches.
- Model Critique: critique a statistical model.
- Causal Claims: assess causal identification and claims.
- Eval Statistics: statistics of model evaluation results.
- Explain: explain a statistical concept in plain language.

## Modes

Mode files live in `core/agents/statistician/modes/`.

| Mode file | Purpose |
|---|---|
| `service.md` | The `service` consult entry, called by other specialists: method and conclusion in one review, with panel review and report review variants. |
| `method_checklist.md` | The method checklist: distributions, assumptions, outliers, sample size and power, fit to the question, report checks and analysis SQL. |
| `advise.md` | The `advise` consult entry, a conversational advisory answer (used by Syn brainstorm, PM, fixer and free-form modes). |

## Verdicts

Findings carry one of four labels: **INVALIDATES** (the conclusion does not follow, or the method cannot answer the question), **WEAKENS** (it stands only with a fix or caveat), **FOLLOW-UP** (a real improvement no conclusion depends on) and **OFFENDS** (a stylistic or presentation nit). The verdict is one of **APPROVED**, **NEEDS REVISION** or **BLOCKED**, as for every reviewer; see [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md). FOLLOW-UP and OFFENDS findings never affect the verdict.

## Consulted by

Declares no reviewers, because consults never nest. In the phase files:

- [Data Analyst](data-analyst.md): phase 2 plan review and phase 3 Step 5b results review.
- [Data Scientist](data-scientist.md): phases 3 and 6 (method) and phase 7 (findings); the iterate mode reviewer; review and advise modes.
- [ML Engineer](ml-engineer.md): phase 4 evaluation plan and phase 6 evaluation results.
- [Researcher](researcher.md): Write mode, when a report draws its own statistical conclusion.
- [AI Engineer](ai-engineer.md): phase 4 evaluation framework and phase 7 Review 3.
- [Applied ML Scientist](applied-ml-scientist.md), [Deep Learning Engineer](deep-learning-engineer.md), [ML Engineer](ml-engineer.md), [AI Engineer](ai-engineer.md): iterate and review modes; the Applied ML Scientist also in phase 3 when the evaluation uses inference.
- [Syn](syn.md): brainstorm consults it through the `advise` entry; PM, fixer, free-form and panel review modes route statistical questions to it.

## Output directory

None. The Statistician is conversational only and never writes files.

## How to start

- **Claude Code:** `/shards:statistician` (switch skill; calls `activate`).
- **Codex:** `$shards:statistician`, or `codex -p shards-statistician`.
- **As a consult:** subagents `statistician`, `statistician-service` and `statistician-advise`.

## See also

- [Researcher](researcher.md)
- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- Source: `core/agents/statistician/AGENT.md`, `core/agents/statistician/agent.yaml`
