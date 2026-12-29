# Shards hook shims (E11.0)

Node, CommonJS, no dependencies beyond `runtime/state/store.js`. Shims never block the host on unrelated internal errors, which are appended to `.shards/state/hook-errors.log` and the process exits 0. The one exception is `pre-tool-use.js`: a write or exec call is denied with a message when the session's `gates.json` exists but cannot be read, parsed or understood, because a pending gate cannot be ruled out, and when any other internal error (such as a corrupt `leases.json` or a lock timeout) stops the check while a gate is pending. A missing or corrupt `frames.json` does not lift a pending gate either. Reads are never blocked. `SHARDS_GATE_ENFORCE=0` bypasses this. No shim opens the host's
session-log file (enforced by `test/hooks-no-transcript.test.js`).

| Shim | Event | Writes |
|---|---|---|
| `user-prompt-submit.js` | UserPromptSubmit | `.shards/state/sessions/<key>/prompts.jsonl`, `hooks.json` (`promptSeq`) |
| `pre-tool-use.js` | PreToolUse (all tools; gate tools recorded, others only auto-verify) | `.shards/state/sessions/<key>/hooks.json` (`gateCalls`, `lastGateCall`), `.shards/consult-log.jsonl` (spawn lines for `shards:*-consult`) |
| `subagent-stop.js` | SubagentStop | `.shards/state/sessions/<key>/leases.json` (releases the exiting worker's lease binding; no output), `.shards/consult-log.jsonl` (stop lines for consult and verify subagents; Claude Code only) |
| `session-start.js` | SessionStart `startup\|resume\|compact\|clear` | `.shards/state/handshake/<pid>.json`; stdout re-ground on `compact`/`resume` |

`lib/host.js` normalises Claude Code vs Codex payloads (`docs/compat.md`); `lib/common.js` has stdin, error log, ppid chain.

## State root and session key
Root: `SHARDS_PROJECT_ROOT`, else `CLAUDE_PROJECT_DIR`, else payload `cwd`, else `process.cwd()`.
Session key = `toSessionKey(session_id)` from `lib/host.js` (invalid chars become `_`; UUIDs unchanged).

## Gate-tool match (PreToolUse)
Regex `/^mcp__.*shards.*__gate_(advance|force_close|confirm)$/i`. The hook matcher is now `.*` (all tools) because
auto-verify (E11.12) needs every tool call; the gate-tool-only fast exit stays in code.

- E11.4: `decide()` returns `permissionDecision: "ask"` for `gate_advance` / `gate_force_close` on Claude Code and the
  gateCalls record carries `decision: 'ask'`. On Codex `ask` is unsupported (CX-6): returns '' and records `decision: ''`
  (tier 2 is off on Codex). `gate_confirm` is recorded only.
- E11.12: for non-gate tools, `runtime/auto-verify` `isActive(session)` is checked first (cheap, lock-free, no writes);
  only when a block is active does the shim `await check(...)` and print `permissionDecision: "allow"`. Both hosts. Gate tools are never auto-approved. What it approves is `runtime/lib/auto-allowlist.js`: the read-only tools (`Read`, `Glob`, `Grep`, `WebSearch`), single (non-compound) Bash commands from a hardcoded read-only list, and SELECT-only warehouse CLI calls. Arguments are checked per command: `git branch`/`tag`/`remote` only in listing forms, `file` without `-C`/`-m`, and only `dbt show`/`dbt debug` (other dbt subcommands install packages or write `target/`).
- E11.6 enforcement (`hooks/lib/enforce.js`, runtime state only): for write/exec tools, `deny` while the active frame or any frame below it has a pending gate (unless the caller's `agent_id` is bound to a fan-out, task or review lease slice), deny writes outside a bound worker's slice (exec calls from bound callers are not checked against the slice), deny lead writes inside a fan-out slice (review slices do not count); `fanout_claim` calls bind agent_id to a fan-out, task or review slice. `SHARDS_GATE_ENFORCE=0` disables the deny paths.
- Subagent guard (`subagentGuard` in `hooks/lib/enforce.js`, run first in `pre-tool-use.js`): calls with `agent_id` set are denied for gate tools (`gate_request`, `gate_advance`, `gate_confirm`, `gate_force_close`, `gate_suspend`, `gate_resume`, `return`), `activate` with mode other than `consult`, and `AskUserQuestion`. Subagent `ask` outcomes become deny. Rule 6 auto-allow applies only to a bound worker (fan-out, task or review lease). It returns `allow` with no host prompt for in-slice `Write`, `Edit`, `MultiEdit`, `NotebookEdit` and `apply_patch`; for Bash that is exactly the slice's acceptance command, that only writes inside the slice using plain file commands named bare (`mkdir`, `touch`, `cp`, `mv`, `rm`, `echo`, `printf`, `cat`, `tee`, `ls`, `pwd`; no `sed`, `perl`, `curl`, `ln`, `cp`/`mv` link flags, or shell expansion: `$`, command substitution, braces, globs, `~`; heredoc bodies the shell will not expand are ignored), or that is a read-only allowlisted command. Rule 7 decides the rest. Denies still win. Codex also returns `allow` (CX-6 in `docs/compat.md`). `SHARDS_GATE_ENFORCE=0` disables it.
- Rule 7 (`subagent-policy.js`, after the rules in `enforce.js`): a Shards subagent (a bound worker, or Claude `agent_type` `shards:*`) gets `allow` or `deny` for every call it can classify, never the host prompt. Allow: Shards MCP tools, read-only tools, read-only Bash pipelines, tests and scripts, literal writes inside its own paths (a bound worker's slice; a consultant's `.shards/review|branches|worktrees/` scratch; a lead's project files outside `.shards/` internals). Deny: `git push`, package installs and publishes, `prod` targets, network and remote tools, links, shell-expanded or unknown write targets, writes outside its paths, and any other Bash. A Researcher subagent may start only its own `find`/`check` helpers; every other spawn by it is denied. Other tools keep the host settings. Table in `docs/gates.md` section 8b.
- Nothing emitted adds an allow rule for gate tools.

## Codex (live-checked on Codex 0.169.0, compat CX-6 / CX-7)
Codex ignores `ask` on PreToolUse (tier 2 is off there); the gate tools prompt through `approval_mode = "prompt"` in the
`[mcp_servers.shards]` block that `shards install --codex` writes. `agent_id`/`agent_type` are present on PreToolUse inside
subagents, so fan-out binding works (unit-tested, not live). `apply_patch` arrives as `{command: "<patch>"}`.
Host detection (`lib/host.js`): the `--host codex` argv flag on every emitted Codex hook command wins; then `SHARDS_HOST`, then
`turn_id` in the payload, then `PLUGIN_ROOT` without `CLAUDE_PROJECT_DIR`. Env alone is not enough: Codex sets `CLAUDE_PLUGIN_ROOT`
for plugin hooks, and a Codex launched from Claude Code inherits `CLAUDECODE`.

## Config templates
- `claude-code.hooks.json`: plugin `hooks/hooks.json` format, uses `${CLAUDE_PLUGIN_ROOT}`.
- `codex.hooks.json`: `{{SHARDS_HOOKS_DIR}}` placeholder is substituted by the build (`${PLUGIN_ROOT}/hooks` in the release plugin, which Codex expands; the repo `hooks/` dir in dev) and emitted as the plugin's `hooks/hooks.json`, where Codex 0.169 discovers it. Every command ends in `--host codex`. SessionStart, UserPromptSubmit, PreToolUse and SubagentStop are used. Codex skips the hooks until they are trusted (docs/release.md).

## Platform notes
ppid chain: Linux `/proc/<pid>/stat`; macOS `ps -o ppid= -p`; Windows best-effort `[process.ppid]` only. Needs `node` on PATH (compat WIN-3).
Handshake files older than 24h are pruned on each SessionStart.

## Status
Claude Code: live-checked headless (see test notes in the commit). Codex: live-checked on Codex 0.169.0 (2026-11-19): payload fields, plugin hook discovery, a pending gate denying `apply_patch`. Fixtures: `test/fixtures/codex/`.
