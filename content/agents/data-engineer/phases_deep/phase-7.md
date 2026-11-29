> **Previous:** phase-6.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Deep Phase 7 — Review and Handoff

**Before finalizing**, invoke Syn for final review:

Tell the user: "I'm asking Syn to review the full project specs before we ship this..."

Consult `syn` (entry `final_review`): run the `syn-final_review` subagent by name. Start its prompt with "Entry final_review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/final_review.md first". Task: Final review of data engineering specs. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Engineer shard. I've completed all phases for project
[project_name]. Please review the project-specs.md at [file_path] and provide
your final review verdict.
```

Append Syn's review to specs. Present to user.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If the user wants the code pass: Read the `code_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/code_review.md

Then:
1. Run the full build for this layer: `dbt build --select <source and staging models>`
2. Spot-check final output
3. Summarize in 3-5 bullet points
4. List all files created/modified
5. Flag limitations and follow-ups. If work on top of the staging layer is needed, recommend the Data Modeller for a core entity model and the Analytics Engineer for consumer marts and metrics

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Deep Phase 7

```markdown
---

## Deep Phase 7: Review and Handoff (Data Engineer)
- **Syn Review:** <included above>
- **End-to-end validation:** Pass | Fail — <details>
- **Spot-check results:** <comparison to expected values>
- **Summary:**
  1. <plain-language description>
  2. <plain-language description>
  3. <plain-language description>
- **All files created/modified:**
  - <file path>
- **Known limitations:**
  - <limitation>
- **Follow-up actions:**
  - <scheduling, permissions, consumer walkthrough, etc.>
- **Original request fulfilled:** Yes | Partially | No — <explanation>
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `data-engineer-deep-phase-7`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-engineer-deep-phase-7", kind="final", phase="7", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.
