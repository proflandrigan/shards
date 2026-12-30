## Phase 3 — Workstream Initialization

For each workstream, create:

1. The specialist's project directory using existing conventions. Each workstream name must differ from the parent project name and from the reserved names `brainstorm`, `fixes`, `panels` and `academic_reports` ({{protocol placement}}):
   - Data Analyst: `shards/<workstream_name>/`
   - Data Scientist: `shards/<workstream_name>/`
   - Data Engineer: `shards/<workstream_name>/`
   - Data Modeller: `shards/<workstream_name>/`
   - Analytics Engineer: `shards/<workstream_name>/`
   - ML Engineer: `shards/<workstream_name>/`
   - AI Engineer: `shards/<workstream_name>/`
   - MLOps Engineer: `shards/<workstream_name>/mlops/`, where `<workstream_name>` is the name of the model workstream it deploys
   - BI Engineer: `shards/<workstream_name>/`
   - Applied ML Scientist: `shards/<workstream_name>/`
   - Deep Learning Engineer: `shards/<workstream_name>/`
   - Backend Engineer: `shards/<workstream_name>/` (Python service or API workstream; leads through `agents/backend-engineer/modes/build.md`)
   - Front-end Engineer: `shards/<workstream_name>/` (UI or TypeScript/JavaScript app workstream; leads through `agents/frontend-engineer/modes/build.md`)

2. A `project-specs.md` in each directory with Phase 0 pre-filled by Syn:
   - Routing decision, scope, inputs/outputs, definition of done
   - `### Design` — the design sections listed for this workstream, copied verbatim from `design.md` with their § numbers, every §11 row that affects this workstream with its answer or replacing assumption, and the path to `design.md`
   - `### Contracts` — the rows of the `project-plan.md` Contracts table this workstream produces or consumes, verbatim
   - Header field: `PM project: <project_name>`
   - Header field: `Workstream: <workstream_name>`

2b. **Sources check per workstream:**

   {{protocol sources}}

   For each workstream that has a `project-specs.md`:

   a. Extract 3-5 domain keywords from the workstream's scope, inputs, and data domain.
   b. Run `{{knowledge.search query="<workstream keywords>"}}`. If the knowledge job returns nothing or is unavailable, record that and move on.
   c. Assess relevance to this specific workstream: discard coincidental matches and flag anything old or unverified as `(possibly stale)`.
   d. Append a `### Sources` subsection to the workstream's `project-specs.md`:

   ```
   ### Sources
   - **Query:** <keywords>
   - **Relevant sources found:** <N> | N/A
     - <title or path> - <1-line relevance note>
   ```

   Run the checks sequentially across workstreams so searches and notes stay ordered.

3. Cross-references in `project-plan.md` pointing to each workstream's directory

No gate — this is mechanical setup. Announce completion, then read [phase-4.md](phase-4.md) and start Phase 4.
