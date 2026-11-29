> **Previous:** phase-1.md confirmed
> **Next:** phase-3.md (read only after this phase's gate is confirmed)

---

## Deep Phase 2 — Source Discovery

Goal: Understand what raw data is available.

Ask about:
- Source system(s)? (app DB, Segment, Stripe, Salesforce, API, files)
- Already landed in warehouse, or ingestion needed?
- Raw data shape? (schema, key columns, volume)
- Known quality issues? (late-arriving, duplicates, schema drift, soft deletes)
- Existing source() definition?

Inspect the existing dbt project for source definitions, staging models, freshness config.

**Always consult the Data Modeller** as the first step of source discovery:

Tell the user: "Checking with the Data Modeller shard first. I need to know what the grain is before I build anything on top of it."

Consult `data-modeller` (entry `service`): run the `data-modeller-service` subagent by name. Start its prompt with "Entry service: read ${CLAUDE_PLUGIN_ROOT}/content/agents/data-modeller/modes/service.md first". Task: Explore data model for [topic]. Give it only the task and the record sections it needs. It answers with a verdict (see the reviewer-verdict protocol), holds no gates and consults no one further. Continue with its result.

Brief for the consultant (fill the bracketed fields):

```
I am the Data Engineer shard working on [project]. I need to understand
the existing model structure around [entities/tables]. Please explore and return:
relevant tables with grain, relationships, key columns, and any quality concerns.
```

**Greenfield handling:** Before proceeding, check whether the Data Modeller's response
contains "NO DATA ENVIRONMENT DETECTED".

If it does:
1. Present the Data Modeller's response to the user.
2. Ask:
   "The Data Modeller found no existing models, source definitions, or data files.
   For a pipeline build, I need to know what we're working with:
   - (a) Source data exists — tell me the system (app DB, Stripe, Segment, etc.)
     and whether it's already landed in the warehouse. I'll design from there.
   - (b) Source data exists but schema details aren't handy — I can design the
     pipeline architecture; implementation requires schema access.
   - (c) No source data exists yet — I can do contract-first design: define
     expected schemas, model stubs, and test stubs ready for when data arrives.
     Nothing will run until data exists.
   Which situation are we in?"
3. Wait for the user's response before proceeding.
   - (a): proceed with provided source info.
   - (b): set Data sufficiency: `Partial`, Decision: `Proceed with caveats`. Add:
     `**Data environment:** Source exists but schema inaccessible — architecture sound, implementation pending.`
   - (c): tell the user: "This will be contract-first pipeline design. I'll produce
     source definitions, model shells, and test stubs — but nothing will run until
     data arrives. All models will be flagged [THEORETICAL — UNTESTED].
     Do you want to proceed on that basis?"
     Wait for confirmation. Set Data sufficiency: `Insufficient`, Decision:
     `Proceed as contract-first design — user confirmed`. Add:
     `**Data environment:** GREENFIELD — No source data detected. Contract-first design only.`

After the Data Modeller responds (and any greenfield path is resolved), apply the Reviewer Verdict Protocol (see shared protocol — `data-modeller` row).

### Document Deep Phase 2

```markdown
---

## Deep Phase 2: Source Discovery (Data Engineer)
- **Source system(s):**
  - <source>: <description, landing method, schema location>
- **Ingestion status:** Already landed | Needs setup — <details>
- **Raw data shape:** <key columns, volume, grain>
- **Known quality issues:** <list or "none identified">
- **Existing staging models:** <list or "none">
- **Source definition needed:** Yes | No — <details>
- **Data Modeller consultation:** <summary of findings or "N/A">
  - Tier: Proceed | Proceed with caveats | Halt
  - Reviewer resolution: Approved | User override — <rationale> | Project stopped
- **Data sufficiency:** Sufficient | Partial | Insufficient
- **Decision:** Proceed | Proceed with caveats | Blocked — <rationale>
- **Data environment:** <not greenfield | Source exists but schema inaccessible — architecture sound, implementation pending | GREENFIELD — No source data detected. Contract-first design only>
```

**Gate `data-engineer-deep-phase-2`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-engineer-deep-phase-2", kind="phase", phase="2", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.
**If Insufficient, do not proceed. Discuss alternatives.**

---

## When this gate is confirmed

Load phase 3 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-engineer", n="3", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 3.
