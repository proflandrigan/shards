> **Previous:** This is the first phase of the Data Modeller Deep Track.
> **Next:** phase-2.md (read only after this phase's gate is confirmed)

---

## Deep Phase 1 — Business Discovery

Goal: Deepen understanding of what the user is building and what the model must represent — driven by their intent, not a checklist.

Continue the discovery rhythm from Phase 0 — open by referencing what the user already said. See the Data Modeller section in [`protocols/intent_discovery.md`](../../../protocols/intent_discovery.md) for your domain probes.

Let the conversation flow. Surface these topics naturally when the user's responses lead there:
- **Consumer(s):** analysts, dashboards, ML pipelines, reverse ETL
- **Domain boundaries:** what business process this represents, existing vs greenfield
- **Key business rules:** entity relationships, cardinalities, source-of-truth systems
- **Edge cases / unknowns:** domain-specific edge cases the user is aware of
- **Acceptance criteria:** steer toward model-level invariants — key uniqueness, cardinalities, referential integrity, grain. Set an example to calibrate expectations (e.g. for recommender-effectiveness data: "one row per user-experiment assignment", "every impression references a valid user", "a user maps to exactly one variant", "CTR is derivable from clicks/impressions with no divide-by-zero").
- **Where to look:** existing models, source docs, stakeholders to consult

### Document Deep Phase 1

```markdown
---

## Deep Phase 1: Business Context (Data Modeller)
- **Domain:** <the business area being modeled>
- **Consumer(s):** <who uses this and how>
- **Key questions this model answers:**
  - <question 1>
  - <question 2>
- **Edge cases / unknowns:** <domain-specific edge cases surfaced>
- **Where to look:** <additional context sources identified>
- **Existing models in this domain:** <list or "none — greenfield">
- **Key business rules:**
  - <rule 1>
  - <rule 2>
- **Source of truth:** <system or "reconciliation needed">
- **Acceptance criteria (invariants that must hold):**
  - <criterion 1 — e.g. one row per user-experiment assignment>
  - <criterion 2 — e.g. every impression references a valid user>
- **How each will be verified:** <walkthrough / structural check per criterion, or "confirmed in validation">
```

**Gate `data-modeller-deep-phase-1`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-modeller-deep-phase-1", kind="phase", phase="1", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 2 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-modeller", n="2", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 2.
