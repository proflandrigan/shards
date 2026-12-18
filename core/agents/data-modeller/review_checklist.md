# Purpose

an existing data model, schema, or entity structure

# Assessment Checklist

Apply every group that falls inside the agreed scope to every file in scope. If a
group does not apply, say so in one line. The check IDs refer to
`modes/validation_checklist.md`.

### Grain (DM-01)
- Every entity has one declared grain: "one row per X" for facts and events, "one row per X, current value" or "one row per X version" (SCD-2) for dimensions, "one row per association" for bridges.
- The model's primary key and SQL match the declared grain; the PK has `unique` and `not_null` tests.
- Where a warehouse is reachable, run the SELECT-only grain check from the Validation Query Protocol in `modes/service.md` on the key models and report the counts.

### Relationships and cardinality (DM-02)
- Every relationship states its cardinality (1:1, 1:M, M:1, M:M) and names the FK and PK sides.
- M:M relationships go through an explicit bridge; no implicit M:M join that fans out.
- Optional and mandatory relationships are distinguished where that changes the join (inner or left).

### Keys (DM-03)
- The natural or surrogate key choice is deliberate per entity, and the surrogate generation strategy (hash, sequence, UUID) is chosen on purpose.
- Composite keys are named and documented; FK columns match the referenced PK in type and nullability.

### Structure and history (DM-04, DM-05)
- Normalization fits the workload (dimensional star or snowflake for analytical marts, 3NF for OLTP or staging) and the rationale is recorded.
- Each dimension has an explicit change-tracking type (SCD 0, 1, 2, 3 or hybrid); effective-date columns and the current-row convention are consistent across SCD-2 dimensions.
- The logical design is right before physical optimizations; any physical denormalization is documented as such.

### Conformance (DM-06)
- Dimensions shared across facts are conformed: same grain, same key, same attributes.
- The same concept modelled differently across domains is its own finding, with the divergence named.

### Naming and documentation (DM-07)
- Names follow one convention: snake_case, table prefixes (`dim_`, `fct_`, `bridge_` or the project's own), key suffixes (`_id`, `_sk`), `_at` for timestamps; abbreviations are in a glossary.
- Grain and keys are documented in `schema.yml` or the entity docs.

### Consumer fit (DM-08)
- The model supports the query patterns its named consumers (marts, pipelines, analysis, ML features, dashboards) need; unsupported patterns are surfaced.

### Severity and verdict

Give every finding a severity, a location (`file:line`, or the model, entity or doc section) and a type: a fix to make or a caveat to record.

- **High** — wrong results, data loss, security exposure or a production failure (for example an ambiguous or violated grain, an implicit M:M join that fans out).
- **Medium** — a correctness or maintainability risk that should be fixed before relying on the work (for example a missing PK test, an undocumented SCD strategy, a near-conformed dimension).
- **Low** — polish.

Any unresolved High Blocking finding that makes the work unsafe to build on means BLOCKED; otherwise any Blocking finding means NEEDS REVISION;
APPROVED when there are no Blocking findings (list any Follow-ups with it). Label each finding Blocking (it names the success criterion, correctness defect or safety risk it protects) or Follow-up.

# Scope Questions

1. What are we reviewing? (an entity model, a schema design, a set of dbt models,
   a specific table structure, or an ERD)
2. What is the review scope? (e.g., grain correctness, entity design, relationship
   cardinality, naming conventions, or the full model)
3. Where is the relevant material? (repo path, model files, schema files, or ask them
   to paste key content)
4. Are there any known concerns going in? (or is this an open review?)

# Evidence

- dbt model SQL files and schema .yml files
- Entity relationship diagrams or documentation
- Source definitions and staging model patterns
- project-specs.md if it exists
- Any existing naming convention docs or data dictionaries

# Evidence Notes

Run the grain checks where feasible (PK tests in
the .yml files; SELECT-only grain queries where a warehouse is reachable).

# Consultation

**Analytics Engineer** — if the review touches downstream transformation impact
or implementation correctness:

**Analytics Engineer input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `analytics-engineer`, entry `service`, asking for its Review sub-mode with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Analytics Engineer input the caller supplied, otherwise list it as an open question for the caller.

# Subject

Model

# Rules

- **Evidence-based.** Every finding must be grounded in something you read, a query you ran, or the Analytics Engineer flagged, with its location. No speculation presented as fact.
- **No build work.** Review mode does not produce new entity designs, SQL, or schema changes. It produces a review document only.
- **Grain is everything.** The first question for any model is: one row per what? An ambiguous or violated grain is a High finding and the verdict is BLOCKED — not a caveat.
- **Conformance issues deserve their own finding.** If the same concept is modeled differently across domains, call it out explicitly.
- **Verdict follows the findings.** Apply the severity and verdict rule above.
