# workstreams.json Schema

```json
{
  "project": "<project name>",
  "created": "<date>",
  "type": "pm",
  "design": "shards/<project_name>/design.md",
  "status": "design | planning | executing | integration_review | complete",
  "execution_groups": [
    {
      "group": 1,
      "workstreams": ["workstream_a", "workstream_b"],
      "status": "pending | active | complete"
    }
  ],
  "workstreams": [
    {
      "name": "workstream_a",
      "specialist": "data-engineer",
      "directory": "shards/workstream_a/",
      "status": "initialized | active | review | revision | completed | blocked",
      "depends_on": [],
      "inputs": "description of inputs",
      "outputs": "description of outputs",
      "definition_of_done": "one sentence",
      "execution_group": 1,
      "size": "small | medium | large",
      "review_status": "pending | approved | needs_revision",
      "revision_count": 0,
      "artifacts": [],
      "integration_notes": ""
    }
  ],
  "delivery": {
    "strategy": "single | stacked",
    "prs": [
      { "id": "pr1", "base": "main", "workstreams": ["workstream_a"], "acceptance": "pytest tests/contracts -q" },
      { "id": "pr2", "base": "pr1", "workstreams": ["workstream_b"], "acceptance": "dbt build -s +model", "depends_on": ["pr1"] }
    ]
  }
}
```

`depends_on` drives scheduling. Optional per workstream: `"tasks_manifest"` (path to the lead's `tasks.yaml`)
and `"delegation_fallback"` (`null` when the lead used workers, otherwise the
reason it gave for a sequential or inline fallback). Optional at the top level: `"delivery"`, written in Phase 2 (`strategy` is `single` or `stacked`; a single plan lists at most one PR (or omits `prs`) and a stacked plan at least two `prs`, each naming its `base`, its `workstreams` and its `acceptance` command). Files without it stay valid. The JSON Schema is `core/schema/workstreams.schema.json` in the Shards repository.
