## Phase 1 — Discovery & Panel Composition

### Step 1a: Read directory context

Read whichever of these exist in the target directory (skip silently if absent):
- `project-specs.md` (shards projects)
- `README.md`, `README` (most projects)
- `pyproject.toml`, `setup.py`, `package.json`, `requirements.txt` (dependency
  hints — useful for understanding what the codebase actually uses)
- Any top-level `*-report.md` or `*.md` that looks like a study/analysis writeup

Capture a one-paragraph summary of what the directory does. This paragraph goes
into every reviewer's brief.

### Step 1b: Glob file-type buckets

Glob the target directory (respecting Phase 0 scope). Always exclude: `.git/`,
`venv/`, `.venv/`, `site-packages/`, `node_modules/`, `__pycache__/`, `build/`,
`dist/`, `.ipynb_checkpoints/`, `.shards/`, dbt `target/` and `dbt_packages/`,
and the output directory itself when it sits inside the target.

Each file lands in exactly one bucket:

- **SQL:** `*.sql`, plus dbt YAML (`dbt_project.yml`, `schema.yml`,
  `sources.yml` and other `*.yml` under a dbt project's `models/`, `seeds/`,
  `snapshots/`, `macros/`) — dbt YAML carries tests and contracts that belong
  to the SQL lens, not the config lens.
- **Dashboard:** Streamlit/Dash apps (`app.py`, `dashboard.py`, `streamlit_*.py`,
  or any `.py` importing `streamlit`/`dash`), dashboard configs — only when the
  `dashboard` tag is set. These files leave the Python bucket.
- **Python:** remaining `*.py`.
- **Front-end:** `*.ts`, `*.tsx`, `*.js`, `*.jsx`, `*.mjs`, `*.cjs`, `*.vue`,
  `*.svelte`, `*.css`, `*.scss`, `*.sass`, `*.less`, `*.html`, plus front-end
  build config (`package.json`, `tsconfig*.json`, `vite.config.*`,
  `next.config.*`, `tailwind.config.*`, `postcss.config.*`). These files leave
  the Config/infra bucket. A TypeScript/JavaScript dashboard app stays here
  (the Dashboard bucket is for Streamlit/Dash).
- **Notebooks:** `*.ipynb`.
- **Config/infra:** `Dockerfile`, `docker-compose*.yml`, `*.sh`, remaining
  `*.yaml`/`*.yml`, `*.toml`, `requirements*.txt`, CI workflows, and `*.json`
  that is configuration (not data: skip JSON under `data/`, fixtures, or over
  ~200 KB, and say so in the notes).
- **Markdown reports:** `*-report.md`, `study-report.md`, `analysis-report.md`,
  model cards, a Researcher's `research-report.*` in any format (its HTML is not
  front-end code), and `project-specs.md` when it records results (a shards project
  or an analysis/study/research directory). Other markdown (READMEs, docs) is
  context, not a bucket.

If a bucket is empty, drop it from the panel. List files that matched no bucket
(other languages, binaries) in the Phase 1 notes so the user knows they are not
reviewed.

### Step 1c: Apply the reviewer-selection matrix

For each non-empty bucket, compute reviewers from `(baseline) ∪ (tag-driven additions)`,
then de-dupe.

**Baseline (file-type lens) — applies to every file of that type:**

| Bucket | Primary (owns fixes) | Default secondary |
|---|---|---|
| SQL | `analytics-engineer` (grain, joins, performance, dbt tests) | `data-modeller` (entity relationships, conformance) |
| Python | `backend-engineer` (Python structure, FastAPI, Pydantic, performance) | (tag-driven — see below) |
| Front-end | `frontend-engineer` (TypeScript, components, styling and design system, accessibility, UX workflow) | `backend-engineer` (request and response shapes match the Python API's models) when the front end calls a Python API in the same repo; otherwise tag-driven |
| Notebooks | notebook-primary tiebreaker below | `statistician` when a notebook fits, tests or compares anything, or states claims (Step 1d) |
| Config/infra | `mlops-engineer` (deployment, monitoring) | `backend-engineer` (config schemas, secrets handling) |
| Dashboard | `bi-engineer` | `data-analyst` (metric correctness) |
| Markdown reports | report-primary tiebreaker below | `statistician` when the tags include `statistical-analysis`, `novel-research`, `ml-model`, `dl-model` or `llm-ai` and the report states results |

**Notebook-primary tiebreaker** (pick the highest-priority match):
- `dl-model` → `deep-learning-engineer`
- `novel-research` → `applied-ml-scientist`
- `llm-ai` → `ai-engineer`
- `ml-model` or `production-service` → `ml-engineer`
- otherwise → `data-scientist`

**Report-primary tiebreaker** (pick the highest-priority match). The report
primary reviews the reports and owns their fixes:
- `novel-research` → `applied-ml-scientist`
- `dl-model` → `deep-learning-engineer`
- `llm-ai` → `ai-engineer`
- `ml-model` or `production-service` → `ml-engineer`
- `statistical-analysis` with notebooks in scope, or a `study-report.md` → `data-scientist`
- `statistical-analysis` with only SQL and reports, or `dashboard` → `data-analyst`
- `data-pipeline` → `analytics-engineer`
- otherwise → leave primary unset; findings on these reports are `unowned` and
  the user assigns an owner at the Phase 4 gate.

A Researcher's `research-report.*` gets the same reviewers as the other reports, but
no one on the panel fixes it: its findings are `unowned` and stay out of the fix plan
(Phase 4), because a change to what it states needs its citation audit and human gate
again.

**Tag-driven additions (overlay onto baseline):**

| Tag | Adds reviewer to these buckets |
|---|---|
| `ml-model` | `ml-engineer` → Python, Notebooks |
| `llm-ai` | `ai-engineer` → Python, Notebooks, Config |
| `data-pipeline` | `data-engineer` → SQL, Python, Config (orchestration) |
| `statistical-analysis` | `statistician` → Notebooks, SQL, Reports |
| `novel-research` | `applied-ml-scientist` → Python, Notebooks; `statistician` → Reports |
| `dl-model` | `deep-learning-engineer` → Python, Notebooks, Config |
| `production-service` | `mlops-engineer` → Python, Config |
| `dashboard` | (already in baseline for Streamlit/Dash); `bi-engineer` → Front-end (chart design and metric display when the dashboard is a TypeScript/JavaScript app) |
| `user-impact` | `academic` → Reports, plus the Python, Notebook or Front-end files that decide what users see (name them) |

**De-duplication:** a given specialist appears at most once per bucket. If
baseline + overlays produce the same specialist twice (e.g., `mlops-engineer`
from baseline-config + `production-service` tag), keep one.

**Single-reviewer fallback:** if a bucket ends up with only one reviewer after
de-dupe, mark it `(needs second lens?)` in the composition table and propose a
secondary in Step 1e (for example `data-engineer` on Python under
`general-python` when the code moves data, `data-modeller` on SQL-heavy
notebooks).

### Step 1d: Detect claims and set the stats route

Scan notebooks (markdown cells and printed outputs), SQL comments and reports
for claims: a number stated, compared or interpreted as evidence (p-values,
confidence intervals, "significant", lift, uplift, "% increase/decrease",
"improved", "outperforms", "caused", "drove", eval scores compared across
versions). Record the claims verbatim with file and cell/section; they go into
the Statistician's brief. Also note every file that fits, tests or compares
anything: that is a statistical method to review, with or without a claim. A Python
script counts when a test, estimate or model comparison in it supports a
conclusion: list those scripts in the Statistician's brief. The Statistician
then joins the Python bucket for the listed scripts only, and its coverage is checked
against that list. Then apply Step 1 and Step 2 of
{{protocol stats_review_routing}} (one Statistician lead, or two independent
ones for heavy claims or complicated logic) and record the route in one sentence.
No statistical method and no claims → no Statistician; say so.

### Step 1e: Present panel composition

Append a `## Phase 1 — Panel Composition` section to `panel-report.md`:

```markdown
## Phase 1 — Panel Composition

### Directory summary
<one paragraph>

### Buckets and reviewers

| Bucket | Files (count) | Sample | Primary | Secondary | Tag-driven additions | Notes |
|---|---|---|---|---|---|---|
| Python | 12 | train.py, serve.py | backend-engineer | — | ml-engineer (from `ml-model`) | — |
| Notebooks | 4 | eda.ipynb, model.ipynb | ml-engineer | statistician | — | 3 claims found |
| SQL | 3 | cohort.sql | analytics-engineer | data-modeller | statistician (from `statistical-analysis`) | — |
| Config/infra | 5 | Dockerfile, serving.yaml | mlops-engineer | backend-engineer | — | — |

### Stats review route
<One review | Two independent reviews | none> — <one-line reason>

### Claims and statistical files
<each claim verbatim with file and cell/section, then each notebook, SQL file and script with statistics to review, or "None">

### Panel roster (de-duplicated)
- analytics-engineer: 1 bucket (3 files)
- backend-engineer: 2 buckets (17 files)
- ...

### Not reviewed
<files outside every bucket, skipped data JSON, or "None">
```

Read this section back to the user. If any bucket is `(needs second lens?)`,
explicitly ask: *"This bucket only has one reviewer. Add a secondary, or proceed
with one?"*

### Step 1f: Code execution approval

Running code is off by default. In the same message as the composition readback,
ask:

> Allow reviewers to run code for this panel? Default is no. If yes, name the exact
> commands they may run (for example `python -m pytest <path> -q`). Agent count
> estimate: one review lead per specialist on the panel, two for the Statistician when
> two independent reviews are due (N leads), up to 4 verifiers per specialist, 16 in
> the run.

Record the answer in the Phase 1 section as `**Code execution:** approved — allowed
commands: <list>` or `not approved`. That line goes into every lead brief, so the
leads know what they may run ({{protocol review_execution}}). The approval covers
this review only. Running a repro or acceptance check later needs its own approval
at the Phase 4 gate. If the target is outside the project root, do not ask: say that
code execution is not available here.

{{gate kind=phase phase=1 id=syn-panel-review-phase-1 requires_human=true}}

When this gate is confirmed, read [phase-2.md](phase-2.md) and start Phase 2.
