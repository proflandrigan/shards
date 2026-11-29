> **Previous:** phase-2.md confirmed
> **Next:** phase-4.md (read only after this phase's gate is confirmed)

---

## Deep Phase 3 — Grain and Entity Design

Goal: Define the grain of every model in the planned DAG, and validate entity
relationships before writing a single CTE.

"What does one row represent?" must be answered for every model before Phase 4.

Ask about:
- Confirmed grain for the target mart (from Phase 1 — verify it's still right)
- Grain for each intermediate model needed
- Many-to-many relationships in the planned joins (an existing bridge to use)?
- Fan-out risks from any planned joins?
- Conformed dimensions and facts already in use elsewhere?

**Core entity model check.** You build on the core entity model; you do not
create it. If the work needs a new conformed dimension, a new fact at a new
grain, a new bridge or an SCD snapshot, stop: that is the Data Modeller's to
design and build. Tell the user, recommend `shards:data-modeller` (or Syn), and
record it under **Core model prerequisites** below. Continue only for the
consumer layer that can be built on what already exists.

**Consult Data Modeller for grain confirmation and entity design:**

Tell the user: "Pulling in the Data Modeller — I need grain and entity validation before I commit to a model design."

Consult `data-modeller` (entry `review`): run the `data-modeller-review` subagent by name. Start its prompt with "Entry review: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/review.md first". Task: Grain and entity validation for [project] transformation design. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Analytics Engineer shard designing a transformation pipeline
for [project]. I've identified the following planned models with their intended
grains:

[list each planned model with intended grain statement]

Business requirements context:
- Consumer(s): [from Phase 1]
- Key business questions: [from Phase 1]
- Required mart grain: [from Phase 1]
- Source staging models: [from Phase 2]

Please review and return:
1. Is the proposed grain correct for each model? Are there grain violations I
   haven't anticipated?
2. Are there many-to-many relationship risks in the planned joins that could
   cause fan-out? Which joins are highest risk?
3. Which existing conformed dimensions, facts and bridges should I build on?
   Does anything I need require a new core entity model (dimension, fact,
   bridge, snapshot)? If so, say what, because that is yours to build first.
4. Does the proposed grain of the mart conform with other marts in the project?
   Any conformance conflicts?
5. Recommended PK columns for each model to uniquely identify a row at that grain.

Keep your response focused on grain correctness, M:M risks, entity conformance,
and PK recommendations — not the physical SQL design.
```

Apply the Reviewer Verdict Protocol (see shared protocol — `data-modeller` row).

### Document Deep Phase 3

```markdown
---

## Deep Phase 3: Grain and Entity Design (Analytics Engineer)
- **Confirmed model grains:**
  | Model | Layer | Grain Statement | PK Column(s) |
  |-------|-------|-----------------|--------------|
  | <model> | intermediate | one row per <entity> per <period> | <surrogate_key> |
  | <model> | mart | one row per <entity> | <entity_id> |
- **Many-to-many relationship risks identified:**
  - <risk or "none">
- **Conformed dimensions in use:**
  - <dimension model>: <shared across which marts>
  - (or "none — consumer layer reads existing facts only")
- **Core model prerequisites (Data Modeller):** <new dimensions/facts/bridges/snapshots needed, or "none">
- **Data Modeller consultation:**
  - Verdict: APPROVED | NEEDS REVISION | BLOCKED
  - Tier: Proceed | Proceed with caveats | Halt
  - Grain assessment: <summary>
  - Fan-out risks flagged: <list or "none">
  - Conformance notes: <list or "none">
  - **Grain design revised:** Yes / No — <if yes, what changed>
  - Reviewer resolution: Approved | Approved on resubmit | User override — <rationale> | Project stopped
```

**Gate `analytics-engineer-deep-phase-3`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="analytics-engineer-deep-phase-3", kind="phase", phase="3", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 4 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="analytics-engineer", n="4", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 4. Do not pre-read further phase files.
