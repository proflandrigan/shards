# `shards doctor`

Checks that a project can run Shards: prerequisites, config, MCP registration, hooks, git state and gate permissions. It reads files and runs `node --check`, `python3 --version` and `git`; it never runs `claude` or `codex`.

```
shards doctor [--root dir] [--json] [--fix]
```

| Option | Effect |
|---|---|
| `--root dir` | Project root. Default: `SHARDS_PROJECT_ROOT`, else the current directory. |
| `--json` | Machine-readable output. |
| `--fix` | Runs the two fixes below, then the checks. |
| `--help`, `-h` | Prints usage. |

## Status and exit codes

| Status | Meaning |
|---|---|
| `PASS` | Requirement met, or an optional thing is absent. |
| `WARN` | Degraded or unset; nothing is broken but something will not work (for example gate commits are skipped). |
| `FAIL` | Blocking, or a safety rule is violated. |

Exit `0` when there is no `FAIL`, `1` when there is at least one, `2` on a usage error. Human output is one line per check (`STATUS  id  message`), a `fix:` line under non-PASS checks that have one, and a final `N pass, N warn, N fail`.

### The gate-tool permission rule

Agents must never be able to confirm their own gates. An allow rule that covers a gate tool, a "don't ask again" choice, or an allow for the whole `shards` MCP server would let an agent approve silently, so doctor reports it as FAIL. `gate_request` is fine; it opens gates and confirms nothing. Doctor reads `permissions.allow` in project and user Claude settings and shards sections of Codex config. It checks static config only; see [the gate pattern](../03-protocols/gate-pattern.md) for how confirmation works.

## `--fix`

Does exactly two things: it appends `.shards/` to `.gitignore` when the project is a git repo and the entry is missing, and it replays pending gate commit records that are `stuck`. It does not touch config, MCP registration, hooks, permissions or other pending records; use the `fix:` lines for those.

Every check id, the `--json` format and planned work are in [docs/doctor.md](https://github.com/proflandrigan/shards/blob/main/docs/doctor.md).
