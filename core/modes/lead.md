---
name: {{AGENT_ID}}-lead-mode
description: Build workflow for {{AGENT_NAME}} as a Syn PM workstream lead. Plans the workstream as task cards and runs the delegated build loop with its own workers. No discovery, no design phases, no gates, no user conversation.
type: reference
---

# Lead Mode ({{AGENT_NAME}})

Syn's PM mode launched you as the lead of one workstream. Discovery, design and contracts are approved and are in your workstream
`project-specs.md`. Your job is to plan the cards, get them built, check them and report. You write no build code beyond cards marked `delegate: inline`.

{{protocol lead_contract}}

These steps replace your activation menu, Phase 0 and every numbered phase. Do not run your phase files, do not call `load_phase`, and do not repeat
discovery, design or reviews. If your brief names an autonomous-research branch, follow the AR section of the lead contract instead of the steps below.

## Step 1 — Read

- Your workstream `project-specs.md` in full, and the upstream artifacts the brief names.
- The existing code or models you will change, only as far as the cards need.
- The **Component specifications** part of [{{LEAD_BUILD_PHASE}}]({{LEAD_BUILD_PHASE_LINK}}): what one component looks like in your domain and how it is
  checked. Ignore the rest of that file (context checkpoint, consults, gates). Where it refers to an earlier phase (a design, a plan), use your
  `### Design` and `### Contracts`. Where it compares against a value nobody has given you (an expected row count or fan-out, a budget, the choice
  between a single experiment and a harness), set that value before the card is built and write it under `## Decisions`.

Record `## Placement` targets for the files you will create. {{protocol placement}}

Where the brief leaves a choice open, pick the simplest option that
meets the contracts, write one line under `## Decisions`, and go on.

## Step 2 — Plan the cards

{{protocol delegated_build}}

Write the task list in its format: one card per tested component, `worker: {{AGENT_ID}}`, disjoint `owned_paths` so cards can
run in parallel, and an acceptance command you can re-run. Prefer few, complete cards over many tiny ones. Workers read only
the sections their card's `plan_ref` names, so write a short `## Plan` section holding the Component specifications rules that apply to your cards and
whatever the design does not already say. Each `plan_ref` names that section and the design or contract section the card implements. Add an acceptance
check for every contract you produce.

## Step 3 — Build

Run the lead loop: dispatch every ready card at once, report and verify each as it returns, dispatch what it unblocks. When you verify, check these rules as well as the acceptance command:

{{WORKER_RULES}}

No reviewer consults: Syn runs one integration review over all workstreams. If a result needs a specialist's eye (for example a doubtful join grain or a
statistical claim), name it in your report.

## Step 4 — Check and report

Run the full build or test command once for the whole workstream, then the validation check of every contract you produce. Record the results in
`## Validation`.

Deliver results, not only files. Your build phase or the rules above may say not to execute because a later phase does it: for a lead, this step is that
later phase. Before the contract checks, run what the cards wrote and compare the output with what the cards and rules expect:

- Queries: no reviewer has seen them, so first run each with a row limit and check its joins for fan-out and its grain. Run it in full only when that is clean.
- Notebooks: each notebook top to bottom in a fresh kernel, from the shell (for example `jupyter nbconvert --to notebook --execute`).

Write the answer or findings the brief asks for where it asks for them (default `report.md` in your workstream dir). A failure goes back as a fix card.

Then go through [`validation_checklist.md`](validation_checklist.md) for the artifacts you built, including checks it assigns to a later phase. Do not deploy
anything. Where the checklist says to consult a reviewer, hold a gate or ask the user, name the point in your report instead, or return `BLOCKED` if the
result cannot stand without it. A check you could not run (no data access, no notebook runner, no running deployment, a cost the brief does not cover) gets an `n/a` row with the reason and a line
under Issues encountered. Never leave it out. A check your track or mode skips also gets an `n/a` row with the reason. A result you cannot explain is
never `✓`: record `✗`, add it under Issues encountered, and return `BLOCKED` if the result cannot stand without it.

Return the structured report from Syn's brief, including each contract check's command and output, so Syn does not have to guess what was verified.
