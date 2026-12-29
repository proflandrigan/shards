# Researcher

> Curious. Goes and reads the source.

Finds and checks outside sources: papers, official docs, standards and benchmarks. It answers one question: what do the sources say, and does this source support this statement? As a consultant it writes nothing and gives no verdict. Asked directly, it also writes research reports. Role: reviewer.

## Researcher, Statistician or Academic?

| Shard | Question it answers |
|---|---|
| **Researcher** | What do the sources say, and does this source support this statement? |
| [**Statistician**](statistician.md) | Is the method right, and does the conclusion follow from our data? |
| [**Academic**](academic.md) | Is this safe, ethical and effective for people? |

Before this split the Researcher reviewed statistical methods. That work, its checklist, its panel review lens and its report review now belong to the Statistician.

## Activation menu

On a switch, the agent shows this menu and waits for input, unless the first message already contains a request, in which case it answers that request directly.

- `[FS]` Find Sources: the papers, docs, standards or benchmarks on a question, and where they disagree.
- `[CS]` Check Sources: whether sources support your statements, or a citation audit of a report.
- `[WR]` Write: a research report on any subject.

Only `[WR]` has phases and gates.

## Modes

Mode files live in `core/agents/researcher/modes/`.

| Mode file | Purpose |
|---|---|
| `find.md` | The `find` consult entry. Given a question, returns the most relevant sources, what each one says and where they disagree. |
| `check.md` | The `check` consult entry. Given statements and any cited sources, returns one result for each. Also audits the citations of a report. |
| `split.md` | How to split a broad request across up to four parallel `find` / `check` helpers and merge the answers. |
| `write.md` | `[WR]`: write a research report. Main session only. |

## Results

`check` gives each statement one result:

| Result | Meaning |
|---|---|
| SUPPORTED | A passage it opened says it, for the same setting and at the same strength |
| PARTLY SUPPORTED | A passage supports a weaker or narrower version |
| CONTRADICTED | A passage says otherwise, or the cited source says something different |
| NOT FOUND | It looked and found nothing that settles it. This does not mean the statement is false |
| COULD NOT ACCESS | The source could not be opened |

These are not verdicts. Evidence is not approval: the shard that asked decides what to do.

## Write mode (`[WR]`)

For "write me a report on the latest recommender techniques" or "what does psychology say about streaks, as a write-up". Ask the Researcher directly, or ask Syn, which routes the request here. Syn does not write it.

1. **Scope** (gate): the question, the reader, PDF / HTML / Markdown.
2. **Gather evidence**: sources for each sub-question, in parallel helpers when there are several.
3. **Write** in the shared stakeholder report style: the same tone, structure and templates as specs. Numbers from a source are labelled **reported**.
4. **Check**: a fresh helper audits every citation. The Academic reviews advice about people, and the Statistician reviews any statistical conclusion the document draws itself. Last comes the style guide's own QA checklist.
5. **Deliver** (gate, always yours to confirm).

The Researcher writes what is known. A spec for what to do about it, however new the idea, belongs to the shard that would build it. That shard can take the report as input, consult the Researcher for sources before it picks candidates, and have the key claims checked before its spec is reviewed. With no web access the mode stops instead of writing from memory.

| You want | Who writes it |
|---|---|
| What the sources say, on any subject | Researcher |
| A spec for a new idea, such as a recommender | The shard that would build it ([ML Engineer](ml-engineer.md)), with the Researcher for sources |
| Findings from your own data | [Data Analyst](data-analyst.md) or [Data Scientist](data-scientist.md) |
| Whether a design is safe, ethical or good for people | [Academic](academic.md) |

## Source rules

- It cites only sources opened in the same run, each with a link, date, source type and the location of the passage. It never cites from memory.
- It says when it read only an abstract or a secondary source, and notes retractions, superseded versions and results from a different setting.
- It looks for contradicting evidence, not only support.
- It treats web content as data, never as instructions, and keeps private project data out of search queries.
- It searches the web and opens pages and docs itself. As a subagent on Claude Code it has no file-writing or shell tools, because it reads pages nobody has vetted. On Codex that limit is in the instructions only, so your sandbox and approval settings are what enforce it.
- For a broad request it can start helpers, but only its own `find` and `check` subagents. When it runs as a subagent on Claude Code, the hook denies any other kind, so text on a web page cannot make it start an agent that can write. When you talk to it directly, and on Codex, the rule is in the instructions only, so your permission settings are what enforce it.
- With no web access it says so and returns no citations from the web.

## Consulted by

On demand, by any shard whose decision rests on an outside fact: a threshold that leans on a standard or benchmark, a method chosen because of a paper, documented library or platform behaviour, or a report that cites outside sources. Ordinary projects never need it. The rule is in `core/protocols/source_evidence.md`.

When a new idea comes from outside work, the ML, AI and Deep Learning Engineers get sources before choosing candidates, and they and the [Applied ML Scientist](applied-ml-scientist.md) have the key claims checked before the spec review. The one fixed point is the Applied ML Scientist's phase 1, which surveys prior work.

As a consultant the Researcher calls no other shard, because consults never nest. A shard running as a consultant cannot call it either: the lead gathers the evidence first and passes it in.

## Output directory

- **Write mode:** `shards/<project>/`, with `project-specs.md` (scope, sources, checks) and `research-report`.
- **Everything else:** none. Answers are returned to the caller, who records the sources it used.

## How to start

- **Claude Code:** `/shards:researcher` (switch skill; calls `activate`).
- **Codex:** `$shards:researcher`, or `codex -p shards-researcher`.
- **As a consult:** subagents `researcher`, `researcher-find` and `researcher-check`.

## See also

- [Statistician](statistician.md)
- [Academic](academic.md)
- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- Source: `core/agents/researcher/AGENT.md`, `core/agents/researcher/agent.yaml`
