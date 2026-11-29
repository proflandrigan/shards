---
name: end
description: End the current Shards chat cleanly so it can be resumed later.
---

# End the Shards session

Utility only: adopt no persona, advance no phase, and write nothing to project-specs.md beyond the resume hint below.

1. If a specialist is active and a `project-specs.md` exists for it, append a terse resume hint:

```markdown
## Resume hint - <ISO date>

- Left off at: <last phase heading or short description>
- Pending: <the user's most recent open question or request, one sentence>
```

2. If there is no `project-specs.md` in scope, skip step 1.
3. Call `mcp__plugin_shards_shards__sessions_end` (no `id` ends the current session; it replays pending gate git commits first).
   - On success, say the session is closed and can be resumed with the resume skill, or from a shell with `shards sessions list` and `shards sessions resume <prefix>`.
   - If it refuses, the session still has suspended or pending gates. Show the list it returns, then say: "This chat cannot close while these gates are open. Resolve them first: confirm or revise each gate with the operator. If a gate is stuck and must be closed without resolution, the operator runs `shards gates force-close` in a shell. I cannot run that for you." Stop; do not retry `sessions_end` in a loop.
4. NEVER call `mcp__plugin_shards_shards__gate_force_close` or `mcp__plugin_shards_shards__gate_advance` (or any tool that closes or advances a gate) from this skill.
5. Do not exit for the user; let them close the chat after reading the hint.
