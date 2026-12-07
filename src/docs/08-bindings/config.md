# Configuration: shards.config.yaml

`shards.config.yaml` at the project root controls where each job sends its output, how gates behave and what git does with confirmed output. The schema is `core/schema/shards-config.schema.json`, and unknown top-level keys are rejected.

No setup is required: the file is created on first use with commented, git-only defaults, and it is never rewritten once it exists, so your comments and ordering survive. It is validated on every load: invalid YAML, unknown keys, bad values or model names outside `tiers` raise an error listing every problem.

| Key | What it does |
|-----|--------------|
| `version` | Must be `1`. |
| `jobs` | Maps each of the six jobs (`record`, `tasks`, `knowledge`, `review`, `artifacts`, `presentation`) to a binding. The bundled bindings are `git` and `jira`; Jira serves the tasks job (see [Integrations status](integrations-status.md)). |
| `gates.policy` | How much human confirmation a gate needs: `advisory` (default), `strict`, `phase` or `plan`. See [Gate pattern](../03-protocols/gate-pattern.md#policies). |
| `gates.form` | Default `false`. When `true`, shows an Approve / Request changes form on hosts that support it. By default you confirm by replying in chat. |
| `git` | `git.commit` (default `true`), `git.push` (reserved; Shards does not push), `git.denylist.globs` and `git.denylist.max_file_size_bytes` (5 MiB). |
| `guardrails` | Extra MCP tool names treated as external writes, and whether raw query results may be written out. |
| `tiers` | Optional map from `small`, `standard` or `large` to a model string you write yourself. The only place a model name may appear. |
| `bindings.<name>` | Per-binding settings, keyed by binding name. A binding's `required_settings` go here. |

A minimal example that sends the tasks job to Jira:

```yaml
version: 1
jobs:
  tasks: { binding: jira, options: { project: ABC } }
```

Full reference: every key, the zero-config defaults, merge behaviour, guardrails and the runtime API are in [docs/config.md](https://github.com/proflandrigan/shards/blob/main/docs/config.md).

## See also

- [Jobs and bindings](overview.md)
- [Git binding](git-binding.md)
- [Doctor](../05-commands/doctor.md)
