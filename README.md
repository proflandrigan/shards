<p align="center">
  <img src="shards_icon.png" alt="Shards" width="250">
</p>

**Shards of Syn's brain** — a suite of data-focused agents for Claude Code, Codex and other Agent Skills hosts.

Each agent is a specialist shard (fragment) of Syn, carrying a piece of his expertise
into a focused domain: data analysis, data science, ML engineering, data engineering,
and data modelling. Syn himself serves as the orchestrator, triaging requests and
summoning the right shard for the job.

They're opinionated, they document everything, and they don't skip steps.

## Why

LLMs are great at asking questions but terrible at writing down the answers.
Shards forces every agent to document decisions at each phase using a
**gate pattern**: the agent writes decisions to a project specs file, reads them
back to you, and cannot advance until you confirm. The result is a complete
decision trail — not just code, but the reasoning behind it.

Agents also review each other's work. The Data Scientist asks the Data Modeller
to verify queries. The Analyst asks the Scientist to sanity-check the plan.
And Syn reviews every final plan before execution begins. You see all of this
happening — nothing is hidden.

## Status

Shards v2 is released on GitHub as [`v2.0.0`](https://github.com/proflandrigan/shards/releases/tag/v2.0.0):

- The Claude Code plugin installs from this repo's marketplace (`marketplace` branch, built by the release workflow).
- The CLI (`@proflandrigan/shards`) and the MCP server (`@proflandrigan/shards-mcp`) install from the release tarballs. They are **not on the npm registry yet**, so `npx @proflandrigan/shards ...` does not work; use the GitHub URLs below.
- The Codex path was checked live on Codex CLI 0.169.0 (macOS); the interactive TUI prompts and a live fan-out run are not. The T3 Code path is docs-only and unverified against a live host (see [`docs/compat.md`](docs/compat.md)).

## Prerequisites

- [Node.js](https://nodejs.org) 18 or newer
- git (git is the source of truth for everything Shards writes)
- Python 3 with `jupyter_client` and `ipykernel`, only if you use Notebook Walkthrough or the notebook tools
- One host: Claude Code, Codex, or an Agent Skills host such as T3 Code

## Install

Install from GitHub; nothing here needs the npm registry.

### Claude Code

In Claude Code:

```
/plugin marketplace add proflandrigan/shards
/plugin install shards@shards
```

Then run `/shards:syn` (or `/shards:agents` to list agents). The plugin bundles the MCP server, hooks and dependencies; nothing else to install.

### The `shards` CLI and MCP server

Install the CLI (for `doctor`, `sessions`, `migrate`, `install --project`, Codex setup and so on) from the release tarball:

```bash
npm install -g https://github.com/proflandrigan/shards/releases/download/v2.0.0/proflandrigan-shards-2.0.0.tgz
shards --help
```

To register the MCP server with a host other than the Claude Code plugin (the Claude Code example is shown; use your host's equivalent):

```bash
claude mcp add shards -- npx -y --package=https://github.com/proflandrigan/shards/releases/download/v2.0.0/proflandrigan-shards-mcp-2.0.0.tgz shards-mcp
```

Swap `v2.0.0` / `2.0.0` for a newer [release](https://github.com/proflandrigan/shards/releases) when one exists. The Codex, skills and plugin builds are attached to each release as archives too.

### Codex (checked on Codex CLI 0.169.0)

With the CLI installed as above:

```bash
shards build --target codex --marketplace --out ~/shards-codex
codex plugin marketplace add ~/shards-codex
codex plugin add shards@shards-local                    # skills + hooks
shards install --codex                                  # MCP entry + profiles in ~/.codex
shards install --agents-md --root /your/project         # optional
```

Trust the Shards hooks when Codex asks (it skips untrusted hooks silently). Rerun `shards install --codex` after a plugin upgrade. See [`docs/release.md`](docs/release.md).

### Agent Skills hosts such as T3 Code (unverified)

```bash
cd /your/project
shards install --project                                # skills into .claude/skills and .agents/skills
# register the MCP server with your host (see "The shards CLI and MCP server" above)
shards doctor
```

Skills discovery in T3 Code has not been verified (compat T3-3).

## Quick Start from source (development)

For working on Shards itself, or running unreleased changes. All three start from a clone of this repo (one time):

```bash
git clone https://github.com/proflandrigan/shards && cd shards && npm install
```

Replace `/abs/path/to/shards` and `/your/project` below with real absolute paths.

### Claude Code

```bash
node cli/shards.js build --target claude --dev          # from the shards clone
cd /your/project
claude --plugin-dir /abs/path/to/shards/adapters/claude-code
```

Then run `/shards:syn` (or `/shards:agents` to list agents). `--plugin-dir` is per launch; stop passing it to unload.

### Codex (checked on Codex CLI 0.169.0)

```bash
node cli/shards.js build --target codex --dev --marketplace     # from the shards clone -> adapters/codex-marketplace
codex plugin marketplace add "$PWD/adapters/codex-marketplace"
codex plugin add shards@shards-local                            # skills + hooks
node cli/shards.js install --codex --plugin-dir "$PWD/adapters/codex-marketplace/plugins/shards"   # MCP entry + profiles in ~/.codex
node cli/shards.js install --agents-md --root /your/project     # optional
```

Trust the Shards hooks when Codex asks (it skips untrusted hooks silently). See [`docs/dev-install.md`](docs/dev-install.md) section 4 and [`docs/release.md`](docs/release.md).

### T3 Code and other Agent Skills hosts (unverified)

```bash
node cli/shards.js install --project --root /your/project     # skills into .claude/skills and .agents/skills
claude mcp add shards -- node /abs/path/to/shards/runtime/server.js   # register the MCP server (use your host's equivalent)
node cli/shards.js doctor --root /your/project
```

`shards build --target skills` produces the same content as a standalone package.

## What Shards is

Each agent is a specialist shard of Syn: a persona, a phased workflow and a documentation habit. Syn triages requests, summons the right shard, and reviews final plans. Agents document decisions at **gates**: at the end of a phase the agent writes the decisions to the project record, calls the `gate_request` tool, and cannot advance until you confirm. The runtime (`shards-mcp`) enforces this; it is not a text convention.

Agents also review each other. The Data Scientist asks the Data Modeller to verify queries, the Analyst asks the Scientist to sanity-check the plan, and Syn reviews every final plan before execution.

### How it fits together

- **`core/`** is the single source: agents (`core/agents/<id>/AGENT.md` + `agent.yaml`), shared protocols, templates, schemas.
- **`shards build`** compiles `core/` into generated packages: a Claude Code plugin, a Codex package and a generic Agent Skills package. Generated output is never hand-edited.
- **`shards-mcp`** is the runtime: an MCP server exposing `activate`, `gate_request`, `sessions_*`, task and fan-out tools, and keeping state under `.shards/state/`.
- **Jobs and bindings** (`shards.config.yaml`, `bindings/`) route record, tasks, knowledge, review, artifacts and presentation output. Git is the default for all six jobs. The Jira tasks binding lets Syn captain an existing epic or route one issue to a specialist. You can also give a Jira task directly to a shard. [Working from Jira](src/docs/08-bindings/integrations-status.md)
- **Studio** (`packages/studio`) is an optional browser view of what the runtime writes.

## The Shards

| Shard | Role | Personality | Speciality |
|-------|------|-------------|------------|
| **Syn** | Orchestrator | Friendly, structured | Triage, delegation, PM, panel review, brainstorm, final review |
| **Data Analyst** | Specialist | Helpful | Adhoc queries, quick analyses |
| **Data Scientist** | Specialist | Condescending | EDA, feature engineering, modeling |
| **ML Engineer** | Specialist | Intense | Recommenders, ranking, production ML systems |
| **AI Engineer** | Specialist | Existentially anxious | LLM workflows, RAG, prompt engineering, AI safety |
| **Applied ML Scientist** | Specialist | Technically obsessed | Novel ML framework design, research-oriented ML |
| **Deep Learning Engineer** | Specialist | Robot-precise | Neural architectures, training protocols |
| **MLOps Engineer** | Specialist | Perpetually stressed | Serving, training pipelines, drift monitoring |
| **Analytics Engineer** | Specialist | Bored | Intermediate and consumer marts, SQL, metrics |
| **BI Engineer** | Specialist | Bored and exhausted | Dashboards, Streamlit, Plotly, Altair |
| **Data Engineer** | Specialist | Grumpy | Sources, staging, pipeline infrastructure |
| **Data Modeller** | Specialist | Sarcastic | Entities, grain, the core entity model (dims, facts) |
| **Backend Engineer** | Reviewer | Methodical, precise | Python code review, FastAPI |
| **Front-end Engineer** | Reviewer | Pleasant, playful, design-driven | Front-end review and polish: TypeScript, components, UX workflow |
| **Researcher** | Reviewer | Nerdy | Statistical review, methodology validation |
| **Statistician** | Reviewer | Nit-picky and insufferable | Claim review, Bayesian and frequentist inference, advanced modelling |
| **Academic** | Reviewer | Cool professor | Safety, ethics, cognitive science |
| **Gambini** | Reviewer (advisory) | Moody, argumentative | Plan critique before sign-off: gaps, risks, simpler options |

Utility skills: `agents` (list agents), `brainstorm`, `review-pr`, `notebook-walkthrough`, `resume`, `end`, plus `shards-conventions` in the Claude Code plugin. In the Claude Code plugin they are namespaced, for example `/shards:syn`, `/shards:data-analyst`.

## Common commands

```bash
node cli/shards.js doctor                 # check prerequisites, config, MCP, hooks, git state, gate permissions
node cli/shards.js sessions list          # list / show / resume / end sessions
node cli/shards.js gates status           # gate state (interim operator confirm)
node cli/shards.js migrate --dry-run      # migrate a v1 install (see below)
node cli/shards.js install --permissions  # opt-in permission preset
node cli/shards.js install --claude-md    # opt-in CLAUDE.md conventions block (--agents-md for Codex)
```

Each `install` option has `--remove` (uninstall only what it added) and `--dry-run`.

## Coming from v1

v1 installed files with `npx github:proflandrigan/shards install`, used `::GATE::` fences and a web UI. v2 replaces all of that. Run `shards migrate` in the old project: it exports the old Knowledge Ledger, imports gate history and removes v1 files using the install manifest. See [`src/docs/05-commands/migrate.md`](src/docs/05-commands/migrate.md).

## Documentation

- **Developer Guide:** [`src/docs/README.md`](src/docs/README.md) (agents, protocols, Studio, commands, outputs, workflows, bindings).
- **Runtime and design docs:** [`docs/`](docs/) - `runtime.md`, `gates.md`, `activation.md`, `delegation.md`, `sessions.md`, `config.md`, `release.md`, `compat.md`, and ADRs in `docs/adr/`.
- **Developing Shards itself:** [`CLAUDE.md`](CLAUDE.md).

## License

MIT
