# Swarm Protocol — Decompose Large Work into Parallel Slices

This protocol defines Syn's **default behavior for genuinely large tasks**:
decompose the work into bounded, independently verifiable slices and run them
as multiple same-type subagents in parallel, then merge the results. It applies
when Syn orchestrates in Free Form or general routing. In PM Mode it does not:
a large workstream scales inside its lead's own task list (more task cards,
a higher `max_parallel`; `modes/pm.md` 1b), and a workstream that is really two
deliverables is split into two workstreams in PM Phase 1. It is the default,
not an opt-in mode. Syn is never limited to one instance of an agent
per project.

## When to swarm

Swarm when the task is genuinely large:

- The task touches many files, modules, or independent components.
- It contains several clearly separable sub-problems that can be worked in
  parallel.
- One subagent would be carrying far more work than a single spawned task
  should.
- The natural seams (data partitions, file sets, sub-questions, end-to-end
  layers) allow slices to be worked independently.

Do NOT swarm when the task is small:

- A single SQL query, no matter how involved.
- A one-file change, small fix, or trivial update.
- Anything one agent completes cleanly in a single turn's work.
- Work whose only splits would force the slices to write to the same paths and
  collide.

When in doubt, do not swarm. A single agent is the default; a swarm is a
deliberate response to genuine scale.

## Slice heuristics

Each slice must be:

- **Bounded** — one clearly-scoped sub-task, expressible in a short brief.
- **Independently verifiable** — it has its own definition of done.
- **Collision-free** — it writes to its own output paths
  (`shards/<project>/slice-<n>/` or the user's confirmed targets), so parallel
  slices never overwrite each other.
- **Mergeable** — its outputs can be read from disk and integrated by Syn.

Slice names are short kebab-case slugs. If a slice is still too big after
slicing, slice it again rather than letting any subagent grind on an oversized
chunk.

## Spawn mechanics

Spawn all slices in a single parallel fan-out: one worker per slice, all in
the same message. The same agent repeats across the calls — that is
expected and correct; same-type instances simply get different slice briefs.

Fan out one worker per slice (shown for `ml-engineer`; use the specialist that owns the slices and name the slices accordingly):

Fan out to `ml-engineer` workers (slices: slice_a,slice_b). Precondition (ADR 0011): `mcp__plugin_shards_shards__fanout_start` is refused while a gate is pending or suspended, so confirm or close the open gate first; if it is refused, resolve that gate (confirm it, or `mcp__plugin_shards_shards__gate_force_close` / `mcp__plugin_shards_shards__gate_resume` as appropriate), then call it again. Call `mcp__plugin_shards_shards__fanout_start`(agent="ml-engineer", slices=[{id, paths, acceptance}, ...]) with one object per slice (slice_a,slice_b): `id` is the slice name, `paths` the non-overlapping paths that slice owns, `acceptance` its done check. It returns a lease and one contract card per slice. Then launch one `ml-engineer-worker` subagent per slice in a single message, giving each worker its own contract card. Each worker starts with "Entry worker: read ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/worker.md first" plus its card, calls `mcp__plugin_shards_shards__fanout_claim`(lease_id, slice_id) first, writes only inside its owned_paths and returns verdict JSON. Workers hold no gates, do not change the plan and do not delegate. When all workers return, call `mcp__plugin_shards_shards__fanout_collect`(lease_id, results) with one result per slice, then verify the merged result before continuing.

Per-slice task: Slice: <slice-slug>

Brief for each worker (fill the angle-bracket fields):

```
SWARM SLICE — You are one of N parallel same-type subagents executing a slice
of a larger task that Syn orchestrated.

**Slice:** <slice-slug>
**Slice directory:** <path>
**Scope:** <what this slice specifically builds or analyzes>
**Inputs:** <what upstream slices or existing systems provide>
**Outputs:** <what this slice must produce, and where on disk>
**Definition of done:** <one sentence>

Work autonomously. Do not wait for user gates. When a phase file would stop
and call `gate_request` waiting for user confirmation, do NOT stop and do
NOT call it — document your decision for the merge step and continue to
the next phase. Skip your activation menu and Phase 0 — Syn has already scoped
your work. Do not invoke Syn for review. Return only the verdict JSON from the fan-out
contract in `protocols/worker_contract.md` ("Fan-out workers"), with no other
text. Put artifacts produced, key decisions, issues and confidence in its
`summary` and `findings`; write anything longer to a file in your slice
directory and name that file in `findings`.
```

## Review and merge

- **Review each slice** as its worker returns, against the slice's definition of
  done: APPROVED / NEEDS REVISION / BLOCKED. Send a slice back for revision
  with specific feedback when needed: up to 3 revision rounds per slice,
  bringing the user in earlier when a round makes no progress or a slice is BLOCKED.
- **Merge** after (some or all) slices pass: read each slice's artifacts from
  disk, reconcile interfaces and outputs, write any glue, and produce the
  task's single coherent deliverable. Record the merge in the task's
  `project-specs.md` (or say where it landed, in Free Form).
- **Re-slice** if you find a slice was mis-sized: split it further and spawn
  again rather than letting one agent grind.

## Cross-cutting rules

- Announce swarming to the user: how many slices, which types, what paths.
- Prefer parallel spawns — do not await one slice before dispatching the next.
- Guard your own context: read slice outputs from disk, not from subagent output.
- Never degrade to a single massive task when the work is large —
  decompose is the default.
