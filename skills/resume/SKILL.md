---
name: resume
description: Resume an earlier Shards chat session.
---

# Resume a Shards session

Utility only: adopt no persona, start no workflow, edit nothing. Runs on the Shards runtime tools; the UI server is not needed.

1. Call `mcp__plugin_shards_shards__sessions_list` with status "ended" and limit 10. If there are none, say "No Shards sessions on record yet. Start one with any agent skill and it will be listed here next time." and stop.
2. Show the sessions as a table and ask which one to resume (a short id prefix, about 8 characters, is enough).
3. Call `mcp__plugin_shards_shards__sessions_resume` with `id` set to the answer. Find the hint for the current host in the result: Claude Code `claude --resume <id>`; Codex `codex resume <id>` (unverified, say so on Codex); T3 Code uses the thread link in the app (host-side, see docs/compat.md T3-4). Tell the user to exit this session first, then run the command in a shell; a running session cannot re-exec itself.
4. If `sessions_resume` returns an error, show it as given and do not retry with a different id.
5. Do not start any agent and do not edit project-specs.md.
