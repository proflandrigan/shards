# Studio

**Frozen.** Studio is no longer developed and is not updated when agents are added or changed. Shards does not depend on it.

Studio is the optional browser UI for Shards. It is a local web page that shows the artifacts agents produce, lets you browse and edit project files, and has an embedded chat that runs Claude Code. The runtime, the agents and the gates work the same with or without it.

Studio replaces the v1 web UI. It does not need the v1 hook setup, and the runtime does not depend on it.

## Launch

Package: `@proflandrigan/shards-studio`, bin `shards-studio`, Node 18 or newer. The package is not published yet, so today you run it from a source checkout, for example `node packages/studio/bin/shards-studio.js`. Run it from the project root:

```bash
shards-studio [start] [--project <dir>] [--port <n>] [--no-open]
```

It serves a page on localhost and opens the browser. There is no desktop build in v2.0; Studio is browser-only. For the other commands, ports and state files, see [How to run](https://github.com/proflandrigan/shards/blob/main/docs/studio.md#how-to-run).

## Where its data comes from

Studio reads files; it does not run agents or gates itself. It replays and tails `.shards/events.jsonl` to build panels, and also reads the gate state, the session index and the project tree. If a panel does not appear, check that `.shards/events.jsonl` exists and has lines, and that the artifact path is inside the project. Details: [Where its data comes from](https://github.com/proflandrigan/shards/blob/main/docs/studio.md#where-its-data-comes-from).

## The embedded chat

Studio can also start Claude Code sessions itself (it spawns the `claude` CLI with stream-json I/O) and shows the conversation in the chat pane. This is a convenience, not a requirement: you can keep using Claude Code in a terminal and use Studio only as a viewer. See [Chat](chat.md).

## Pages

- [Artifact panels](panels.md): what each panel type shows.
- [Workspace](workspace.md): activity bar, explorer, editor, git, quick open, command palette, keybindings, settings.
- [Chat](chat.md): the embedded chat, permission modes, pinboard and selection context.
- [Sessions](sessions.md): the session history and resume.
