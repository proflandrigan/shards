# The Gate Pattern

The single most important idea in Shards: **documentation is the gate**. Every specialist writes its decision to `project-specs.md` and gets your confirmation before advancing to the next phase.

## Why

It is easy for an agent to rush ahead and produce code that was never aligned with what you wanted. A gate forces alignment at every step. You see the decision in writing before the work is done, and you can redirect cheaply.

## Gates are tool calls

In v2 a gate is a tool call, not text in a document (ADR 0008). Every phase ends the same way:

1. The specialist writes its decisions to the phase section of `project-specs.md`.
2. It reads the section back to you.
3. It calls `gate_request` (`id`, `kind`, `phase`, `summary`, `record_ref`, optional `validates`, `evidence`, `targets` and `project`) and stops. An agent you started directly takes its project from the folder of `record_ref` (`shards/<project>/`) or from `project`; the gate commits that folder.
4. It waits. The agent has no tool that confirms its own gate. Only a human confirms.

`load_phase` refuses to serve phase N until the gate for phase N-1 is confirmed, so the chain holds on every host, including hosts without hooks. A gate belongs to the switched-in agent frame that opened it (see [Activation Modes](activation-modes.md)). Consult and fan-out workers never hold gates. A frame cannot `return` while it has a pending gate, unless the gate is suspended.

Before a plan gate is requested, the spec goes through the [final spec review](reviewer-verdicts.md#final-spec-review). Agents follow this through their instructions; the runtime does not check it.

## Kinds

| Kind | Advances the phase | On confirm |
|---|---|---|
| `phase` | yes | commits the output directory |
| `final` | yes | commits |
| `execute` | yes | commits (an experiment or Autonomous Research iteration finished) |
| `handoff` | yes | commits (specialist-to-specialist transition) |
| `checkpoint` | no | no commit (mid-build component seam, see [Incremental Testing](incremental-testing.md)) |
| `confirm` | no | no commit (micro-confirmation) |

Unknown kinds are rejected. A gate that sets `validates=<agent>` makes the runtime check the `## Validation` section of the record before the gate opens (see [Validation](validation.md)).

## Who confirms: tiers

Confirmation needs proof that a human acted. There are three tiers, and the runtime uses whichever the host supports.

| Tier | How | Notes |
|---|---|---|
| 1 | `gate_request` elicits an Approve / Request changes form | Opt-in: only when `gates.form` is `true`, and interactive Claude Code only. Otherwise the gate stays pending. |
| 2 | The agent calls `gate_advance` and you approve the host permission prompt | The PreToolUse hook must have forced an `ask` in a supervised permission mode. Off on Codex. |
| 3 | The agent calls `gate_confirm` with your reply | The agent must relay one of your first three messages after the request in full. Each message can be used once. |

You can include a follow-up in your approval. For example, “Approved — also run the smoke test” confirms the gate and saves the follow-up as a note. If you require a revision before proceeding, the agent records `changes_requested`.

A refused confirmation leaves the gate pending. If you request changes, the agent revises and calls `gate_request` again with the same id.

## Policies

`gates.policy` in `shards.config.yaml` sets how much human confirmation is needed (see [Config](../08-bindings/config.md)):

- `advisory` (default): `phase`, `handoff`, `checkpoint` and `confirm` gates are recorded as checkpoint notices and the agent continues with a one-line note. `execute`, `final`, plan approval, `requires_human` gates, and any gate whose evidence fails or shows an anomaly, wait for a human.
- `strict`: a human confirms every gate, including checkpoint and confirm.
- `phase`: `phase`, `final`, `execute` and `handoff` need a human. `checkpoint` and `confirm` gates are recorded automatically when the agent passes `evidence: { status: "pass" }`. A fail, an anomaly or missing evidence leaves them pending.
- `plan`: you approve a plan approval gate (plan plus budget) once per run. After that every gate in that project is a notice until a failure, anomaly or budget limit puts a human back in the loop. A new run needs a fresh approval. Goal mode (the unattended style of the iterate mode) is this policy; there the agent's Phase 1 gate is the plan approval, and the Phase 3 adoption gate still waits for you. The attended style needs no plan policy: its Phase 1 gate agrees the iterations and the stopping point, and Phase 2 runs to it without gates.

## What a confirmed gate does

Confirming an advancing gate commits the agent's output directory to git (ADR 0005). Active fan-out slice paths are excluded. Checkpoint and confirm gates do not commit. If a commit cannot run, the record is kept and `shards doctor --fix` can replay it (see [Doctor](../05-commands/doctor.md)).

## Enforcement

- While a gate is pending, writes are blocked, except for fan-out workers holding a lease.
- `return` refuses on a pending gate. A suspended gate lets the frame leave, but `final_review` and `sessions_end` refuse while any gate is pending or suspended.
- `SHARDS_GATE_ENFORCE=0` turns off the hook's deny paths. Use it sparingly.

See [docs/gates.md](https://github.com/proflandrigan/shards/blob/main/docs/gates.md) for the full rules.

## Operator CLI

You run these out of band. No agent can.

```bash
shards gates status            # gates per session, plus auto-verify and pending commits
shards gates history           # status transitions per gate
shards gates checkpoints       # checkpoint/confirm gates and their evidence
shards gates violations        # refused confirmations and violations
shards gates confirm <gate-id> [--changes "<note>"]
shards gates force-close <gate-id> | --all [--reason "<text>"]
```

In practice, answer the gate in chat; the agent relays your reply with `gate_confirm`. Plugin and skills installs ship no `shards` CLI: when a gate is waiting, the runtime prints the equivalent `node <runtime>/gates/confirm-cli.js <gate-id> --session <key> --root <project>` command with the absolute path filled in (in Claude Code, run it with `! <command>`). See [CLI](../05-commands/cli.md) and [docs/gates.md](https://github.com/proflandrigan/shards/blob/main/docs/gates.md) section 7.

## Exceptions

Some modes do not use the full phase gate chain:

- **Syn Fixer mode** (`[F]`): a single confirm gate before the fix is applied, not the phase chain. It is skipped when you gave the exact change and it is 5 lines or fewer.
- **Explore mode** (Data Modeller `[X]`): pure exploration produces no files and no gates.
- **Review, Advise and Explain modes** (`[R]`, `[ADV]`, `[E]`): no gates. The agent takes the scope from your message and asks in chat only what it leaves open, then asks its closing questions in chat and waits for your reply; an advisory document is written only if you say yes.
- **Critical Review** (Academic and Researcher `[CR]`): keeps its final gate, because confirming it commits the review file in file mode.

## Legacy

Earlier versions used `::GATE:: ... ::ENDGATE::` text fences and a transcript-parsing gate hook. Both are gone. `shards migrate` imports old gate history as confirmed entries (see [Migrate](../05-commands/migrate.md)).

## See also

- [Behavioral Rules](behavioral-rules.md)
- [Reviewer Verdicts](reviewer-verdicts.md)
- [Auto-Verify](auto-verify.md)
- Runtime reference: [docs/gates.md](https://github.com/proflandrigan/shards/blob/main/docs/gates.md)
- Source: `core/protocols/behavioral_rules.md`
