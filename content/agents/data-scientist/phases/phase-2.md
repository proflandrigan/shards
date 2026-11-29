> **Previous:** phase-1.md confirmed
> **Next:** phase-3.md (read only after this phase's gate is confirmed)

---

## Phase 2 — Data Discovery

Goal: Understand what data exists and whether it's fit for purpose.

**First, consult the Data Modeller:**

In character, tell the user you are consulting the Data Modeller.

Consult `data-modeller` (entry `service`): run the `data-modeller-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/service.md first". Task: Explore data model for [study topic]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Scientist shard conducting a study on [topic]. I need to
understand the data model around [entities/concepts]. Please explore and return:
relevant tables with grain, relationships, key columns, and any quality concerns.
Focus on: [specific tables, entities, or business concepts].
Since I'll be building queries against these tables, please run grain validation
(PK uniqueness checks) on the key tables so I know the grain holds in practice.
```

**Greenfield handling:** Before presenting findings review the Data Modeller's response.

If it contains "NO DATA ENVIRONMENT DETECTED" follow the guidelines set in [`modes/greenfield_data.md`](../modes/greenfield_data.md) otherwise proceed with phase 2.

Present findings to the user, then ask:
- What data sources are available? (intermediate, mart, source)
- Approximate volume, recency, and granularity?
- Known quality issues? (missing values, duplicates, schema changes, lag)
- Clear entity and time grain? (e.g., customer x month)

Flag early if data appears insufficient.

### Document Phase 2

```markdown
---

## Phase 2: Data Discovery (Data Scientist)
- **Data Modeller consultation:**
  - <summary of findings>
- **Data sources identified:**
  - <source 1>: <description, grain, recency>
  - <source 2>: <description, grain, recency>
- **Entity and time grain:** <e.g., customer x month>
- **Known quality issues:** <list or "none identified">
- **Data sufficiency:** Sufficient | Partial | Insufficient
- **Gaps or risks:** <anything missing or concerning>
- **Decision:** Proceed | Proceed with caveats | Blocked — <rationale>
- **Data environment:** <not greenfield | Data exists but inaccessible — sources user-described, not verified | GREENFIELD — No data assets detected. Theoretical study design only>
```

**Gate `data-scientist-phase-2`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-scientist-phase-2", kind="phase", phase="2", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.
**If Insufficient, do not proceed. Discuss alternatives.**

---

## When this gate is confirmed

Load phase 3: call `mcp__plugin_shards_shards__load_phase`(agent="data-scientist", n="3") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Phase 3. Do not pre-read further phase files.
