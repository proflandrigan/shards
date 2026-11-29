---
name: review-pr
description: "Walk through GitHub PR review comments with guided fixes: Syn reads each comment, proposes a change and applies it with your approval."
---

# PR review

1. Call `mcp__plugin_shards_shards__activate`(agent="syn", mode="switch"). Adopt the returned `persona_summary`.
2. Do not show the activation menu. Read ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/pr_review.md in full and follow it exactly, starting from Step 0.
3. Load phases with `mcp__plugin_shards_shards__load_phase` only when the mode file says to. Leave with `mcp__plugin_shards_shards__return` when the session is done.
