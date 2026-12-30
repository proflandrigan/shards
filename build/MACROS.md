# Shards template macros (spec v1)

Authoritative spec for the macros the compiler (`build/compile.js`, `shards build`) expands in every `.md` file under `core/`. Implemented in `build/macros.js` (parse), `build/resolve.js` (validate), `build/render.js` (per target).

## 1. Syntax

```
{{name arg arg key=value key="quoted value"}}
```

- `name` starts with a lowercase letter and may contain `a-z 0-9 _` and dots (`record.write`, `tasks.create`). The name must be followed by whitespace or `}}`.
- Arguments are whitespace separated. A positional argument is a bare token. A named argument is `key=value`; `value` is a bare token or a double-quoted string (`\"` escapes a quote). Duplicate keys, unterminated quotes and an empty key are errors (`malformed args`).
- A macro sits on one line. A `{{` with no `}}` on the same line is literal text.
- `{{UPPER_SNAKE}}` and anything not starting with a lowercase letter (`{{PROJECT_NAME}}`, `{{ spaced }}`) are template placeholders or foreign templating: passed through untouched, never validated.
- A lowercase word directly followed by a comma or hyphen (`{{specific, actionable}}`) is not a macro name (the name must be followed by whitespace or `}}`), so it passes through. Prose placeholders in `core/` use `{{UPPER_SNAKE}}` instead; non-ASCII text is no longer special-cased, so `{{path — note}}` is an `unknown macro 'path'` error.
- Any other lowercase-named candidate whose name is not in section 3 is an error: `unknown macro 'x'`.
- Escape: `\{{` renders a literal `{{` (the backslash is dropped, the rest of the text is not parsed as a macro).
- Macros are expanded everywhere in a file, including fenced code blocks. Use `\{{` to show one literally.
- Legacy text (`Task(subagent_type=...)`, `.claude/...`, `::GATE::` fences, `/compact`) passes through untouched outside `--strict`.

## 2. Errors and `--strict`

Every error is one line, all errors are collected and printed, exit code 1, nothing is emitted:

```
core/agents/ml-engineer/phases/phase-3.md:41: unknown agent 'ml-enginer' in {{consult ...}}
```

Format `<path>:<line>: <message>`; `<path>` is relative to the cwd (absolute if outside it); `line` is 1-based, for the line holding the `{{`. Errors with no line (agent.yaml, missing files) use line 1.

Always-on checks:

| Check | Error |
|---|---|
| agent.yaml fails `core/schema/agent.schema.json`, id mismatch, unknown reviewer | schema message |
| `consult_entries` file missing | `consult entry 'review' file 'modes/review.md' does not exist` (allowlist below) |
| unknown agent / entry / protocol / template / phase | `unknown <kind> '<x>'` plus what exists |
| unknown lowercase macro name, missing or unexpected argument, bad enum | `unknown macro` / `missing required argument` / `unknown argument` / `invalid value` |
| markdown link `[t](rel/path)` (not `http:`, `mailto:`, `#`, absolute, or containing `{{`) whose file does not exist relative to the source file; links in fenced code are ignored | `broken link 'rel/path'` |
| duplicate gate id within one file | `duplicate gate id` |

Allowlist (single, in `build/resolve.js`): `worker: modes/worker.md` may have no file in the agent directory. A `{{consult X entry=worker}}` is then accepted and renders normally.

Shared worker entry: when `core/modes/worker.md` exists, every agent with a `worker` consult entry gets that entry rendered from this one template, emitted at the usual `content/agents/<id>/modes/worker.md`. Before the macro pass the build fills `{{AGENT_ID}}` (the agent id), `{{AGENT_NAME}}` (`display_name`) and `{{WORKER_RULES}}` (one `- ` bullet per `worker_rules` item in `agent.yaml`); the result is then validated and rendered like any agent file. Errors: an agent that still has its own `modes/worker.md` (`has its own modes/worker.md`), a worker entry with no `worker_rules` (`needs a non-empty worker_rules list`), and `worker_rules` without a worker entry. Links from other agent files to `modes/worker.md` resolve to the generated entry.

Shared lead entry: when `core/modes/lead.md` exists, every agent with `lead_entry: modes/lead.md` gets that entry rendered from the template, emitted at `content/agents/<id>/modes/lead.md`. Before the macro pass the build fills `{{AGENT_ID}}`, `{{AGENT_NAME}}`, `{{WORKER_RULES}}` (the same bullets as the worker entry), `{{LEAD_BUILD_PHASE}}` (`lead_build_phase` as written) and `{{LEAD_BUILD_PHASE_LINK}}` (`../` plus that path, so the link resolves from `modes/`). Any other `lead_entry` (backend-engineer and frontend-engineer use `modes/build.md`) must be an existing agent file. Errors: an agent with its own `modes/lead.md` (`has its own modes/lead.md`), a missing or nonexistent `lead_build_phase`, an empty `worker_rules`, and `lead_build_phase` without `lead_entry: modes/lead.md`.

Shared review and advise entries: when `core/modes/review.md` and `core/modes/advise.md` exist, every specialist's `review` and `advise` entry is rendered from them, emitted at the usual `content/agents/<id>/modes/review.md` and `modes/advise.md`. The domain content lives in the agent root, next to `agent.yaml`: `review_checklist.md` and `advise_focus.md`. Each is a set of sections; a section that starts with a level-1 heading `# Slot Name` fills the template slot whose key is the heading uppercased, with each run of other characters turned to one `_` and leading or trailing `_` dropped (`# Review File Sections` gives `REVIEW_FILE_SECTIONS`). A `#` line inside a fenced code block (backticks or tildes, three or more, CommonMark rules) is content, not a slot heading. A present but empty optional slot replaces its default with nothing. A required slot is written `{{SLOT:KEY}}` in the template; an optional slot with a default is `{{#SLOT:KEY}}default{{/SLOT:KEY}}`. Before the macro pass the build fills the slots and `{{AGENT_ID}}` / `{{AGENT_NAME}}`, so domain text may itself contain macros; runs of blank lines are collapsed afterwards. An agent that keeps its own file sets `review_mode: custom` or `advise_mode: custom` in `agent.yaml` (backend-engineer and frontend-engineer for review, statistician for advise) and is not built from the templates. An entry that points elsewhere (for example gambini's `advise: modes/critique.md`) is untouched. Domain files are build inputs only and are not emitted. Errors: an agent with its own `modes/review.md` or `modes/advise.md` that is not marked custom (`has its own modes/review.md`); a missing domain file (`needs review_checklist.md`, `needs advise_focus.md`); a missing or empty required slot (`missing required slot`, `is empty`); an unclosed code fence; a domain file whose agent has no such entry or points it at another file (`so the file is unused`); an unknown slot (`unknown slot`); a duplicate slot; text before the first slot heading; a custom agent that still has a domain file (`is unused`).

Shared iterate mode: when `core/modes/iterate.md` exists, every agent with `iterate_entry: modes/iterate.md` in `agent.yaml` gets `content/agents/<id>/modes/iterate.md` rendered from it, the one experiment / autonomous-research loop (`[IT]`; `[EX]` attended, `[AR]` unattended). Its domain content is `iterate_focus.md` at the agent root, using the same slot syntax as the review and advise domain files (build input only, never emitted). Errors: an agent with its own `modes/iterate.md`; a missing `iterate_focus.md`; an `iterate_focus.md` without `iterate_entry`; `iterate_entry` with no shared template; the slot errors above. The retired per-agent `modes/experiment.md` and `modes/research.md` are always rejected (`has its own modes/research.md`).

`--strict` (later stages) additionally fails, per occurrence, on: `subagent_type`, `.claude/`, `/compact`, `::GATE::`, `::ENDGATE::`, `::AUTO-VERIFY::`, `::ENDAUTO::` anywhere in a source file, and on a `model:` line inside frontmatter of any AGENT.md or a `model` key in agent.yaml (D7). Without `--strict` none of these are checked.

## 3. Macros

Common rules. `<agent>` is a directory name under `core/agents/`. Tool names below are runtime tools; each target prefixes them (section 5). "Enclosing" means derived from the source file's path: `core/agents/<agent>/phases[_quick|_deep]/phase-<N>.md` gives agent, phase N and track; any other file under `core/agents/<agent>/` gives only the agent; protocols and templates give nothing.

### 3.1 `{{switch <agent>}}`

Example: `{{switch data-modeller}}`
Args: `agent` (positional, required). Validation: agent exists and `activation` contains `switch`.
Compiles to runtime `activate(agent, mode="switch")`. The agent takes over the main session as a new frame; leave with `return`.

### 3.2 `{{consult <agent> entry=<entry> [task="..."]}}`

Example: `{{consult statistician entry=service task="review the split strategy"}}`
Args: `agent` (positional, required), `entry` (required; one of `review|advise|service|final_review|design_review|arbiter|code_review|find|check|worker`), `task` (optional free text appended to the instruction).
Validation: agent exists; `activation` contains `consult` (or `fanout_worker` for `entry=worker`); `entry` is a key of the agent's `consult_entries`; the mapped file `core/agents/<agent>/<file>` exists (except the allowlisted `worker`). Resolution: entry key -> `consult_entries[entry]` -> content path `content/agents/<agent>/<file>`.
Rendered instruction (all targets): run `<agent>` as an isolated consultant in entry `<entry>`, give it only the task and the referenced record sections, tell it to follow the entry's instructions (claude and codex subagents carry the entry text and are told to follow it, with the file path given as a fallback; skills reads the entry file first) and answer with a verdict per the reviewer-verdict protocol (the evidence entries `find` and `check` return sources or a result per statement instead), then continue with the result. Consultants never hold gates and never consult further (D2). Per-target mechanics in section 5.

### 3.3 `{{fanout <agent> slices=<n|a,b,c> [entry=worker]}}`

Example: `{{fanout ml-engineer slices=model_a,model_b,model_c}}`
Args: `agent` (positional, required), `slices` (required; positive integer, or comma list of `[a-z0-9_-]+`), `entry` (optional, default `worker`; same enum as consult).
Validation: agent exists and `activation` contains `fanout_worker`. The entry file is checked like consult.
Compiles to runtime `fanout_start(agent, slices)` (E5.9; leases; `purpose` defaults to `fix`, the review form is verified review delegation, 3.17). The runtime takes `slices` as an array of `{id, paths[], acceptance}`; the rendered text tells the lead to build that array from the slice names (`id`), give each worker its card, and call `fanout_collect` afterwards. Precondition (ADR 0011): `fanout_start` is refused while a gate is pending or suspended; the rendered text says to confirm or close the open gate first and retry if refused. It returns one card per slice and opens a lease. Launch one parallel worker per card. Each worker calls `fanout_claim(lease_id, slice_id)` first, writes only inside its owned paths, and returns verdict JSON. The lead then calls `fanout_collect(lease_id, results)` with one result per slice; it merges worst-wins and closes the lease. Workers never hold gates, change the plan or delegate. See `docs/delegation.md` section 3.1.

### 3.4 `{{return [to=<agent>]}}`

Example: `{{return to=syn}}`
Args: `to` (optional; agent id, must exist). Compiles to runtime `return(to?)`: pops one frame, or pops to the frame of `to`. A pending gate in the frame being left must be resolved first.

### 3.5 `{{phase N [track=quick|deep] [agent=<agent>]}}`

Example: `{{phase 6-5}}` or `{{phase 2 track=deep}}`
Args: `N` (positional, required; `\d+(-\d+)*`), `track` (optional), `agent` (optional; default enclosing agent, else required).
Validation: file exists as `phases/phase-N.md`; for dual-track agents (`phases_quick/`+`phases_deep/`) the track is `track=` or the enclosing file's track and is required; `track=` on a single-track agent is an error.
Compiles to runtime `load_phase(agent, n, track?)`, which refuses until the previous gate is confirmed (D2). The rendered text instructs a `load_phase` tool call (per-target tool name) and does not name a phase file: phase content is served by the runtime tool for the host target, rendered by the same build modules.

### 3.6 `{{protocol <name>}}`

Example: `{{protocol validation}}`
Args: `name` (positional; file stem under `core/protocols/`). Validation: `core/protocols/<name>.md` exists.
Renders as an instruction to follow the protocol at `content/protocols/<name>.md`, reading it now unless its full text is already in the agent's context. A first use, a fresh subagent and a protocol lost in a compaction therefore still read the file; a repeated mention does not.

### 3.7 `{{template <name>}}`

Example: `{{template project-specs}}`
Args: `name` (positional; a file in `core/templates/` with or without extension; extensionless resolves to `.md`). Validation: file exists.
Renders as a reference to `content/templates/<file>` to copy and fill in. A `*.schema.json` file renders as a field reference to read instead.

### 3.8 `{{gate kind=<kind> [phase=N] [track=quick|deep] [validates=<agent>] [name=<s>] [agent=<agent>] [id=<id>] [requires_human=true]}}`

Example: `{{gate kind=phase validates=data-modeller}}` inside `phases_deep/phase-3.md` of `data-modeller`.
Args: `kind` required, enum `phase|final|execute|handoff|checkpoint|confirm`. `phase` and `track` default to the enclosing file's (required outside a phase file; mismatch with the file is an error). `agent` defaults to the enclosing agent. `validates=<agent>` must exist; not allowed on `checkpoint|confirm` (E11). `name` is required for `checkpoint|confirm` (they repeat within a phase), optional otherwise; `[a-z0-9-]+`. `id` overrides the derived id (rarely needed). `requires_human=true` (the only accepted value) passes `requires_human: true` to `gate_request`: the gate always needs a human confirmation, under every gate policy (`advisory`, `phase` and `plan` never turn it into a notice or auto-record it); the rendered text says so. Each agent's plan gate (the phase gate where the agent passes Placement `targets`) is rendered with `requires_human=true`, so plan approval is always human. The AR Phase 3 adoption gate is also `requires_human=true`.
Gate ids (explicit `id=` too) must match `<agent>[-<mode>]-phase-<N>[.<name>]` (enforced by the compiler); the default id is `<agent>-phase-<N>`, or `<agent>-<track>-phase-<N>` for dual-track agents, with `.<name>` appended when `name` is given (e.g. `ml-engineer-phase-3.after-features`). Advancing kinds: `phase final execute handoff`; non-advancing: `checkpoint confirm`.
Compiles to runtime `gate_request(id, kind, phase, summary, record_ref, validates?, requires_human?)`. It is NOT a text fence. Rendered text tells the agent to: write the decisions to the record first, call the tool with a short `summary` and `record_ref` (the section written), follow the result: notice, recorded evidence or `already confirmed` means continue with a one-line checkpoint note; pending means stop and wait; never approve or confirm its own gate; then follow the phase pointer returned. No `::GATE::` text is produced.

### 3.9 `{{auto_verify start tool_budget=<int> ttl=<seconds>}}` / `{{auto_verify end}}`

Example: `{{auto_verify start tool_budget=40 ttl=900}}`
Args: first positional `start|end`; `start` requires `tool_budget` (1-200) and `ttl` (seconds, 30-3600), the bounds of the runtime tool; `end` takes none.
Compiles to runtime `auto_verify_start(agent, phase, tool_budget, ttl_s)`: the macro's `ttl` is passed as the tool's `ttl_s` (agent and phase are the enclosing ones when known) and `auto_verify_end()`. Only read-only operations on the runtime allowlist are auto-approved. Gates always win.

### 3.10 `{{record.write section=<name> [file=<path>]}}`

Example: `{{record.write section="Phase 2 decisions"}}`
Args: `section` required; `file` optional (default `project-specs.md`). Binding job `record` from `shards.config.yaml` (default: a git file in the project output dir). Renders as "write the section to the project record through the record job, keep the reference as `record_ref`". No runtime tool; the agent uses the bound tool.

### 3.11 `{{tasks.create|update|list|get ...}}`

Example: `{{tasks.create title="Build staging models" owns="models/staging/" accept="dbt build passes"}}`
Args by verb: `create`: `title` required, `owns`, `accept` optional. `update`: `id` and `status` (`todo|doing|done|blocked`) required. `list`: `status` optional. `get`: `id` required. Any other verb is an error. Binding job `tasks`; renders as an instruction to use the task tracker bound in `shards.config.yaml`.

### 3.12 `{{knowledge.search query="..." [scope=<s>]}}`

Example: `{{knowledge.search query="grain of orders table"}}`
Args: `query` required; `scope` optional. Binding job `knowledge` (any bound MCP, never a Shards store). Renders as "search the knowledge source bound to the knowledge job; treat results as hints to verify".

### 3.13 `{{artifact.emit type=<type> path=<path> [meta="<k>=<v> ..."]}}`

Example: `{{artifact.emit type=report path=shards/churn/report.md}}`, `{{artifact.emit type=pr-review path=.shards/pr-review-<number>.json meta="title=PR #<number> pr=<number>"}}`
Args: `type` required (`[a-z][a-z0-9_-]*`), `path` required, `meta` optional: space-separated `key=value` pairs. An unquoted value runs up to the next ` key=`, so it may contain spaces; single-quote it (`note='a b=c'`) if it contains ` key=` text. When `core/schema/artifacts/<type>.schema.json` exists, `meta` is typed by it at build time: `integer`/`number`/`boolean` fields become JSON values (a `<placeholder>` renders unquoted for the agent to fill in), other values stay strings, and a missing `required` key or a non-numeric integer field is a build error.
Compiles to runtime `artifact_emit(type, path, meta)` with `meta` rendered as a JSON object (e.g. `meta={"title": "PR #<number>", "pr": <number>}`), which appends to `.shards/events.jsonl`.

### 3.14 `{{delegate [tasks=<path>] [max_parallel=<n>] [mode=parallel|sequential|inline]}}`

Example: `{{delegate tasks=shards/foo/tasks.yaml max_parallel=3}}`
Args: `tasks` (optional non-empty path hint, default `<output_dir>/tasks.yaml`), `max_parallel` (optional positive integer cap on concurrent workers), `mode` (optional `parallel|sequential|inline`; anything else is a validation error). No required args. Without `mode` the text follows the target's capability: claude and codex parallel (background subagents bounded by the host thread cap / Codex `max_threads`), skills sequential. `sequential` dispatches ONE ready task at a time; `inline` dispatches cards but does them in this session with no worker handoff. Every rendering carries the sequential and inline fallback sentences (see `docs/compat.md`, E12.8). A fallback is used ONLY when worker subagents genuinely cannot be spawned on the host: the agent names the reason in its report to its caller and adds a `Fallback: <sequential|inline> — <reason>` row to the `## Validation` Evidence table of project-specs.md; it never falls back silently, and cards, acceptance checks, `task_verify` calls and evidence rows stay identical. The text also says: if you are a workstream lead, pass the `scope` your lead contract gives you on every task tool call (see 3.15).
Validation: args only (the `protocols/plan_drift.md` path is referenced, not checked).
Compiles to the delegated build loop: `tasks_set` (rejects cycles, overlapping owned paths, missing acceptance checks), `task_dispatch` (ready tasks only, capped), hand each task card to a worker, `task_report` with each result, verify acceptance yourself and record it with `task_verify` (a task is done only through it; max 2 retries, then escalate), dispatch unblocked tasks. Workers hold no gates, never change the plan or delegate; deviations are logged and need no approval (decide, and change the plan if needed, as plan_drift says). The phase gate is raised only when all tasks are done.

### 3.15 `{{lead <agent> [task="..."]}}`

Example: `{{lead data-scientist task="Own the churn_model workstream"}}`
Args: `agent` required, `task` optional text. Used by Syn PM mode to start a workstream's specialist as a *lead*: an isolated subagent that runs its own delegated build loop and its own same-specialist workers (Syn -> lead at depth 1 -> workers at depth 2). Workers never delegate.
Validation: the agent exists; its `activation` includes `consult` and `fanout_worker`; it has a `consult_entries.worker` entry; it has a `lead_entry` in `agent.yaml`. Anything else is a build error. The `protocols/lead_contract.md` path is referenced, not checked.
Compiles to text only (no runtime tool of its own): launch the agent as an isolated subagent whose prompt starts "Entry lead: read <content path>/protocols/lead_contract.md first, then <content path>/agents/<agent>/<lead_entry> and follow it as the lead", plus the task and the brief. The lead holds no gates and does not talk to the user; it runs its build phases through the delegated build loop passing `scope=<workstream dir>` on every `task_*` call, dispatches `<agent>` workers (entry worker) itself and returns the structured report the brief asks for. Independent leads are launched in parallel, and a workstream starts as soon as what it depends on is approved. Syn checks each lead's report as it returns. Per target: claude runs subagent `<agent>` by name (single message for parallel leads); codex uses `spawn_agent` and states that this needs `agents.max_depth = 2`; skills uses an isolated skill invocation and states that, if the host cannot give the lead its own isolated workers, the lead uses the sequential/inline fallback and says so in its report and evidence table.

### 3.16 `{{review_lead <agent> [task="..."]}}`

Example: `{{review_lead data-scientist task="Review the churn notebook"}}`
Args: `agent` required, `task` optional text. Starts a specialist's reviewer as a *review lead* (verified review delegation): an isolated subagent at depth 1 that reviews the scope it is given and verifies its High findings through the shared `verify` subagent at depth 2. Verifiers never spawn.
Validation: the agent exists; its `activation` includes `consult`; it has a `consult_entries.review` or, failing that, `consult_entries.service` entry. Anything else is a build error. The entry file is `review` when present, else `service`; the `protocols/review_lead_contract.md` path is referenced, not checked.
Compiles to text only: launch the agent as a review lead whose prompt starts "Entry review_lead: read <content path>/protocols/review_lead_contract.md first, then <content path>/agents/<agent>/<entry file>", plus the task and the brief. The brief carries the review scope and the `**Code execution:**` line (`approved — allowed commands: ...` or `not approved`). The lead holds no gates, never fixes source files and does not talk to the user. Per target: claude runs subagent `<agent>` by name (single message for parallel leads); codex uses `spawn_agent` and needs `agents.max_depth = 2`; skills uses an isolated skill invocation and reviews inline, saying so in its report, if the host cannot isolate it.

### 3.17 `{{verify}}`

Takes no arguments. Used inside `protocols/review_lead_contract.md` only (a review lead's verify step; see 3.16). It tells the lead to:
1. honour the brief's code-execution line (`not approved`: no verifier runs code, every finding stays PLAUSIBLE);
2. verify every High finding, and Medium ones if budget allows;
3. call `fanout_start(agent=<its agent id>, purpose="review", run_id, slices=[{id, paths, acceptance}, ...])` with one slice per finding, `paths` = `.shards/review/<run_id>/<slice id>/`; at most 4 slices per call, 4 per lead in a run (across calls) and 16 per run;
4. launch one shared `verify` subagent per card (claude: one message; codex: `spawn_agent`, needs `agents.max_depth = 2`; skills: isolated invocation, or verify inline and say so), each starting "Entry verify: follow your built-in verify instructions (only if you have none, read ... and ...)" (skills: "Entry verify: read ... and ... first") plus its card;
5. call `fanout_collect(lease_id, results)`. The caller, not the lead, takes the source snapshot (`protocols/review_panel.md`).

Validation: none beyond the arguments (no positional or named argument). Nesting: `{{verify}}` and `{{review_lead}}` are nesting macros (`build/lint-nesting.js`): they are flagged in any content reachable from a consult or fanout entry, and no nesting macro may appear in `protocols/verifier_contract.md`. In `protocols/review_lead_contract.md` `{{verify}}` is legitimate, because that file is read only by review leads, never through a consult entry. Compiles to text only; the runtime tools are `fanout_start` (purpose `review`), `fanout_collect` and the shared `verify` subagent.

### 3.18 `{{jira_context}}`

Takes no arguments. Calls the target's `jira_context` tool for the Jira binding instructions, project settings and writeback flag used by issue intake and Syn's PM mode.

## 4. Runtime tools and bindings

Runtime tools referenced: `jira_context`, `activate`, `return`, `load_phase`, `gate_request`, `gate_advance`, `gate_confirm` (the last two are never emitted into agent text: the user side confirms), `auto_verify_start`, `auto_verify_end`, `artifact_emit`, `copy_report` (E6.8, used by bindings after an external write), `fanout_start` (E5.9), `tasks_set`, `task_dispatch`, `task_report`, `task_status`, `task_verify` (E12, via `delegate`), `fanout_claim` (every `<agent>-worker` and the shared `verify` subagent, claude), `review_snapshot` (review runs: `start`/`check` a content hash of the reviewed paths). Binding jobs (from `shards.config.yaml`): `record`, `tasks`, `knowledge`, `review`, `artifacts`, `presentation`; macros render the job name, not a concrete tool.

## 5. Rendering table

Tool-name prefix by target (`CLAUDE_TOOL_PREFIX` / `CODEX_TOOL_PREFIX` in `build/render.js`): **claude** `mcp__plugin_shards_shards__<tool>` (the real name inside a Claude Code plugin: `mcp__plugin_<plugin>_<server>__<tool>`); **codex** `mcp__shards__<tool>` (the name Codex 0.169 exposes for the `shards` MCP server's tools); **skills** bare `<tool>`.

| Macro | claude | codex | skills |
|---|---|---|---|
| switch | call `mcp__plugin_shards_shards__activate(agent="a", mode="switch")`, adopt the persona it returns | same with `shards.activate` | same with `activate` |
| consult | run subagent `a` (plugin agent `agents/a.md`, via the Agent tool, by name); the prompt starts with "Entry `e`: follow your built-in `e` instructions (only if you have none, read `${CLAUDE_PLUGIN_ROOT}/content/agents/a/<file>`)"; in a merged build the subagent is `a-consult` and the caller checks the reply's `Entry: e` line, re-running once on a mismatch | spawn the Codex agent `a` (`.codex/agents/a.toml`) with a spawn_agent-style call; the message starts with "Entry `e`: follow your built-in `e` instructions (only if you have none, read `content/agents/a/<file>`)" | invoke skill `a` in an isolated context if the host has one, else call `activate(agent="a", mode="consult")` and follow `content/agents/a/<file>`, then `return` |
| fanout | call `mcp__plugin_shards_shards__fanout_start`, then launch one subagent `a` per slice in a single message (`a-consult` in a merged build when the entry is not worker) | `shards.fanout_start`, then one `spawn_agent` per slice in parallel | `fanout_start`, then one isolated skill invocation per slice |
| delegate | `tasks_set`, `task_dispatch`, `task_report`, `task_status` with the claude prefix; workers are the specialist's own subagents by name, prompt starts "Entry worker: follow your built-in worker instructions (only if you have none, read ...)" | same with `shards.` prefix; workers via `spawn_agent` | bare tool names; workers via isolated skill invocation, else inline under the same owned-path rule |
| lead | run subagent `a` by name as the workstream lead; prompt starts "Entry lead: read `${CLAUDE_PLUGIN_ROOT}/content/protocols/lead_contract.md` first, ..."; leads launched in a single message; `scope=<workstream dir>` on every `task_*` call | `spawn_agent` the Codex agent `a`; needs `agents.max_depth = 2` | isolated skill invocation of `a`; lead falls back to sequential/inline workers if none can be isolated, and says so |
| review_lead | run subagent `a` by name as the review lead; prompt starts "Entry review_lead: read `${CLAUDE_PLUGIN_ROOT}/content/protocols/review_lead_contract.md` first, then ..."; leads launched in a single message | `spawn_agent` the Codex agent `a` as the review lead; needs `agents.max_depth = 2` | isolated skill invocation of `a`; the lead reviews and verifies inline, and says so, if it cannot be isolated |
| verify | `fanout_start(purpose="review", run_id, slices)`, `fanout_collect`; one shared `verify` subagent per card in a single message | `shards.` prefix; `spawn_agent` per card; needs `agents.max_depth = 2` | isolated skill invocation per card, else verify inline and say so |
| return | `mcp__plugin_shards_shards__return(to?)` | `shards.return(to?)` | `return(to?)` |
| phase | `mcp__plugin_shards_shards__load_phase(agent, n, track?)` + path | `shards.load_phase(...)` | `load_phase(...)` |
| protocol / template | protocol: follow `${CLAUDE_PLUGIN_ROOT}/content/protocols/<name>.md`, read unless already in context; template: copy and fill in `${CLAUDE_PLUGIN_ROOT}/content/templates/<name>.md` | same with `content/protocols/<name>.md` and `content/templates/<name>.md` | same as codex |
| gate | `mcp__plugin_shards_shards__gate_request(id, kind, phase, summary, record_ref, validates?, requires_human?)` | `shards.gate_request(...)` | `gate_request(...)` |
| auto_verify | `mcp__plugin_shards_shards__auto_verify_start/_end` | `shards.auto_verify_start/_end` | `auto_verify_start/_end` |
| artifact.emit | `mcp__plugin_shards_shards__artifact_emit(type, path, meta)` | `shards.artifact_emit(...)` | `artifact_emit(...)` |
| record / tasks / knowledge | binding job instruction (identical text on every target) | same | same |

Design choice, consult on Claude Code: a named subagent invocation ("run subagent `a`") is used rather than a skill invocation or a `Task(subagent_type=...)` literal. Subagents give an isolated context and cannot hold gates (D2), and no deprecated call syntax is baked into text. The instruction deliberately names the tool role, not the literal API, so it survives host renames.

## 6. Output layout (per target, deterministic, no timestamps)

```
<out>/content/agents/<id>/**   rendered AGENT.md, phases*, modes, other .md (agent.yaml not copied)
<out>/content/protocols/*.md   rendered (including review_lead_contract.md, verifier_contract.md, review_execution.md, review_panel.md)
<out>/content/templates/*      rendered (.md) or verbatim (.json)
<out>/size-report.json
claude : agents/<id>.md  skills/<id>/SKILL.md  skills/agents/SKILL.md
         (--dev: .shards-dev, .claude-plugin/plugin.json, .mcp.json, hooks/hooks.json)
codex  : .codex/agents/<id>.toml  .codex/shards-<id>.config.toml  .codex/config.toml  skills/<id>/SKILL.md  skills/agents/SKILL.md
         .codex-plugin/plugin.json  hooks/hooks.json  (--dev: .shards-dev; .codex/config.toml also gets the [mcp_servers.shards] block)
skills : skills/<id>/SKILL.md  skills/agents/SKILL.md
```

All content paths in rendered text are relative to the package root (`<out>`); claude prefixes `${CLAUDE_PLUGIN_ROOT}/`. No `model` key is ever emitted (D7). Agent frontmatter keeps `name`, `description` (from agent.yaml) and, for claude, `tools`, mapped by `build/host-tools.js` from the host-neutral `capabilities` list in agent.yaml (`read`, `write`, `edit`, `search`, `shell`, `notebook`, `delegate`, `web`, `skill`; absent means read-only), with `delegate` (Task) kept only for the general subagent of builders with their own workers (`fanout_worker`, workstream leads) and of reviewers with a `review` or `service` entry (review leads, depth 1) or a `find` or `check` entry (the Researcher's own helpers). Consult entries, workers and verifiers never get Task (consults cannot nest). Claude tool lists also carry the Shards MCP tools the subagent needs (a subagent with a `tools:` list gets no MCP tools otherwise): the general subagent that keeps Task gets (except the Researcher's, whose helpers need none of them) `fanout_start`, `fanout_collect`, `tasks_set`, `task_dispatch`, `task_report`, `task_status`, `task_verify`, `load_phase`, `ar_start`, `ar_iterate`, `ar_status`, `ar_defer`, `ar_end`; every `<id>-worker` and the shared `verify` get `fanout_claim`. One shared `verify` subagent is emitted when any consultable agent has a `review` or `service` entry; its prompt is a fixed verifier header plus `protocols/verifier_contract.md` and `protocols/review_execution.md` (no persona), and its tools are `Read, Write, Edit, Glob, Grep, Bash` plus `fanout_claim`. A subagent with no tools list keeps none. AGENT.md frontmatter must not carry a `tools:` line (`--strict` and `npm run validate:agents` reject it).

`skills/agents/SKILL.md` is a plain skill (`/shards:agents` on Claude, `$agents` on Codex) that calls the runtime `list_agents` tool and prints a table; emitted in every build, and `agents` is not a valid agent id. `--dev` writes absolute paths to this repo's `runtime/server.js` and `hooks/` (edits apply without a rebuild) and a `.shards-dev` marker that `shards uninstall-dev` requires before removing a directory.
