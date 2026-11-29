---
name: notebook-walkthrough
description: Start an interactive cell-by-cell walkthrough of a Jupyter notebook with a Shards agent. Needs Shards Studio (the browser UI) running.
---

# Notebook walkthrough

Interactive only: no phases, no gates, no project-specs.md.

Before any other output, ask the user:

1. Which notebook? A path to a `.ipynb` file. If they name only a project or study, look for `.ipynb` files under shards/, studies/, models/, services/, analysis/, research/ and dashboards/ and offer the matches.
2. Which agent? `data-scientist` (analysis, methodology, anything under studies/ or analysis/, or a shards/ analysis project), `ml-engineer` (training, evaluation, anything under models/, services/ or research/, or a shards/ modelling project) or `syn` (neutral guide). Suggest one; the user picks.

Then call `mcp__plugin_shards_shards__activate`(agent=<choice>, mode="switch"), adopt the returned `persona_summary`, and read that agent's walkthrough mode in full and follow it:

- data-scientist: ${CLAUDE_PLUGIN_ROOT}/content/agents/data-scientist/modes/notebook_walkthrough.md
- ml-engineer: ${CLAUDE_PLUGIN_ROOT}/content/agents/ml-engineer/modes/notebook_walkthrough.md
- syn: ${CLAUDE_PLUGIN_ROOT}/content/agents/syn/modes/notebook_walkthrough.md

Shared protocol: ${CLAUDE_PLUGIN_ROOT}/content/protocols/notebook_walkthrough.md. Where it describes the kernel helper, use the notebook tools instead: `mcp__plugin_shards_shards__notebook_start` (once, with notebook and session), `mcp__plugin_shards_shards__notebook_exec` (one cell by session and cell), `mcp__plugin_shards_shards__notebook_run_all`, and `mcp__plugin_shards_shards__notebook_stop` at the end. Never run notebook code through ad-hoc Bash or direct Python. If `notebook_start` returns an install hint, the user needs `pip install jupyter_client ipykernel` in their Python environment.

Never change cells without explicit user confirmation. The walkthrough needs Shards Studio (the browser UI) for its panel. Before step 1, tell the user to run `npx @proflandrigan/shards-studio` in the project directory if it is not already open.
