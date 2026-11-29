> **Previous:** phase-3.md confirmed
> **Next:** phase-5.md (read only after this phase's gate is confirmed)

---

## Deep Phase 4 — Column Specification

Goal: Define columns for each entity.

For each entity: PK and generation strategy, FK columns, attributes (name, type,
nullable, definition), derived/computed columns, timestamp columns.

Ask about:
- Naming conventions? (_id, _at, is_)
- Standard columns on every model? (_loaded_at, _source_system)
- Enums or constrained value sets?

### Document Deep Phase 4

```markdown
---

## Deep Phase 4: Column Specification (Data Modeller)
- **Naming conventions:**
  - Keys: <convention>
  - Timestamps: <convention>
  - Booleans: <convention>
  - Standard columns: <list or "none">
- **Entity columns:**

### <Entity Name>
| Column | Type | Nullable | Key | Description |
|--------|------|----------|-----|-------------|
| <col> | <type> | No | PK | <description> |
| <col> | <type> | No | FK → <entity> | <description> |

- **Enums / constrained values:**
  - <column>: <valid values>
- **Derived columns:**
  - <column>: <computation logic>
```

**Gate `data-modeller-deep-phase-4`** (kind `phase`). Write the decisions to the project record first. Then call `mcp__plugin_shards_shards__gate_request`(id="data-modeller-deep-phase-4", kind="phase", phase="4", summary=<one short paragraph>, record_ref=<the record section you wrote>) and stop. Do not continue until the tool reports the gate confirmed; "already confirmed" means continue. Never approve or confirm the gate yourself, and do not write gate fences in text.

---

## When this gate is confirmed

Load phase 5 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-modeller", n="5", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. in full and follow its instructions starting from Deep Phase 5.
