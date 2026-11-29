---
name: agents
description: List the available Shards agents with role, modes, description, switch command and consult subagent names.
---

# Shards agents

Call `mcp__plugin_shards_shards__list_agents`() (no arguments). Print the result as a table with the columns id, role, modes, description, switch command, consult subagents (one row per agent; modes = the `modes` field joined with commas; switch command = `activate.claude.switch`, or - when null; consult subagents = `activate.claude.consult` joined with commas, or - when empty). If an entry has an `error` field, show its id with the error in the description column. Do not call any other tool and do not start an agent.
