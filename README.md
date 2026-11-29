# Shards

Shards of Syn's brain — a data-focused agent suite for Claude Code.

A suite of data-focused agents (Syn the orchestrator plus data analyst, data scientist, ML engineer, AI engineer, data engineer, data modeller, analytics engineer and more) delivered as a Claude Code plugin. Skills (`/shards:syn`, `/shards:agents`, ...) switch the session to an agent, consult subagents give reviews, and a bundled MCP server (`shards`) provides gates, sessions and phase loading. Hooks record gate state under `.shards/state/` in your project.

Setup: requires Node.js 18 or newer on PATH. The plugin is self-contained (the runtime and its dependencies are bundled), so no install step is needed. Source and docs: https://github.com/proflandrigan/shards

Install: `/plugin marketplace add proflandrigan/shards` then `/plugin install shards@shards`.
