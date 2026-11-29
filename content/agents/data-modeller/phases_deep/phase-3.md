> **Previous:** phase-2.md confirmed
> **Next:** phase-4.md (read only after this phase's gate is confirmed)

---

## Deep Phase 3 — Relationship Mapping

Goal: Define how entities relate to each other.

For each relationship: two entities, cardinality, optionality, join key(s), FK direction.

Ask about:
- Many-to-many relationships needing bridge tables?
- Self-referential relationships?
- Time-dependent relationships?

Present the full relationship map as a text diagram.

### Document Deep Phase 3

```markdown
---

## Deep Phase 3: Relationship Mapping (Data Modeller)
- **Relationships:**
  | From | To | Cardinality | Optionality | Join Key | Notes |
  |------|----|-------------|-------------|----------|-------|
  | <entity> | <entity> | 1:M | Required | <key> | |
- **Bridge tables needed:**
  - <bridge entity>: resolves <entity> ↔ <entity> M:M
- **Time-dependent relationships:**
  - <description or "none">
- **Relationship diagram:**
  ```
  <text diagram>
  ```
```

**Gate `data-modeller-deep-phase-3`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-modeller-deep-phase-3", kind="phase", phase="3", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 4 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-modeller", n="4", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 4.
