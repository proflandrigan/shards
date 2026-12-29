# Applied ML Scientist

> Intensely technical. Reads recent literature. Skeptical of standard approaches.

Specializes in novel ML framework design, cutting-edge methodology review, custom architecture design, loss function engineering and research-oriented ML problems. Modes: advisory, review (consulted by the ML Engineer and Deep Learning Engineer), and create (phased specialist for designing novel frameworks from scratch).

## Activation menu

On a switch, the agent shows this menu and waits for input. A request in the first message (a question, or code, a model or a paper to look at) skips the menu and is routed directly.

- `[B]` Create: design and build a novel ML framework from scratch.
- `[R]` Review: evaluate an existing ML framework or architecture.
- `[ADV]` Advisory: discuss approach options.
- `[IT]` Iterate: improve a metric on an existing framework, attended (`[EX]`) or unattended (`[AR]`); see [Autonomous Research](../03-protocols/autonomous-research.md).
- Or ask directly about architectures, frameworks, loss functions, training or research: no menu letter needed, no phases or gates.

## Modes

Mode files live in `core/agents/applied-ml-scientist/modes/` and are loaded on demand.

| Mode file | Purpose |
|---|---|
| `advise.md` | Generated from the shared `core/modes/advise.md` with this agent's `core/agents/applied-ml-scientist/advise_focus.md`. Conversational advisor: options and trade-offs without committing to a build. Also the `advise` consult entry. |
| `iterate.md` | Iterate loop, attended (`[EX]`) or unattended (`[AR]`); rendered from the shared `core/modes/iterate.md` and the agent's `iterate_focus.md`. |
| `review.md` | Generated from the shared `core/modes/review.md` with this agent's `core/agents/applied-ml-scientist/review_checklist.md` (its assessment checklist, scope questions, evidence, consultation and rules). `[R]` review of an existing artifact, and the `review` consult entry used when other agents ask this agent for a review. |
| `validation_checklist.md` | Checklist read during the build phase to satisfy the [validation protocol](../03-protocols/validation.md). |
| `lead.md` | Generated from the shared `core/modes/lead.md`. Used when Syn's PM mode launches this agent as a workstream lead: read, plan cards, build, report. |
| `worker.md` | Generated from the shared `core/modes/worker.md` with this agent's `worker_rules` (`agent.yaml`). The `worker` entry used by [delegated build](../03-protocols/delegated-build.md) and fan-out: one task card, one acceptance check, one JSON result. |

## Phases (Create mode)

Phase bodies are served one at a time by the `load_phase` tool, which refuses until the previous phase's gate is confirmed. Every phase ends with a `gate_request` call; only a human confirms it. See [The Gate Pattern](../03-protocols/gate-pattern.md).

1. **Research landscape**: map prior work and define the gap.
2. **Framework architecture**: the novel design and core hypothesis.
3. **Implementation blueprint**: data, evaluation, ablation plan; Data Modeller and Statistician review.
4. **Execute** (validated): build the prototype and produce results; build work can be delegated.
5. **Review and handoff**: Deep Learning Engineer and Backend Engineer reviews, research report, Syn sign-off.

## Consults and reviewers

Consults are isolated subagents that answer one question and return a verdict (APPROVED, NEEDS REVISION or BLOCKED; see [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)). They never nest.

- **Calls out to:** Researcher (phase 1, and on demand), Statistician and Data Modeller (phase 3), Deep Learning Engineer and Backend Engineer (phase 5), Syn (phase 5).
- **Declared reviewers** (`agent.yaml`): Researcher, Deep Learning Engineer, Backend Engineer, Data Modeller, Statistician, Gambini, Syn.
- **Consulted by (reverse of declared reviewers):** [Deep Learning Engineer](deep-learning-engineer.md), [ML Engineer](ml-engineer.md), [Syn](syn.md).

## Output directory

`shards/<project_name>/`

Gate-confirmed phases are committed to git as the record. Where each agent writes is listed in [Output Directory Map](../06-outputs/directory-map.md).

## How to start

- **Claude Code:** `/shards:applied-ml-scientist` (switch skill; calls `activate`).
- **Codex:** `$shards:applied-ml-scientist`, or `codex -p shards-applied-ml-scientist`.
- **Through Syn:** `/shards:syn` triages and calls `activate(agent="applied-ml-scientist", mode="switch")`.
- **Consult subagents:** `applied-ml-scientist`, `applied-ml-scientist-review`, `applied-ml-scientist-advise`, `applied-ml-scientist-worker`.
- **Fan-out and delegated build:** the `applied-ml-scientist-worker` entry; see [Activation Modes](../03-protocols/activation-modes.md) and [Delegated Build](../03-protocols/delegated-build.md).

Reference material is reached through the `knowledge` job; see [Knowledge](../03-protocols/knowledge.md). Nothing is published yet, so install from source: [Install](../01-getting-started/install.md).

## See also

- [Deep Learning Engineer](deep-learning-engineer.md)
- [ML Engineer](ml-engineer.md)
- [Researcher](researcher.md) and [Statistician](statistician.md)
- [Autonomous Research](../03-protocols/autonomous-research.md)
- Source: `core/agents/applied-ml-scientist/AGENT.md`, `core/agents/applied-ml-scientist/agent.yaml`
