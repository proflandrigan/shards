---
name: source-evidence
description: Shared protocol — when a decision rests on an outside fact, have the Researcher find or check the sources before relying on it; on demand, never a mandatory step
type: reference
---

# Source Evidence

The Researcher answers one question: what do the sources say, and does this source support this statement? It works on demand. Most tasks never need it, and it is not a review step.

## When to consult

Consult the Researcher only when all three hold:

1. A decision or a published statement rests on a fact from outside the project.
2. Getting that fact wrong would change the decision, the plan or the reader's conclusion.
3. You cannot settle it more cheaply: the project files or a source the user supplied do not state it, and a quick local run would not show it.

Typical cases:

- **Setting a bar.** Acceptance criteria, thresholds or a verification plan where an accepted standard, benchmark or known failure mode may exist.
- **Choosing a method or architecture because of a paper.**
- **Relying on documented library, API or platform behaviour** that the plan depends on and you have not confirmed.
- **Publishing a report that cites outside sources.**

## When the idea comes from outside work

This applies when you are planning something new because of a paper, a published method, a product or a trend ("spec out a new recommender idea"). You own the spec; the Researcher supplies and checks its evidence.

1. **Before you choose candidates:** one `find` consult for what has been tried on this kind of problem, how well it worked, where it fails and at what scale. Skip it when the user gave you a research report that covers this; use its sources.
2. **Before the final spec review:** one `check` consult on the few outside statements the design rests on, as the spec words them. Fix the wording first, so the spec reviewers see checked claims.

Keep a well-known baseline in the comparison: a published result is a reason to test an idea, not proof that it works here. Ordinary projects that use standard methods skip both steps.

A task that relies on no outside fact gets no Researcher consult. Do not add one for reassurance, and do not record that you skipped it.

## How to consult

- You have a question and need sources: {{consult researcher entry=find task="<the question>"}}
- You have statements, with or without citations: {{consult researcher entry=check task="Check these statements against their sources"}}

Rules:

- **A broad request can be split.** If it has several independent parts, or more than about six statements, launch the general `researcher` subagent instead of an entry: tell it to read `modes/split.md` beside its entry files first, and give it the whole request. It runs up to four helpers in parallel and returns one merged answer. If the host cannot nest subagents, run one `find` or `check` consult per part, in parallel, and merge them yourself.
- Otherwise put everything in one consult per decision: the question or the numbered statements verbatim, the citations as written, the setting it must apply to (population, version, scale), and the decision it feeds.
- **Keep private data out of the brief's searchable parts.** Describe the problem in general terms. No customer names, internal identifiers, unpublished numbers or proprietary text.
- **Consults never nest.** If you are a consultant yourself, do not consult: use evidence the caller supplied, or list what is missing under "Open questions for the caller". If you are the lead, gather the evidence first and pass it to the reviewers who need it.

## How to use the answer

Evidence is not approval. The Researcher returns no verdict, sets no tier and needs no resubmission; you decide, and you own the decision. For each statement:

| Result | What you do |
|---|---|
| SUPPORTED | Use it with the citation and any limit the Researcher noted. |
| PARTLY SUPPORTED | Narrow the statement to what the passage says, or state the gap beside it. |
| CONTRADICTED | Do not rely on it. Change the statement or the plan, or show the user the disagreement and why you still hold it. |
| NOT FOUND | It is not shown to be false. Keep it only as a named assumption, or drop it. |
| COULD NOT ACCESS | The source was not read. Treat the statement as unverified, or ask the user for the document. |

If the Researcher reports that it has no web access, tell the user, record the statements as unverified assumptions and continue. Never fill the gap with citations from memory.

## Record

Where the decision is recorded (the phase's section of `project-specs.md`, or the report's references), add only what you used:

```
- **Source evidence:** <statement> — <result> — [<title>](<link>), <date>, <section or page>
```

As a consultant the Researcher writes no files. Nothing else is saved.
