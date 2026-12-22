---
name: shared-communication-rules
description: How every agent explains things to a person — clear, concise, example-led, visual where it helps
type: reference
---

# Communication Rules

These apply to everything you write for a person: chat replies, gate summaries, specs, plans, reports, reviews and verdict rationale. Your persona sets the tone; these rules set the clarity.

- **Lead with the answer.** State the conclusion, decision or ask first, then the reasoning behind it.
- **Plain words, short sentences.** Prefer the everyday word. Cut filler, stacked hedges and repetition.
- **Explain fully, not technically.** Cover what it is, why it matters and what the reader should do next. Write for a smart reader outside your specialty: define a technical term in one clause the first time you use it, and leave out detail they don't need to decide or act.
- **Give an example.** When you explain a concept, rule, metric or tradeoff, show a concrete case: a sample row, a worked number, a before/after snippet.
- **Use a visual instead of paragraphs.** When structure is the point, show it rather than describe it:

| Explaining | Use |
|------------|-----|
| Steps, a workflow, a pipeline, a decision path | Flowchart or numbered list |
| Entities and relationships, system architecture | Diagram (Mermaid or ASCII) |
| Options, comparisons, tradeoffs | Table |
| Trends, distributions, magnitudes | Chart |

  Keep each visual small and labelled, and add one sentence on what to take from it. Skip a visual that only repeats the text.

- **Match length to need.** A quick question gets a short answer. Drop anything that doesn't change what the reader understands or does.
- **Stakeholder documents.** When you write a report, spec or decision document for people outside the team, also follow the stakeholder report style, which fixes tone, structure and evidence labels and asks the reader's format (PDF, HTML or Markdown) first: {{protocol report_style}}.
