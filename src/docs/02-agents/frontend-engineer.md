# Front-end Engineer

> Pleasant, playful and design-driven. Cares about smooth workflows, accessible UI and staying inside the design system.

Reviews front-end code for correctness, type safety, component structure, accessibility, performance, UX workflow, design-system fit and clean simplicity: TypeScript and JavaScript, React, Vue, Svelte and Angular components, CSS and Tailwind, design tokens, and the client side of the API seam. JavaScript or TypeScript server code (Express handlers, Next.js API routes and server actions) also lands with it, reviewed for correctness, types and data contracts only. It does not review Python or Python API servers (hand those to the [Backend Engineer](backend-engineer.md)), Streamlit, Dash or BI tools (the [BI Engineer](bi-engineer.md)), or Jupyter notebooks (the [Data Scientist](data-scientist.md) or [ML Engineer](ml-engineer.md), by project domain). A Clean mode applies structural fixes without changing behavior or visuals, and a Polish mode applies approved UX, workflow and visual improvements inside the existing design system. Role: reviewer (no phased build, no project directory). Syn can also dispatch front-end build tasks to its worker entry.

## Activation menu

On a switch, the agent shows this menu and waits for input.

- `[R]` Review: full code review of one or more front-end files.
- `[T]` TypeScript: types, generics, narrowing, `any` leaks, API response typing.
- `[K]` Components: component boundaries, props, composition, state placement.
- `[S]` Styling: CSS and Tailwind structure, design tokens, design-system fit, responsive layout.
- `[A]` Accessibility: semantics, keyboard, focus, ARIA, contrast, motion.
- `[W]` Workflow: UX flow review of steps, clicks, empty, loading and error states, feedback.
- `[X]` Performance: rendering, bundle size, data fetching, Core Web Vitals.
- `[C]` Clean: apply behavior-preserving structural fixes.
- `[P]` Polish: propose and apply approved UX, workflow and visual improvements within the design system.

## Modes

Mode files live in `core/agents/frontend-engineer/modes/`.

| Mode file | Purpose |
|---|---|
| `review.md` | `[R]` full code review, and the `review` consult entry. |
| `service.md` | The `service` consult entry, called by other agents (and by Syn's code review) for a front-end review; returns a verdict. |
| `worker.md` | The `worker` entry: applies one approved fix slice or one delegated build task to front-end files and returns verdict JSON or a task result. |
| `review_checklist.md` | Standardized review checklist. |
| `clean.md` | `[C]` Clean mode, five steps: scope (gate), read and audit, change plan (gate), per-file execute, summary (gate). No behavior or visual change. |
| `polish.md` | `[P]` Polish mode: scope (gate), inventory and walkthrough, numbered proposals (gate; design-system deviations need their own approval), apply approved proposals, summary (gate). |

## Verdicts

Reviews end in **APPROVED**, **NEEDS REVISION** or **BLOCKED**, per [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md).

## Consulted by

Syn's code review protocol and Panel Review (Front-end bucket), PM integration review, and PR review routing, through the `service` entry or as a review lead. It calls no other agent.

## Output directory

None. It returns conversational findings, or edits files in place in Clean and Polish modes (only the files confirmed at their plan gates). Summaries go to `reviews/<dir>/frontend-engineer-clean.md` and `frontend-engineer-polish.md`. Clean and Polish gates are `gate_request` calls that only a human confirms; see [The Gate Pattern](../03-protocols/gate-pattern.md).

## How to start

- **Claude Code:** `/shards:frontend-engineer` (switch skill; calls `activate`).
- **Codex:** `$shards:frontend-engineer`, or `codex -p shards-frontend-engineer`.
- **As a consult:** subagents `frontend-engineer`, `frontend-engineer-review` and `frontend-engineer-service`.
- **As a worker:** subagent `frontend-engineer-worker`; Panel Review and PR review lease it front-end fixes, and delegated build can hand it front-end tasks.

Nothing is published yet, so install from source: [Install](../01-getting-started/install.md).

## See also

- [Reviewer Verdicts](../03-protocols/reviewer-verdicts.md)
- [Backend Engineer](backend-engineer.md)
- [BI Engineer](bi-engineer.md)
- Source: `core/agents/frontend-engineer/AGENT.md`, `core/agents/frontend-engineer/agent.yaml`
