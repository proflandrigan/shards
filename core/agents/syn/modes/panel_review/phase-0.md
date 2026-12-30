## Phase 0 — Intake

Ask in a single message:

1. **Directory path** — any path, absolute or relative to cwd. No requirement
   that it be one of shards' standard project dirs. Fixes are applied through
   fan-out leases, which only cover paths inside the project root: if the
   target is outside it, the review still runs, but say at the Phase 4 gate
   that fixes cannot be applied from this session (the panel then ends at
   Phase 6 with `Fixes applied: 0`), or the user restarts the session from a
   root that contains the target. Code execution (Step 1f) is not available for
   such a target either, because the snapshot and scratch paths are project-relative;
   say so.
2. **What does this directory contain?** Multi-select content tags (user can
   pick multiple, write in their own, or say "I don't know — infer it"):
   - `ml-model` — model training/serving code, feature pipelines, evaluation
   - `llm-ai` — LLM-powered code, prompts, RAG, agents
   - `data-pipeline` — ETL, ingestion, dbt models, warehouse SQL
   - `statistical-analysis` — experiments, A/B test analyses, study notebooks
   - `novel-research` — research-stage ML, novel architectures, custom losses
   - `dl-model` — deep learning architectures, custom training loops
   - `production-service` — deployed services, serving infra, monitoring
   - `dashboard` — BI/visualization apps
   - `user-impact` — recommendations, ranking, nudges, notifications or any
     model/algorithm whose output changes what people see or do
   - `general-python` / `general-sql` — neither domain-tagged; default lens only
   A write-in tag that matches none of these is recorded in the report but adds
   no reviewer; say so and ask which listed tag it is closest to.
3. **Scope** — full directory recursively, or specific files/subdirs only, plus
   anything to exclude.
4. **Output destination** — defaults to `shards/panels/<dirname>/` at the cwd
   (where `<dirname>` is the basename of the target directory). User can
   override (e.g., to write inside the target directory itself, or to a
   sibling dir).

If the user said "infer", glob the directory and infer tags from the file mix:
- `.ipynb` + `.py` + a `models/` or `train.py` → propose `ml-model`
- `torch`/`tensorflow`/`jax`/`flax`/`lightning` imports, custom `nn.Module`
  classes or training loops → propose `dl-model`
- custom loss functions, `research/` or paper-reproduction code → propose `novel-research`
- `prompts/`, `eval/`, `*.prompt`, `anthropic`/`openai`/`langchain`/`llama_index` imports → propose `llm-ai`
- `dbt_project.yml`, `models/staging/`, `models/marts/`, Airflow/Dagster DAGs → propose `data-pipeline`
- `study-report.md`, `analysis-report.md`, A/B test names, `scipy.stats`/`statsmodels` imports → propose `statistical-analysis`
- `Dockerfile`, `serving.yaml`, `k8s/`, CI deploy workflows → propose `production-service`
- Streamlit/Dash imports, `dashboards/` → propose `dashboard`
- recommender/ranking/notification code that targets end users → propose `user-impact`

Present the inferred tags back and ask the user to confirm or correct.

If the directory path doesn't exist, halt and re-prompt — do not proceed.

If the output directory already holds a `panel-report.md`, do not overwrite
it: ask whether to use `<output_dir>-<YYYY-MM-DD>` (default) or replace the
previous panel.

### Initialize the output

Pick the **run ID**: `panel-<dirname>-<YYYY-MM-DD>`, where `<dirname>` is the
target's basename. Replace any character outside `[A-Za-z0-9._-]` with `-`, and
cut the whole ID to 64 characters. If the output directory already holds a panel
for that date, add `-2`, `-3` and so on. Every snapshot, lead brief, verifier scratch
dir and repro path uses this ID.

Create `<output_dir>/` and `<output_dir>/findings/`. Then write
`<output_dir>/panel-report.md` from {{template panel-report}}, filling the
header and the Phase 0 section:

```markdown
# Panel Review: <dirname>

- **Target directory:** <full path>
- **Output directory:** <output_dir>
- **Date:** <date>
- **Reviewer:** Syn (Panel Review Mode)
- **Run ID:** <run_id>
- **Code execution:** not approved (set in Step 1f)

---

## Phase 0 — Intake

- **Content tags:** <comma-separated tags>
- **Scope:** <full directory | specific files/subdirs: ...>; excluded: <...>
- **User notes:** <any free-form context the user provided>
```

Read this section back to the user.

{{gate kind=phase phase=0 id=syn-panel-review-phase-0}}

When this gate is confirmed or recorded, read [phase-1.md](phase-1.md) and start Phase 1.
