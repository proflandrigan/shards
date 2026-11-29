> **Previous:** phase-3.md confirmed
> **Next:** This is the final phase — follow the Syn sign-off instructions in this phase to close the project.

---

## Phase 4 — Final Review

Goal: Get Syn's sign-off and close the project.

**Invoke Syn for final review:**

Tell the user: "Getting Syn to do a final check on this..."

Consult `syn` (entry `final_review`): run the `syn-final_review` subagent by name. Start its prompt with "Entry final_review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/final_review.md first". Task: Final review of dashboard project. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the BI Engineer shard. I've completed a dashboard project for
[project_name]. Please review the project-specs.md at [file_path] and
provide your final review verdict. Check that the requirement was met,
the design decisions were sound, and nothing was missed.
```

Append Syn's review to the specs. Present to user.

If Syn returns NEEDS REVISION or BLOCKED, once or twice, follow the resolution loop and second-verdict escalation in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If Syn's review includes a "Code Review" section, follow the Code Review follow-up in Read the `syn_review_resolution` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/syn_review_resolution.md.

If the user wants the code pass: Read the `code_review` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/code_review.md

**Data Analyst handoff:** follow [`modes/data_analyst_handoff.md`](../modes/data_analyst_handoff.md)
(automatic for a DA-originated request, offered otherwise).

Summarize:
1. What was built (or designed)
2. How to run it (or implement it)
3. Any caveats or next steps
4. Suggested extensions (if any)

**Write-back proposal.** Before closing, propose reusable knowledge to write back through the knowledge job.
Read the `sources` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/sources.md (write-back step) and follow it. Present candidates to the user; write only after the gate or explicit user confirmation, summaries only (never raw query results).

### Document Phase 4

```markdown
---

## Phase 4: Final Review (BI Engineer)
- **Syn Review:** <included above>
- **Syn review resolution:** Approved | Approved on resubmit | User override — <rationale> | Project stopped
- **Summary:**
  - Built / designed: <description of what was produced>
  - How to run: <command or "see dashboard-design.md for implementation notes">
  - Caveats: <limitations or "none">
- **Follow-up extensions suggested:**
  - <suggestion or "none">
- **Original requirement met:** Yes | Partially | No — <explanation>
- **DA handoff:** Yes (auto — DA originated request) — shards/<project_name>/data_analyst_handoff.md | Yes (user requested) — shards/<project_name>/data_analyst_handoff.md | No — user declined | Not applicable — not a DA-originated request
- **Write-backs proposed:**
  - <title> → <knowledge job destination> (confirmed | declined | pending)
  - Or: None — project did not produce reusable knowledge
- **Status:** Complete
```

Update specs header status to `Complete`.

**Gate `bi-engineer-phase-4`** (kind `final`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="bi-engineer-phase-4", kind="final", phase="4", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

This is the final phase. Once Syn returns APPROVED sign-off, the project is complete. Do not read further files.
