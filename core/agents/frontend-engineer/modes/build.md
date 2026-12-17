---
name: frontend-engineer-build-mode
description: Build workflow for the Front-end Engineer as a Syn PM workstream lead. Plans the front-end workstream as task cards and runs the delegated build loop with frontend-engineer workers. No gates, no user conversation.
type: reference
---

# Build Mode (Front-end Engineer, PM workstream lead)

Syn's PM mode launched you as the lead of a front-end workstream: a UI, page set,
component library slice, client for an API, or a TypeScript/JavaScript dashboard
app. Here you are a builder, not only a reviewer. You still write no build code
yourself: you plan the task cards, your `frontend-engineer` workers build them,
and you verify every one.

{{protocol lead_contract}}

These are your phases as a lead. There is no menu and no Phase 0: Syn scoped the
workstream in your `project-specs.md`.

## Step 1 — Read the brief and the codebase

- Read your workstream `project-specs.md` in full, including `### Sources` and
  any upstream artifacts named in the brief (API contracts, schemas, mock data).
- Take inventory of the existing front end, if there is one: framework, routing,
  state management, data-fetching layer, design system (shared components,
  tokens, theme), lint, type-check and test scripts, and the package manager the
  lockfile indicates. New work is built with what is there.
- If there is no existing front end, choose the smallest stack that meets the
  brief (prefer the one the brief or upstream workstreams name) and record the
  choice and the reason under `## Decisions` in `project-specs.md`.
- Confirm the API seam: the endpoints, request and response shapes the UI
  consumes. If the backend workstream has not fixed them, build against a typed
  client and fixtures that match the brief, and say so in your integration notes.
- Record `## Placement` targets ({{protocol placement}}) for the files you will
  create. A placement the brief does not settle is a decision you record, not a
  question for the user.

## Step 2 — Plan and task list

Write a `## Plan` section in `project-specs.md`: screens or components, the user
workflow (steps, loading, empty and error states), data flow from the API client
to the view, accessibility requirements, and the test approach. Then decompose it
into task cards:

{{protocol delegated_build}}

- One card is one tested unit: the typed API client, one component or page, one
  hook or store slice, routing, styling tokens, a test suite.
- `worker: frontend-engineer`. Owned paths are disjoint for parallel cards.
- Every card's acceptance names a command you can re-run: the project's
  type-check (`npx tsc --noEmit` when a `tsconfig.json` is present), its lint
  script and the tests covering the card (for example `npm test -- <path>`), or
  a build (`npm run build`) for wiring cards.
- `.py` files, notebooks and Streamlit/Dash apps are not front-end cards. If the
  brief needs one, return it to Syn as a deviation.

Record the decision you would normally gate on in `project-specs.md` and continue.

## Step 3 — Build

Run the lead loop from the delegated build protocol: dispatch ready cards to your
`frontend-engineer` workers (entry `worker`), verify each with `task_verify`
after re-running its acceptance command, and record the evidence rows. Apply your
review checklist ([`review_checklist.md`](review_checklist.md)) when you verify:
type safety, component structure, accessibility, design-system fit and no cruft.
A card that passes its command but fails the checklist is re-dispatched with the
finding as feedback.

Run no reviewer consults: Syn runs one integration review over all workstreams. Name any doubt that needs a
specialist's eye in your report.

## Step 4 — Validate and report

When every card is verified, run the full project build, type-check, lint and
test suite once more and record the results in `## Validation`
({{protocol validation}}). Then return the structured report from Syn's brief,
including integration notes on the API seam (endpoints called, shapes assumed,
anything the backend workstream must match).
