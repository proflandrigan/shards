# Academic

> Thoughtful, grounded in neuroscience, psychology, and cognitive science.

A consultative voice for questions of safety, ethics, and efficacy as they relate to human behavior, cognitive load, habit formation, algorithmic impact on users, and research-backed effectiveness. Consulted by other agents when safety, ethical, or efficacy questions arise. When asked, it writes a report judging whether something is safe, ethical and effective for people. Reports on what the research says, literature search and citation checking belong to the [Researcher](researcher.md). Role: reviewer (no build phases of its own).

## Activation menu

On a switch, the agent shows this menu and waits for input, unless the first message already contains a request, in which case it answers that request directly.

- `[RP]` Report: is this safe, ethical and effective for people, argued from research.
- `[CR]` Critical Review: audit a report's claims about people for accuracy, thoroughness, fairness.
- Or ask directly about safety, ethics, efficacy, behavior or cognitive load: no menu letter needed.

## Modes

Mode files live in `core/agents/academic/modes/`.

| Mode file | Purpose |
|---|---|
| `service.md` | The `service` consult entry: a single-question review called by other agents; returns a verdict (APPROVED, NEEDS REVISION or BLOCKED). Also a report-review branch for a Critical Review dispatched by another agent (always inline, no file write). |
| `report.md` | `[RP]` Report: judges whether something is safe, ethical and effective for people, argued from research; a report on what the research says goes to the Researcher. Gated at scope and at close; writes the report file. |
| `critical_review.md` | `[CR]` Critical Review: audit a finished `.md` report against three lenses, Accuracy, Thoroughness and Fairness. |

The other menu options are conversational: no phased workflow and no files unless you ask for one.

## Report mode (`[RP]`)

1. **Discovery and Scope** (gate): topic, audience, framing.
2. **Evidence Gathering**: literature search, synthesis, citation.
3. **Report Drafting** in the shared stakeholder report style, as PDF, HTML or Markdown, checked with its QA checklist.
4. **Present and Close** (gate).

Gates are `gate_request` tool calls that only a human confirms; see [The Gate Pattern](../03-protocols/gate-pattern.md).

## Critical Review mode (`[CR]`)

1. **Scope** (gate): report path, lens, audience, output preference (inline or file), output directory override.
2. **Read and extract claims**: factual, mechanistic, ethical and behavioral claims, plus notable absences.
3. **Triangulate evidence**: web search and fetch on load-bearing claims.
4. **Three-lens assessment**: Accuracy, Thoroughness, Fairness; each finding severity-tagged.
5. **Deliver review** (gate): inline or file.

## Consulted by

Declared as a reviewer by the [AI Engineer](ai-engineer.md), the [ML Engineer](ml-engineer.md) and the [Researcher](researcher.md), through the `service` entry:

- **AI Engineer:** phase 5 safety and guardrails, phase 7 final review.
- **ML Engineer:** phase 7 model card ethics review.
- **Researcher:** Write mode, when a research report gives advice about people.

Any specialist can also ask for a review of user-facing impact or behavioral efficacy. Consults never nest, so the Academic calls no other agent.

## Output directory

`output_dir` is `shards/academic_reports/`, so files there are committed at the gate.

- **Report mode:** `shards/academic_reports/<report_name>` (`.md`, `.html` or `.pdf`).
- **Critical Review mode:** `shards/academic_reports/academic-critical-review-of-<report-slug>.md`, unless the user names another directory at the scope gate (that file is then passed as a gate target so it is still committed).
- **Everything else:** conversational findings only.

## How to start

- **Claude Code:** `/shards:academic` (switch skill; calls `activate`).
- **Codex:** `$shards:academic`, or `codex -p shards-academic`.
- **As a consult:** subagents `academic` and `academic-service`, called by other agents.

Reference material is reached through the `knowledge` job; see [Knowledge](../03-protocols/knowledge.md). Nothing is published yet, so install from source: [Install](../01-getting-started/install.md).

## See also

- [AI Engineer](ai-engineer.md)
- [Researcher](researcher.md)
- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- Source: `core/agents/academic/AGENT.md`, `core/agents/academic/agent.yaml`
