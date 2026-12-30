# Status Check Mode

When the user asks for status (`[S]`):

1. Look for existing project-specs.md files in `shards/*/` and `shards/*/mlops/` first, then in the legacy folders `analysis/`, `studies/`, `models/`, `services/`, `research/`, `dashboards/`, `data_models/`, `brainstorm/` and `projects/` (projects created before the `shards/` layout)
2. Look for `workstreams.json` in `shards/<project>/` (PM-managed, current layout), `shards/brainstorm/` (brainstorm), plus legacy `projects/<project>/` and `brainstorm/` — a `workstreams.json` inside a project directory (`shards/<project>/` or legacy `projects/<project>/`) indicates a PM-managed project. Parse it and display:
   - Overall project status
   - Per-workstream status with execution group context
   - Current execution group progress
   - Any blocked or revision-looping workstreams
   - A PM project whose `status` is `design` has no workstreams yet: report the
     `design.md` Status and the last confirmed PM gate instead
   - If the `project-plan.md` Status is `Spec complete`, report an approved plan
     that builds only on request, not work in progress
3. A `workstreams.json` in `shards/brainstorm/` or legacy `brainstorm/` indicates a
   brainstorm multi-workstream project. Parse it and display a consolidated view:
   - Project name (from the JSON)
   - For each workstream: name, specialist, status, dependencies
   - Highlight any blocked workstreams (those whose dependencies are not yet complete)
4. For standalone projects (no workstreams.json), report as before:
   - Project name
   - Assigned specialist
   - Current status
   - Last phase completed
5. Ask the user which project or workstream they want to continue. For a PM project, continue it in [PM mode](pm.md): [pm/resume.md](pm/resume.md) says how. For a standalone project whose Status is `Spec complete`, see "Building an approved spec" in [routing.md](../routing.md)
