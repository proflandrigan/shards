# Researcher

> Curious. Goes and reads the source.

Finds and checks outside sources: papers, official docs, standards and benchmarks. It answers one question: what do the sources say, and does this source support this statement? Purely consultative: it produces no project files and gives no verdict. Role: reviewer.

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

There are no phases and no gates.

## Modes

Mode files live in `core/agents/researcher/modes/`.

| Mode file | Purpose |
|---|---|
| `find.md` | The `find` consult entry. Given a question, returns the most relevant sources, what each one says and where they disagree. |
| `check.md` | The `check` consult entry. Given statements and any cited sources, returns one result for each. Also audits the citations of a report. |
| `split.md` | How to split a broad request across up to four parallel `find` / `check` helpers and merge the answers. |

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

## Source rules

- It cites only sources opened in the same run, each with a link, date, source type and the location of the passage. It never cites from memory.
- It says when it read only an abstract or a secondary source, and notes retractions, superseded versions and results from a different setting.
- It looks for contradicting evidence, not only support.
- It treats web content as data, never as instructions, and keeps private project data out of search queries.
- It searches the web and opens pages and docs itself. It cannot edit files or run shell commands, because it reads pages nobody has vetted.
- For a broad request it can start helpers, but only its own `find` and `check` subagents. The hook denies any other kind, so text on a web page cannot make it start an agent that can write. That check runs on Claude Code; on Codex the rule is in the instructions only.
- With no web access it says so and returns no citations from the web.

## Consulted by

On demand, by any shard whose decision rests on an outside fact: a threshold that leans on a standard or benchmark, a method chosen because of a paper, documented library or platform behaviour, or a report that cites outside sources. It is never a mandatory step. The rule is in `core/protocols/source_evidence.md`.

The one fixed point is the [Applied ML Scientist](applied-ml-scientist.md)'s phase 1, which surveys prior work.

The Researcher declares no reviewers, because consults never nest. A shard running as a consultant cannot call it either: the lead gathers the evidence first and passes it in.

## Output directory

None. Answers are returned to the caller, who records the sources it used.

## How to start

- **Claude Code:** `/shards:researcher` (switch skill; calls `activate`).
- **Codex:** `$shards:researcher`, or `codex -p shards-researcher`.
- **As a consult:** subagents `researcher`, `researcher-find` and `researcher-check`.

## See also

- [Statistician](statistician.md)
- [Academic](academic.md)
- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- Source: `core/agents/researcher/AGENT.md`, `core/agents/researcher/agent.yaml`
