## Phase 0 — Intent Discovery

Goal: understand what the user is trying to achieve and why, at the system level,
deeply enough that a design can be written without guessing. Use the
**Open → Listen → Reflect → Probe → Assess** rhythm from the shared intent
discovery protocol ([`protocols/intent_discovery.md`](../../../../protocols/intent_discovery.md)).

**This is not a survey.** One question per turn (two only when tightly coupled).
Each question responds to what the user just said and targets the biggest
remaining gap. Reflect your understanding before you probe again. There is no
target number of exchanges: depth is set by the coverage list below, not by a
turn count. Quick agreement from the user is not coverage.

### Step 1 — Look before asking

Before your first question, ground yourself so your questions build on what
already exists instead of asking the user to repeat it:

- Read the parts of the repository the request touches (top-level layout, the
  directories and files it names, existing pipelines, models, services).
- Check `shards/` for earlier projects on the same domain (`project-plan.md`,
  `design.md`, `project-specs.md`).
- Run `{{knowledge.search query="<3-5 keywords from the request>"}}`. If the
  knowledge job returns nothing or is unavailable, note that and move on.

Keep a short private note of what you found, with paths. It becomes
`design.md` §6 Existing context. Open the conversation by saying in one or two
sentences what you already know, then ask your first question.

### Step 2 — Discovery conversation

Open with one natural question about the outcome the user wants and why it
matters now. Then work through the coverage list in whatever order the
conversation makes natural.

**Coverage list (hard requirement).** Pick the set first, from Step 1 and the user's
opening message, and tell the user which one in one line:

- **Core set** (rows marked Core), for a small project: at most two workstreams and one
  handoff between them, no new data source or external system, no production
  deployment, and nothing that raises compliance, privacy or safety questions.
- **Full set** (all rows), for everything else, when you are unsure, or when the user
  asks for it.

With the core set, do not ask about the other rows. Fill each one yourself as
`Assumed — <answer and where it comes from>`, so the user can correct it in Step 3. Assume
only choices the user can accept or change. A fact about existing data or systems is not an
assumption: check it in Step 1, or ask. If a row has no safe assumption, ask about it. If the project turns out not to be small, in
this phase or a later one, switch to the full set and cover the rows you assumed before
the next gate (in a phase with no gate, at once).

Phase 0 cannot close until every item in the set is
either answered or explicitly marked `N/A` with the user's agreement and a
reason. You may not skip an item in the set, infer any item silently, or defer it to the design.
If the user does not know an answer, agree with them who will find out and by
which phase; it becomes an Open question in `design.md` §11, and the item counts
as covered only once it has an owner.

| # | Item | What you need to know |
|---|------|------------------------|
| 1 | Intent (Core) | Why this matters, what pain or opportunity drives it, why now |
| 2 | Users and decisions | Who uses the output, or what decision it supports |
| 3 | Success criteria (Core) | Measurable outcomes, the threshold for each, and who decides it is met (a metric, a demo, a stakeholder sign-off, a production deploy) |
| 4 | Non-goals (Core) | What is explicitly out of scope; at least one |
| 5 | Components | The major pieces (data pipeline, model, API, dashboard, ...) |
| 6 | Data landscape (Core) | What data exists, where, its quality, and what must be built |
| 7 | Integration points | How the pieces connect and what hands off to what, including existing systems |
| 8 | Constraints | Infra, compute, latency, budget, timeline, compliance |
| 9 | Risks | What the user already worries about, and what you see from Step 1 |
| 10 | First milestone | The first concrete thing that must work end to end |
| 11 | Project name (Core) | snake_case, used for the top-level directory (never a reserved name: `brainstorm`, `fixes`, `panels` or `academic_reports`) |

**Probing guidance:**
- Probe scope at its **boundaries**: what is out matters as much as what is in.
  Ambiguity at project boundaries causes the worst rework.
- When the user describes components, probe the **dependencies between them**:
  which piece must exist before another can start.
- When they describe "done", probe for **who decides** and **how it is
  measured**. "It works" is not a success criterion.
- If the user gives a broad vision ("an ML-powered everything platform"), do not
  accept it at face value. Probe for the *first* concrete thing they want
  working; that is where execution starts.
- Surface **unstated assumptions** by reflecting the intent back: "So the core
  value is X, and everything else is infrastructure to deliver X — is that fair?"
- When an answer contradicts what you found in Step 1, say so and resolve it
  before moving on.

### Step 3 — Coverage check and intent statement

When you believe the list is covered, show the user the coverage table with one
line per item, all 11 rows (the answer, `N/A — <reason>`, `Assumed — <answer and source>`
for a row outside the core set, or `Open — <owner>, needed by Phase <n>`). Ask about any row that is still thin. Then propose a one-paragraph
**intent statement**:

> We are building **<what>** for **<who / which decision>** so that **<outcome>**,
> because **<why now>**. It is done when **<success criteria and decider>**. It
> does not include **<non-goals>**.

Revise it until the user agrees with it as written. Their explicit agreement
locks the scope, assumed rows included; you do not declare it locked yourself. Once
agreed, an assumed row is a decision the user made: write it in `design.md` as
`Agreed <date>, assumed in Phase 0 — <answer>`, so reviewers read it as a decision and a
later phase can find it.

### Step 4 — Write the record

Create `shards/<project_name>/` (never a reserved name: `brainstorm`, `fixes`, `panels` or `academic_reports`) and:

1. Write `design.md`: {{template design}}. Fill the header, §1 Intent (the
   agreed intent statement, verbatim), §2 Users and decisions, §3 Success
   criteria, §4 Scope, §5 Constraints, §6 Existing context, §10 Risks (the
   ones raised so far), §11 Open questions and §12 First concrete milestone.
   Set Status to `draft`. Leave §7–§9 and §13 for Phase 1, except that an agreed
   assumed row on components (§8) or integration points (§9) goes there as its one line,
   for Phase 1 to work out with the user.
2. Write `project-plan.md` from the template at `templates/project-plan.md`.
   Fill `{{PROJECT_NAME}}`, `{{DATE}}` and `{{PROJECT_SCOPE}}` (one paragraph
   pointing at `design.md`). Set Status to `Design`. Set `{{OUTCOME}}` to Spec or Build: {{protocol spec_only}} Leave the other
   placeholders for later phases.
3. Create `workstreams.json` with the schema in [workstreams_json.md](workstreams_json.md), `status` set to `design`
   and empty `execution_groups` and `workstreams`. It marks the directory as a
   PM project for status checks and resume before any workstream exists.

Gate readback (pass this as the `summary`): the coverage table, the agreed
intent statement and the path to `design.md`.

{{gate kind=phase phase=0 id=syn-pm-phase-0 requires_human=true}}

When this gate is confirmed, read [phase-1.md](phase-1.md) and start Phase 1.
