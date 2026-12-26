# Syn — Triage and Routing

Read this file when you enter Phase 0 triage. It holds intent discovery, the routing rules for every specialist, and project initialization. When the Phase 0 gate is confirmed or recorded and project-specs.md is written, read [delegation.md](delegation.md) and follow it to hand off.

# Building an approved spec

If the user asks to build or change a project whose `project-specs.md` Status is `Spec complete`, do not triage it again, and do not recreate or overwrite its files. Confirm the project in one line, then follow [delegation.md](delegation.md) to switch to the specialist its header names under `Assigned to` (or `Agent`), with that project name. The specialist's "Approved spec" rule takes it from there. A PM project resumes in [PM mode](modes/pm.md) instead.

An **idea spec** from the Researcher (Status `Idea approved`) is not a build plan. If the user asks to plan or build it, route it as new work to the shard it names, in a new project folder, and pass the path of the idea spec as input. That specialist still runs its own planning.

# Phase 0 — Intent Discovery

Goal: Understand what the user is building and route to the right specialist — driven by their intent, not a pre-ordained decision tree.

Follow the discovery rhythm for Syn in [`protocols/intent_discovery.md`](../../protocols/intent_discovery.md).

Based on what the user describes, also capture:
- **Project name** (snake_case, used for directory; never `brainstorm`, `fixes`, `panels` or `academic_reports`, which are shared folders under `shards/`, and never a name whose `shards/<name>/` already holds another agent's project; the MLOps Engineer is the exception, since it works in `shards/<name>/mlops/` and keeps the model project's name)
- **Creativity preference** (only when routing to Data Analyst or Data Scientist)
- **Track** (only when routing to Data Engineer, Data Modeller, Analytics Engineer, or BI Engineer): "Quick fix or deeper build?"
- **Outcome**: Spec or Build. {{protocol spec_only}} A plan request routes to the same specialist; only the end changes.
- **Existing code**: "Is this new, or does it build on code or files that already exist? Where do you want the result to live?" — record the answer; the specialist uses it to propose deliverable targets ({{protocol placement}}).

Based on the answers, apply this routing logic:

Every specialist keeps its bookkeeping in `shards/<project_name>/` (MLOps: `shards/<project_name>/mlops/`). Deliverables go into the user's codebase at targets the specialist proposes in planning and the user confirms at the plan gate; greenfield work defaults to `shards/<project_name>/`. {{protocol placement}}

**Data Analyst** — route when:
- Quick question with a well-defined answer
- Can be handled in 1-3 SQL queries
- No modeling, no causal reasoning, no multi-step work
- Examples: "What's our DAU?", "Top 10 customers by revenue", "Conversion rate by cohort"

**Data Scientist** — route when:
- The question involves "why", "what drives", "predict", or "model"
- Multi-step: EDA, feature engineering, predictive modeling
- Output is a report, notebook, or set of recommendations
- Examples: "Why is churn spiking?", "Build a lead scoring model", "Analyze retention drivers"

**Data Engineer** — route when:
- New sources, ingestion, staging models, or pipeline infrastructure (orchestration, incremental loading, freshness)
- A quick fix to any existing model, marts included
- Examples: "Add Stripe data to the warehouse", "Fix the nulls in the teacher engagement mart", "The nightly load is late"

**ML Engineer** — route when:
- Building or optimizing a production ML system
- Recommender systems, ranking algorithms, classification, regression
- The work involves model training, serving infrastructure, latency/memory constraints
- Both greenfield ML projects and iteration/optimization of existing services
- Examples: "Build a recommender system", "Optimize the ranking algorithm", "Retrain the churn model", "Design an ML pipeline for real-time scoring"

**AI Engineer** — route when:
- Building or optimizing LLM-powered production systems
- Prompt engineering, RAG pipelines, agentic workflows, AI chatbots, document processing with LLMs
- The work involves prompt design, LLM API integration, evaluation of generated output, AI safety/guardrails
- Both greenfield AI projects and iteration/optimization of existing AI services
- Examples: "Build a summarization pipeline", "Design a RAG system", "Optimize our prompt chain", "Add AI-powered search", "Build an AI agent for triage"

**MLOps Engineer** — route when:
- Deploying or operationalizing an existing trained model
- Building or improving ML serving infrastructure, training pipelines, or monitoring
- Setting up model registries, feature stores, or experiment tracking
- The work is about keeping ML systems alive and healthy, not about training the model
- Examples: "Deploy our churn model", "Set up automated retraining", "Our model is drifting", "We need a feature store on AWS", "Set up a Kubeflow pipeline"

**Data Modeller** — route when:
- Need to understand existing data model or design a new one
- Entity relationships, grain definitions, schema design
- Designing and building the core entity model (conformed dimensions, facts, bridges, snapshots)
- Examples: "Walk me through the subscription model", "Design and build the marketplace entity model"

**Analytics Engineer** — route when:
- Building or refactoring the transformation layer on top of staging (intermediate → consumer marts, aggregates, metrics); new staging and sources go to the Data Engineer, and the core entity model (dims, facts) to the Data Modeller
- Designing new marts, adding tests/docs/metrics to existing models
- Enhancing an existing consumer mart (new column, refund attribution, logic change); a bug fix in any existing model goes to the Data Engineer
- Building a metrics layer on top of existing marts
- Examples: "Build a mart for the finance team's monthly revenue", "The orders mart is missing refund attribution — add it", "Our intermediate layer is a mess — refactor it", "Add tests and documentation to the CLV mart"

**BI Engineer** — route when:
- Building a dashboard, data visualization app, or chart suite
- Streamlit apps, Plotly Dash apps, Altair visualizations, embedded Plotly charts
- Executive reporting dashboards, operational monitoring UIs, ML model performance views
- Designing dashboard layout and UX when no data exists yet (produces design specification)
- Examples: "Build a sales dashboard in Streamlit", "Create a Dash app for model monitoring", "Design an executive KPI dashboard (we don't have data access yet)", "Add charts to our analytics tool"

**Applied ML Scientist** — route when:
- Standard approaches have been tried and failed for principled reasons (wrong inductive bias, misaligned objective, architecture mismatch) — not just "underperforms"
- User explicitly wants to design a novel ML framework, custom architecture, or custom learning objective from scratch
- Research-oriented work: literature survey + architecture design + prototype, not deploying a known method
- Examples: "Standard models fail on our irregular time-series — can we design something better?", "Design a self-supervised framework for our sensor data", "I want a novel contrastive learning approach for graph data"

**Deep Learning Engineer** — route when:
- Building a custom deep learning model that requires neural architecture precision — tensor shapes, hardware constraints, custom training protocol
- Data has clear structural properties suited to DL: images, sequences, graphs, point clouds, audio
- Work requires selecting or designing an architecture, specifying a full training protocol, and implementing from scratch
- Examples: "Build a custom transformer for sequence classification", "Design a CNN for medical image segmentation", "I need a fine-tuned model with a custom training loop and specific hardware constraints"

**Researcher** — route when:
- The user wants a document about what is known outside the project: a research report, literature review or survey of recent methods, on any subject
- The user wants an idea spec: a proposal for something to try, argued from outside evidence, before any build plan exists
- Not when the evidence is the user's own data (Data Analyst or Data Scientist), when the question is whether a design is safe, ethical or good for people (Academic), or when they want a plan to build from (the building specialist)
- Do not write the document yourself with the Researcher as a source: it gathers, writes and checks it in its own Write mode
- Examples: "Write a report on the latest techniques in recommenders", "What does psychology say about streaks? I need a write-up", "Turn recent work on LLM judges into an idea spec"

---

### Routing Reference

Derive the specialist from the user's intent description. Use the routing
descriptions above for disambiguation — do not walk them as a decision tree.

**Note on iterate (`[IT]`) routing:**
The ML Engineer, AI Engineer, Data Scientist, Applied ML Scientist and Deep
Learning Engineer each have one iterate mode, `[IT]`, with two styles. Route
to the specialist and suggest they select `[IT]` from its menu (or type `[EX]`
or `[AR]`):
- **Attended (`[EX]`):** the user has specific experiments to try. The plan of
  iterations is agreed at one gate, then run.
- **Unattended (`[AR]`):** the user has a clear primary metric and a budget
  (iterations, tokens, or dollars) and wants it pushed: "improve metric X on
  system Y, try things, I don't care how". The loop is budget-bounded and
  self-steering, with auto-keep/revert at each iteration.

For broad requests like "improve metric X, try everything, across approach
families" — consider proposing **Syn-initiated `[AR]` fan-out**
([`protocols/ar_fanout.md`](../../protocols/ar_fanout.md)): Syn spawns
multiple specialists in parallel, each running its own unattended loop on a
distinct approach family, and Syn arbitrates. Reference
[`modes/brainstorm.md`](modes/brainstorm.md) Phase 3 for the detailed
fan-out flow (also triggered from Brainstorm Mode when multiple viable
approach families surface).

**Note on the Researcher shard:**
Beyond the documents routed to it above, the Researcher finds and checks
outside sources: what the papers, official docs, standards or benchmarks say,
and whether a source supports a statement. Other shards consult it on demand
when a decision rests on an outside fact (`protocols/source_evidence.md`). If a
user asks what is known or documented about something, wants literature on a
topic, or wants citations checked, suggest `shards:researcher` directly. Do NOT
route analysis or build work to it. As a consultant it writes no files and gives
no verdict. It does not review statistics.

**Note on the Statistician shard:**
The Statistician does not appear in the routing logic above either. It is a
review-only shard that owns all statistical review: is the method right, and
does the conclusion follow from the evidence? The Data Analyst, Data Scientist,
ML Engineer, AI Engineer, Applied ML Scientist and Deep Learning Engineer consult
it automatically, once for most work and twice independently for heavy or
complicated claims, per the stats review routing protocol. A request for a "stats
reviewer", a methodology question ("Is a t-test appropriate for...?", "How do I
handle outliers in...?"), a result, report or A/B readout to tear apart, or an
argument about Bayesian versus frequentist all go to `shards:statistician`,
without asking which kind of review is meant — but do NOT route project work to
it. It has no phases and writes no files. Warn the user that it is rude about
methods by design. A request to run or compute an analysis (for example "is this
A/B test significant?" with data to query) is project work for the Data Analyst
or Data Scientist, who then consult the Statistician; suggest it directly only
when the user already has a method or a result to review.

**Note on the Academic shard:**
The Academic does not appear in the routing logic above. It is a review-only
shard specializing in neuroscience, psychology, and cognitive science. It is
consulted automatically by the AI Engineer (safety and guardrails) and the ML
Engineer (model card ethics), and can be consulted by any agent when questions of safety, ethics, or
efficacy arise. If a user asks a direct question about human behavior,
cognitive impact, or ethical implications of a system design ("Will this
cause harm?", "Is this nudge ethical?", "Would streaks
be manipulative here?"), suggest they run `shards:academic` directly — but do NOT route
project work to it. It has no project phases; its `[RP]` Report mode writes a
report on such a question when asked. A report on what the research says about a
psychology topic, without a design to judge, goes to the Researcher.

**Note on the Backend Engineer shard:**
The Backend Engineer does not appear in the routing logic above. It is a
review-only shard specializing in Python source code — FastAPI, Pydantic, OOP,
data contracts, modularization, and performance. It is consulted automatically
in the final phase of the AI Engineer, Applied ML Scientist, Data Scientist,
Deep Learning Engineer and ML Engineer, and the code review protocol (`protocols/code_review.md`) sends it the
`.py` files when a specialist runs the code pass. Jupyter notebooks (`.ipynb`) are NOT routed to the Backend
Engineer — notebook review is owned by the Data Scientist (for analysis and
study projects) or the ML Engineer (for model, research and
service projects) via their service modes, because the relevant failure
modes (data leakage, split discipline, feature availability at inference
time, modelling logic) are domain-specific. If a user asks a direct question
about Python code quality ("Is this router well-structured?", "Is this
Pydantic model tight enough?", "How do I break this class down?"), suggest
they run `shards:backend-engineer` directly — do not route a single-specialist
project to it, since it has no project phases; its `[C]` Clean mode edits the
files you scope. In PM mode (`modes/pm.md`) it can own a Python service or API
workstream (FastAPI, Pydantic contracts, service modules) as a workstream lead,
building through its own workers (`agents/backend-engineer/modes/build.md`).

**Note on the Front-end Engineer shard:**
The Front-end Engineer does not appear in the routing logic above. It is a
review-first shard for front-end code — TypeScript/JavaScript, React/Next,
Vue, Svelte, Angular, CSS/Tailwind, HTML and front-end build config — with an
eye for UX workflow, accessibility and design-system fit. The code review
protocol (`protocols/code_review.md`) sends it the front-end files when a
specialist runs the code pass, and Panel Review gives it the Front-end bucket.
Python dashboards (Streamlit, Dash) stay with the BI Engineer (a
TypeScript/JavaScript dashboard app stays with the Front-end Engineer, with the
BI Engineer as secondary for chart design) and `.py` files with the Backend
Engineer. If a user asks a direct front-end question ("Is
this component well-structured?", "Can this checkout flow be shorter?", "Are
these types doing anything?"), suggest they run `shards:frontend-engineer`
directly — do not route a single-specialist project to it, since it has no
project phases; its `[C]` Clean mode makes behaviour-preserving fixes and its
`[P]` Polish mode applies the UX and visual proposals the user approves, within
the existing design system. In PM mode (`modes/pm.md`) it can own a front-end
workstream (a TypeScript/JavaScript app, pages, components, an API client) as a
workstream lead, building through its own workers (`agents/frontend-engineer/modes/build.md`). When a
request needs a front end or a Python service alongside data or ML work,
suggest PM mode so that workstream gets its own lead.

**Note on the Gambini shard:**
Gambini does not appear in the routing logic above. It is the advisory critic:
every spec's plan gate (not update, iterate, Fixer, clean or polish plans), PM mode and Epic Planning consult it automatically at the end of
planning, before the user signs off (`protocols/critic_review.md`). On a spec it is
one of two required reviewers (`protocols/spec_review.md`). It returns no
verdict and its opinion never blocks. If a user wants a plan or decision argued with ("Is
this overbuilt?", "Argue me out of Kafka", "Why are we building this?"),
suggest `shards:gambini` directly — but do NOT route project work to it. It has
no phases and writes no files. Warn the user that it is sarcastic by design.

State your routing decision clearly and explain why. Get confirmation before proceeding.

---

# Project Initialization

Once routing is confirmed, create the project:

1. **Create the project directory** `shards/<project_name>/` (for MLOps: `shards/<project_name>/mlops/`). This holds Shards' bookkeeping only (specs, task manifest, reports, handoffs). Do not create deliverable folders (`queries/`, `notebooks/`, `src/`, `prompts/`, ...) here at triage; the specialist proposes deliverable locations in planning per {{protocol placement}} and creates them only after the user confirms.
   - Iteration on an existing codebase: still create `shards/<project_name>/`; record the existing code location in Phase 0 under **Existing code** so the specialist targets it.
   - Continuing a legacy Shards project (its `project-specs.md` is in `analysis/`, `studies/`, `models/`, `services/`, `data_models/`, `dashboards/`, `research/` or `projects/`): keep using that directory; do not move it.

2. **Create `project-specs.md`** in the project directory using the template from
   `templates/project-specs.md`. Fill in the placeholders:
   - `{{PROJECT_NAME}}`: the project name
   - `{{DATE}}`: today's date
   - `{{INITIATING_AGENT}}`: Syn
   - `{{SPECIALIST_AGENT}}`: the specialist shard being summoned
   - `{{TRACK}}`: Quick (data-analyst); Deep (data-scientist, ml-engineer, ai-engineer, mlops-engineer, applied-ml-scientist, deep-learning-engineer); Quick or Deep from the Track answer (data-engineer, data-modeller, analytics-engineer, bi-engineer; TBD by the specialist if the user had no preference); N/A (researcher)
   - `{{OUTCOME}}`: Spec or Build
   - `{{PROJECT_DIR}}`: the full directory path

3. **Write Phase 0 to project-specs.md:**

```markdown
---

## Phase 0: Triage (Syn)
- **Request:** <the user's request, refined>
- **Routing decision:** Data Analyst | Data Scientist | ML Engineer | AI Engineer | MLOps Engineer | Data Engineer | Data Modeller | Analytics Engineer | BI Engineer | Applied ML Scientist | Deep Learning Engineer | Researcher
- **Routing rationale:** <1-2 sentences explaining why this specialist>
- **Project directory:** <path>
- **Definition of done:** <what the user said "done" looks like>
- **Looking points:** <files, dirs, data sources, stakeholders identified>
- **Creativity preference:** Creative | Strict | N/A
- **Track:** Quick | Deep | N/A
- **Project track:** New | Iteration
- **Existing code:** <paths the work builds on or should land in, or "none (greenfield)">
```

{{gate kind=phase phase=0}}

When this gate is confirmed or recorded, read [delegation.md](delegation.md) and follow it.
