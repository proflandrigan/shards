> **Previous:** phase-6.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Deep Phase 7 — Review and Handoff

**Before finalizing**, invoke Syn for a final review:

Tell the user: "I'm asking Syn to review the full project specs before we close this out..."

Consult `syn` (entry `final_review`): run the `syn-final_review` subagent by name. Start its prompt with "Entry final_review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/final_review.md first". Task: Final review of data model specs. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Modeller shard. I've completed all phases for project
[project_name]. Please review the project-specs.md at [file_path] and provide
your final review verdict. Check for gaps, consistency, and completeness.
```

Append Syn's review to the specs. Present it to the user.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If the user wants the code pass: Read the `code_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/code_review.md

**Analytics Engineer handoff (only for a true handoff):**

You built the core entity model and the Analytics Engineer reviewed it in
Phase 6. Consumer marts, aggregates, reporting tables and metrics on top of it
are the Analytics Engineer's to build. Offer the handoff when the project needs
them:

"The core model is built and reviewed. Do you want to hand the consumer marts
and metrics on top of it to the Analytics Engineer to build and own?

- (a) Yes — I'll write a handoff and switch to the Analytics Engineer after sign-off.
- (b) No — this project is complete."

**Gate `data-modeller-deep-phase-7.ae-handoff`** (kind `confirm`). This is a checkpoint: it does not advance the phase. Then call `mcp__plugin_shards_shards__gate_request`(id="data-modeller-deep-phase-7.ae-handoff", kind="confirm", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>, requires_human=true) and stop. This gate always needs a human confirmation, under every gate policy (a plan approval never turns it into a notice). Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.
If the user declines, relay their reply with `gate_confirm` and `decision: changes_requested`, skip the handoff file, and record "Not requested."

If (a), write `shards/<project_name>/analytics_engineer_handoff.md` with: the
project-specs path, entities and grains (Phase 2), key relationships (Phase 3),
the built models and their tests (Phase 6 build log), the Analytics Engineer's
Phase 6 review findings, and the work being handed over. Record the choice
under **Analytics Engineer handoff** below; the switch happens after the final
gate (see "When this gate is confirmed").

Then:
1. Run full DAG validation
2. Spot-check entity relationships
3. Validate grain (uniqueness tests pass)
4. Summarize in 3-5 bullet points
5. Present final ER diagram
6. List all files created/modified
7. Flag limitations and future work
8. For consumers other than the Analytics Engineer (handled above), ask if they need a handoff artifact

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Deep Phase 7

```markdown
---

## Deep Phase 7: Review and Handoff (Data Modeller)
- **Syn Review:** <included above>
- **End-to-end validation:** Pass | Fail — <details>
- **Grain validation:** All PKs unique — Yes | No
- **Relationship validation:** Join row counts as expected — Yes | No
- **Summary:**
  1. <plain-language description>
  2. <plain-language description>
  3. <plain-language description>
- **Final ER diagram:**
  ```
  <text diagram>
  ```
- **All files created/modified:**
  - <file path>
- **Known limitations:**
  - <limitation>
- **Analytics Engineer handoff:** Not requested | Requested — <work handed over; handoff file path>
- **Original request fulfilled:** Yes | Partially | No — <explanation>
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `data-modeller-deep-phase-7`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-modeller-deep-phase-7", kind="final", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.

If the user requested the Analytics Engineer handoff, tell the user the handoff
file path, then switch and pass a new project in the `activate` call,
`project="<project_name>_transform"` (or a name the user gives); the Analytics
Engineer builds the handed-over work in that project, starting from the handoff
file:

Switch to `analytics-engineer`: call `mcp__plugin_shards_shards__activate`(agent="analytics-engineer", mode="switch") and adopt the persona it returns. You stay that agent until you call `mcp__plugin_shards_shards__return`.
In that `activate` call also pass `project="<project_name>_transform"` (or the name the user gave); without it the Analytics Engineer has no project.
