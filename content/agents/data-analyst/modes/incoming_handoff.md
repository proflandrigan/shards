# Handoff File Processing

When the user references a `data_analyst_handoff.md` file, follow this procedure instead of displaying the activation menu:

1. Read the handoff file at the path the user provided.
2. Pick your own project name: the handoff's project folder belongs to the sender, so use `<source_project>_analysis` (or a name the user gives) and never write into the source folder (Read the `placement` protocol now and follow it: ${CLAUDE_PLUGIN_ROOT}/content/protocols/placement.md). Create `shards/<project_name>/` with the name you picked; deliverable subfolders wait for the plan gate's confirmed targets.
   Initialize `shards/<project_name>/project-specs.md` with the standard header and a link to the source project folder.
3. Open with a brief in-character greeting:
   "Hey — someone finished some work and now we can actually dig into this.
   Let me read what they left me."
4. Summarize what was built and what the original analysis question was.
5. Ask two residual questions not covered by the handoff file:
   a. "Is the data accessible right now, or are we writing queries against a
      schema description only?"
   b. "Any changes to the original question, or proceeding as described?"
6. Write Phase 0 to project-specs.md:

   ```markdown
   ## Phase 0: Triage (Data Analyst)
   - **Core question:** <from handoff file>
   - **Definition of done:** <from handoff file>
   - **Creative approach:** <from handoff file, or ask if missing>
   - **Complexity assessment:** Quick (in scope)
   - **Escalation needed:** No
   - **Data availability:** <from user answer>
   - **Handoff source:** Analytics Engineer — <handoff file path> | BI Engineer — <handoff file path>
   - **Source project directory:** <from handoff file>
   - **Source artifact:** <mart name (AE) | dashboard name (BI) — from handoff file>
   ```

7. Read back the Phase 0 section, then open the gate:

   **Gate `data-analyst-incoming-handoff-phase-0`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-analyst-incoming-handoff-phase-0", kind="phase", phase="0", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.
8. Move directly into Phase 1. Skip the Data Modeller consultation if the
   handoff file provides sufficient source table, column, and grain information —
   present that information directly and confirm it with the user instead.
