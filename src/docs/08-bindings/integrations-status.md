# Integrations status

## Working from Jira

Authenticate the host’s Atlassian connection with access to the target site and project. Run `shards connect --only atlassian` to inspect the host configuration. Use a browse URL when multiple sites have the same project key.

Studio runs Claude headlessly. Its built-in permissions cover the Shards runtime's `jira_context` tool. For Jira reads in Studio, allow the connected server's exact tool names for accessible sites, issue lookup and JQL search in the project's Claude Code `permissions.allow` settings. For example, a server registered as `atlassian` exposes names such as `mcp__atlassian__getJiraIssue`. For authorized writeback, also allow the comment reader and the specific comment writer used by the binding. To publish an epic, also allow the issue and link creators. Interactive Claude Code can prompt for these host permissions.

| Request | What happens |
| --- | --- |
| “Syn, https://example.atlassian.net/browse/ML-100” (an epic) | Syn enters PM mode, reads the epic and its children, plans the workstreams, and runs the ready ones once you approve the plan. |
| “Syn, take ML-104” | Syn enters PM mode for that one issue: one plan to approve, then it assigns the specialist's workers and finishes the work. |
| “Syn, have the Data Engineer take ML-104” | Syn hands the issue to the Data Engineer instead of running it in PM mode. |
| “Data Engineer, implement ML-104” | The Data Engineer uses the issue’s acceptance criteria in its usual planning and verification workflow. |

Issues with a clear outcome, checkable acceptance criteria and no open design choice take a short path with a single approval. Others go through the full PM discovery and design phases. A planning-only request ends with the plan. See [Spec, Then Build](../07-workflows/spec-then-build.md). During execution, Shards keeps local evidence for the work. Configure `jobs.tasks: jira` to use the Jira tasks binding for external updates. The host account determines which issues the agent can see and which writes it can perform.

## From a spec to an epic

Epic Planning takes a spec to a set of tasks that PM mode can run. The spec can be one Syn wrote in the stakeholder report style or any other document.

1. **You:** "Syn, turn `shards/practice_texts/stakeholder-spec.md` into an epic."
2. **Syn reads and drafts.** The staged plan becomes stages, the proposed tasks keep their IDs, and open decisions become callouts. For example, a spec row `S2 | Score each text | ... | Depends on S1 | Data Scientist | 90% agreement with teachers` becomes task S2 with that check as its "Done when". Syn writes `shards/practice_texts/epic.md`.
3. **The shards check it.** Here the Data Scientist checks S2 and asks how many texts the 90% is measured on. The spec does not say, so Syn adds question Q1 against S2.
4. **Gambini critiques it.** Syn answers each point: it changes the epic, explains why not, or records the point as a risk.
5. **You review.** Syn shows the epic, what is not covered, the callouts and Gambini's biggest worry. You ask to split a task and see the revised version.
6. **You choose how it ends:**
   - **Plan only:** "Stop there." `epic.md` stays and nothing is written to Jira.
   - **Without Jira:** "Run it." PM mode works from `epic.md`.
   - **With Jira:** you approve one gate that names the project and the number of tickets and links. Syn creates the epic, its tasks and the Blocks links, and reports the keys. Say "run ML-120" to start PM mode.

To give one task to a specialist instead, activate it and say "take S2 from `shards/practice_texts/epic.md`". It runs its usual phases and gates with the task's "Done when", dependencies and callouts as the brief, and keeps its records in its own project directory.

A spec from elsewhere works the same way. If a requirements document says "exports finish within 5 minutes" and lists no tasks, Syn drafts task T1 with that limit as its "Done when". If it says "support SSO" and names no provider, the coverage table points that requirement at an open question instead of a guess.

Publishing needs `jobs.tasks: jira` in `shards.config.yaml` and an Atlassian connection that can create issues and links. If a write fails partway, ask Syn to continue: it finds what already exists and creates only what is missing.

## What exists

- The Jira tasks binding (`bindings/jira.md`).
- The git binding (`bindings/git.md`), for all six jobs.
- The binding format and loader: frontmatter schema, verb sections, `loadBinding` / `listBindings`. See [Writing a binding](writing-a-binding.md).
- `shards.config.yaml` validation, which accepts any well-formed binding name.

## What does not exist yet

The following are planned in Stage 6 of the suite plan and are **not built**:

- Confluence bindings for records and published knowledge.
- Google Drive and Google Slides bindings.
- GitHub and Bitbucket review bindings.
- The `/shards:sync` skill that replays queued external copies through MCP. (The runtime half exists: `copy_report` records outcomes and queues failures, and `shards sync --status` lists the queue.)
- Utility skills `connect`, `sync`, `doctor` and `publish-knowledge`. The build deliberately skips them (they are marked deferred in `build/skills.js`). Use the `shards doctor` CLI command instead of a doctor skill.
- Backfill during onboarding. (`shards connect` itself exists: it checks which MCP servers are registered and prints the `mcp add` commands for missing ones.)

The external-write guardrails are enforced for integration writes: the PreToolUse hook (`hooks/lib/enforce.js`) and `runtime/guardrails/` require a `[shards-gate:<id>]` marker for a confirmed gate on external writes and refuse raw data. The rules are in `core/protocols/external_writes.md` and [Writing a binding](writing-a-binding.md).

## What to use meanwhile

Git alone is complete: records, tasks, knowledge, review, artifacts and presentations all work as local files committed at confirmed gates. Present them elsewhere manually, or write your own binding following the format spec.

## See also

- [Jobs and bindings](overview.md)
- [Configuration](config.md)
- [CLI reference](../05-commands/cli.md)
