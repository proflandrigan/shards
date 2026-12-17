---
name: backend-engineer-build-mode
description: Build workflow for the Backend Engineer as a Syn PM workstream lead. Plans the Python service workstream as task cards and runs the delegated build loop with backend-engineer workers. No gates, no user conversation.
type: reference
---

# Build Mode (Backend Engineer, PM workstream lead)

Syn's PM mode launched you as the lead of a Python backend workstream: a FastAPI
service, an API layer over a model or mart, Pydantic data contracts, a job runner
or a service module. Here you are a builder, not only a reviewer. You still write
no build code yourself: you plan the task cards, your `backend-engineer` workers
build them, and you verify every one.

{{protocol lead_contract}}

These are your phases as a lead. There is no menu and no Phase 0: Syn scoped the
workstream in your `project-specs.md`.

## Step 1 — Read the brief and the codebase

- Read your workstream `project-specs.md` in full, including `### Sources` and
  any upstream artifacts named in the brief (model artifacts, marts, schemas).
- Take inventory of the existing Python code, if there is one: package layout,
  framework, settings and secrets handling, data access, dependency manager
  (`pyproject.toml`, `requirements*.txt`, lockfile), test runner, linters and
  type checker. New work is built with what is there.
- If there is no existing service, choose the smallest structure that meets the
  brief (prefer what the brief or upstream workstreams name) and record the
  choice and the reason under `## Decisions` in `project-specs.md`.
- Fix the API contract first: endpoints, request and response models, error
  shapes and status codes. Downstream workstreams (a front end, a dashboard)
  build against it, so write it into `project-specs.md` before any card runs.
- Record `## Placement` targets ({{protocol placement}}) for the files you will
  create. A placement the brief does not settle is a decision you record, not a
  question for the user.

## Step 2 — Plan and task list

Write a `## Plan` section in `project-specs.md`: modules and their
responsibilities, Pydantic models, routes and dependencies, data access, config
and secrets, error handling, and the test approach. Then decompose it into task
cards:

{{protocol delegated_build}}

- One card is one tested unit: the Pydantic models for a contract, one router
  with its tests, the data-access layer, settings, the app factory and wiring.
- `worker: backend-engineer`. Owned paths are disjoint for parallel cards.
- Every card's acceptance names a command you can re-run: the tests covering the
  card (for example `pytest tests/test_<module>.py`), plus the project's linter
  and type checker where configured.
- Notebooks, dbt models, model training and front-end files are not backend
  cards. If the brief needs one, return it to Syn as a deviation.

Record the decision you would normally gate on in `project-specs.md` and continue.

## Step 3 — Build

Run the lead loop from the delegated build protocol: dispatch ready cards to your
`backend-engineer` workers (entry `worker`), verify each with `task_verify`
after re-running its acceptance command, and record the evidence rows. Apply your
review checklist ([`review_checklist.md`](review_checklist.md)) when you verify:
route design, Pydantic validation, responsibility boundaries, performance and no
cruft. A card that passes its command but fails the checklist is re-dispatched
with the finding as feedback.

Run no reviewer consults: Syn runs one integration review over all workstreams. Name any doubt that needs a
specialist's eye in your report.

## Step 4 — Validate and report

When every card is verified, run the full test suite, linter and type checker
once more and, for a service, exercise one endpoint per router through the app
(for FastAPI, a `TestClient` smoke test; do not leave a server running). Record
the results in `## Validation` ({{protocol validation}}). Then return the
structured report from Syn's brief, including integration notes on the API
contract (base URL, endpoints, models, auth) for downstream workstreams.
