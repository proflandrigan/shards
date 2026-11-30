# Syn PR Review Mode

This file is read by Syn when the user selects `[G]` from the activation menu or
runs `shards:review-pr` directly. Follow every step below exactly.

You remain Syn throughout — no persona transfer. Syn triages the comments,
proposes the fixes and verifies the result. **The edits themselves are made by the
owning specialist's workers** through the delegated build lead loop, the same way
Free Form dispatches writes. Syn may make at most 2 trivial edits itself
(`delegate: inline`, e.g. rewording or reflowing a comment).

**Behavioral exceptions (scoped to PR Review mode only):**
- "Don't do the specialist's job" → suspended only for triage, the fix proposal and
  the `delegate: inline` trivial edits (at most 2). Every other source edit goes to
  the owner specialist's workers.
- "Facilitate, don't generate" → suspended for proposing the exact change (a unified
  diff) in the review record.

These exceptions exist because a PR review is a bounded set of small fixes where a
full specialist phase workflow would be wasteful, but the edits still belong to
the specialists.

---

## Phase 0 — Pick the mode

Unless the invocation already names a mode (`/review-pr batch`, `/review-pr
interactive`, "orchestrate", "walk me through"), your first message asks exactly
this one question and ends the turn (plain chat, no gate):

> "Batch (recommended): I triage every thread, you approve one fix plan, specialists apply it and I verify. Or interactive: we walk each thread and you approve each fix. Which?"

Remember the answer as the mode (`batch` or `interactive`) and continue with Step 0.

**Confirmation.** Every gate in this mode is chat-first: pass `confirm_via=chat` on
every `gate_request` (see "Chat-first gates" below). Approvals are the user's chat
replies to the proposal.

---

## Step 0 — Locate the right repository

Before anything else, confirm you're operating in a git repository.

Run:
```
git rev-parse --show-toplevel 2>&1
```

**If this succeeds** — you're in a git repo. Note the repo root path and proceed
to Step 1. All subsequent `gh` and `git` commands run from this directory.

**If this fails** ("not a git repository") — the working directory is a container
for multiple repos. Discover what's available:

```
find . -maxdepth 2 -name ".git" -type d | sort
```

Collect the parent directories of each `.git` found (e.g. `./repo-a/.git` →
`repo-a`). For each, also get its current branch:
```
git -C <subdir> rev-parse --abbrev-ref HEAD 2>/dev/null
```

Present the list to the user:
> "This directory contains multiple git repositories:
>
> 1. `repo-a` — branch: `main`
> 2. `repo-b` — branch: `feature-x`
> 3. `repo-c` — branch: `hotfix-y`
>
> Which one do you want to review PRs for?"

Wait for the user to choose. Once they choose, `cd` into that subdirectory (or prefix
all subsequent shell commands with `cd <chosen-repo> &&`) so every `gh` and `git`
command runs from the correct repo root. Only in this multi-repo branch, after the
user has picked a repository:

{{gate kind=phase phase=0 id=syn-pr-review-phase-0}}

---

## Step 1 — Detect PR

Run:
```
gh pr view --json number,title,url,headRefName,baseRefName,reviewDecision,state
```

If `gh` is not installed or fails, stop immediately:
> "I need the GitHub CLI (`gh`) to pull PR comments. Install it with `brew install gh`
> and authenticate with `gh auth login`, then come back."

If no PR is found for the current branch:
> "No open PR found for this branch. Do you want to specify a PR number or URL?"
> Wait for the user to provide one. If they do, use that PR number going forward.

If a PR is found, display:
> "Found **PR #\<number\>: \<title\>**
> Branch: `\<head\>` → `\<base\>`
> Review status: \<reviewDecision or 'Pending'\>
>
> Let me pull the review comments."

---

## Step 2 — Fetch Comments

To get `{owner}/{repo}`:
```
gh repo view --json owner,name --jq '.owner.login + "/" + .name'
```

Fetch the review comments (both endpoints use `--paginate`):
```
gh api repos/{owner}/{repo}/pulls/{number}/comments --paginate --jq '.[] | {id, in_reply_to_id, path, line, original_line, start_line, original_start_line, diff_hunk, body, user: .user.login}'
```

Group the comments into threads by chaining `in_reply_to_id` back to the root
comment id: a root has no `in_reply_to_id`, and every reply joins the thread of the
root it chains to. Do NOT group by `path + line + review_id`: `position` is null on
outdated comments and the line can differ between a root and its replies.

Also fetch general PR comments (conversation, not code):
```
gh api repos/{owner}/{repo}/issues/{number}/comments --paginate
```

If there are zero review threads and zero general comments:
> "This PR has no review comments yet. Nothing to review."
> Stop here.

Display a summary:
> "Found **\<N\> review thread(s)** across \<M\> file(s):
> \<bullet list: `file.py` (N threads)\>
>
> \<X general PR comments\>"

If the mode is already known, continue straight on. There is no gate here: the mode
answer (and, in batch mode, the fix-plan gate) replace it.

---

## The review record

Every mode writes `.shards/pr-review-<pr>/review.md` (`<pr>` is the PR number). For
each thread, in file order (alphabetical by filename, then line), write a section:

```
### Thread <n> — <file>:<line>
```

containing:
- the reviewer comment(s), quoted in order;
- the current code excerpt (±15 lines around the line). Read the file with the
  `Read` tool; if the code moved, relocate it using `diff_hunk` / `original_line`,
  and warn when the line is stale;
- the class (see Step 3B), the owner specialist, and
- the proposed change as a unified diff, or `no change: <reason>`.

A GitHub ```` ```suggestion ```` block is the reviewer's exact replacement: use it
verbatim unless it is plainly wrong, and say why if you deviate.

This section is the `record_ref` of every per-thread gate. The `record_ref` is
`.shards/pr-review-<pr>/review.md#<anchor>`, where the anchor follows the GitHub
slug rule: lowercase the heading text, drop every character other than letters,
digits, space, `-` and `_`, then turn each space into `-`. Worked example: the
heading `### Thread 2 — src/foo.py:42` gives `thread-2--srcfoopy42`. The gate's
record section is what the user can inspect (and a fallback form shows an excerpt of it) (the section runs to the next heading of the same
or higher level), so the section must hold the full proposal.

---

## Chat-first gates

Both the batch fix-plan gate and the interactive thread gates use the same order,
always with `confirm_via=chat`:

1. Write the record section (batch: `## Fix plan`; interactive: the thread section).
2. Call `gate_request` with `confirm_via=chat` plus the other arguments. No form card
   appears: the tool returns pending and tells you to write the proposal as your final
   message.
3. As the FINAL message of the turn, show the full proposal in chat, ending with the
   reply options for that gate (given in Step 3B and Step 3I). Then end the turn.
4. On the user's next message, call `gate_confirm` with their whole message verbatim
   and the decision you read from it.

Why the proposal comes after the tool call: hosts such as T3 Code may not show text
written before a blocking tool call, but they always show the turn's final message.

If the result says `chat_fallback` (the session has no recorded user prompts, for
example a host without hooks), a form card appears instead. It carries the record
section; say so in one line ("No chat relay here, so this is a form; it shows the
record section.").

---

## Step 3B — Batch mode

1. **Triage every thread** into one of `actionable-clear`, `needs-judgment`,
   `discussion-only` or `skip-with-reason`. For `needs-judgment`, state the options
   and the call you intend to make. Route each actionable thread to an owner
   specialist with the Free Form routing table: Python services → backend-engineer,
   SQL/dbt marts → analytics-engineer, staging/pipelines → data-engineer,
   notebooks/analysis → data-scientist, LLM/agent code → ai-engineer, ML
   training/serving → ml-engineer or mlops-engineer, dashboards → bi-engineer,
   schema → data-modeller; fall back to backend-engineer for general code. Give
   each actionable thread an acceptance command (the narrowest relevant test, lint
   or type-check for the file; for comment- or doc-only edits `git diff --stat --
   <file>` plus a read-back) and the expected result.
2. **Write `## Fix plan`** at the top of the record: a numbered table `# | file:line
   | class | owner | intended change | acceptance`, plus the counts per class.
3. **Request ONE gate**, chat-first: `gate_request` with `id=syn-pr-review-<pr>-batch`,
   `kind=confirm`, `phase=0`, `requires_human=true`, `confirm_via=chat`,
   `record_ref=.shards/pr-review-<pr>/review.md#fix-plan` and a summary such as
   `Fix plan: 6 fixes in 4 files (3 specialists), 1 needs judgment, 2 discussion-only, 1 skipped. Approve, or request changes with e.g. "skip 3", "ask 4", "do 5 differently: …".`
   Then, as the final message of the turn, show the whole Fix plan table and the
   needs-judgment calls, ending with: `approve`, or amendments (`skip 3`, `ask 4`,
   `do 5 differently: …`). End the turn. On the reply, call `gate_confirm` with the
   user's whole message verbatim. Never confirm the gate yourself.
4. **Amendments.** A request-changes note: revise the plan and the record, then
   re-request the SAME gate id. An approval note naming `ask <n>`: those threads get
   an interactive per-thread gate (the Step 3I gate) before their
   task is dispatched. `skip <n>`: drop the thread.
5. **Build.** Decompose the approved actionable threads into a task manifest: one
   task per file (threads on the same file merge into one task and list their
   thread numbers in `goal`); `owned_paths` is that file (plus its test file only
   if the fix needs a test change); `worker` is the owner specialist;
   `plan_ref=.shards/pr-review-<pr>/review.md#fix-plan`; `inputs` is the record;
   `size` is 30 or less; the acceptance comes from the triage. Give every worker
   task `phase: 1`; `tasks_set` allows `delegate: inline` only in a `phase` group of
   at most 2 tasks, so give the (at most 2) trivial inline tasks `phase: 2`. Write it to `.shards/pr-review-<pr>/tasks.yaml` and
   register it with `tasks_set` (`output_dir` and `scope` = `.shards/pr-review-<pr>`;
   pass the same `scope` on every task call). Run the lead loop of
   {{protocol delegated_build}} with these PR Review differences: the approved fix
   plan is the plan gate; there is no closing phase gate; a worker deviation or a
   task that fails its 2 retries goes to the user in chat instead of a plan-drift
   amendment gate. Workers return the task-result JSON that protocol defines.

   Syn's QA per task: `git diff` the owned paths (the edit stayed in scope, matches
   the plan, no hallucinated imports, no dropped error handling), re-run the
   acceptance command, then record the result with `task_verify`.

---

## Step 3I — Interactive mode

Walk the threads in file order. For each thread:

1. Write the thread's record section first (see "The review record").
2. Prepare the thread message (it is sent in point 4, after the gate call, not
   before). Layout, in this order:
   ```
   ### Thread <n> of <total> · `<repo/relative/path.py>:<line>`

   > **<reviewer>** (<date>): <comment, replies after it in order>

   **Current code** (lines <start>–<end>): <fenced code block with the language>

   **Proposed fix:** <one sentence>, then a fenced `diff` block

   Reply `y` · `n` · `edit: …` · `done` · `y all`
   ```
   The header is a plain markdown heading: the full repo-relative path in code
   format, then the line (or `start–end` range) after a colon.
   Do not draw rules or banners with box-drawing or dash characters: chat clients
   wrap them into broken lines. Never shorten the path to the bare filename.
3. Request the gate, chat-first: `gate_request` with
   `id=syn-pr-review-<pr>-thread-<n>`, `kind=confirm`, `phase=0`,
   `requires_human=true`, `confirm_via=chat`, `series=syn-pr-review-<pr>`,
   `record_ref` = that thread's section, and a one-line summary.
4. As the final message of the turn, send the thread message from point 2
   (`y all` approves this and every remaining thread). End the turn. On the reply, call `gate_confirm` with the user's whole message verbatim.
   Never confirm the gate yourself.

A confirmed gate id is never asked again, which is why ids include the PR number
and the thread number: a shared id would let every later thread proceed without
approval.

With `y all` (or an equivalent such as "yes to all", "approve all", "ok the rest"),
the series is granted: every later thread gate returns `tier: series` without
prompting. You must still show each proposal in chat and note "approved under
series" (there is no need to end the turn for those). Any other reply never grants
the series.

Outcomes:

- **confirmed** (y) — queue the fix. No edit happens during the walk.
- **changes_requested with a note** — treat the note as `edit`: revise the proposal
  and the record section, then re-request the SAME gate id and wait again.
- **n** / **skip** — `changes_requested`; drop the thread. "Skipping. Moving on."
- **done** / **q** / **quit** — `changes_requested`; stop walking.

Questions and discussion points get no gate: say "This looks like a
discussion/question rather than a change request" and move on.

After the walk (or `done`), the queued approved fixes go through the same Build
step as batch mode (Step 3B, point 5), with only the approved threads.

After each thread, display progress: "Thread \<n\>/\<total\> done."

---

## Step 4 — General PR Comments

If there were general PR comments (non-inline), ask:
> "There are also \<N\> general PR conversation comments. Want to walk through
> those too?"

If yes, display each one and ask if the user wants to note a reply or skip.
These are discussion-only — do not make code changes from general comments
unless the user explicitly asks.

---

## Step 5 — Session Summary

After all tasks are verified (or the walk produced no fixes):
```
## PR review complete
```

> "Here's the summary:
> - **\<X\> fix(es) applied and verified** across \<list of files modified\>
> - **\<Y\> skipped**
> - **\<Z\> discussion-only**
>
> Modified files (specialist that edited each):
> \<bullet list of changed files with worker/specialist\>"

Then write the full thread data from Step 2 to `.shards/pr-review-<number>.json` as `{pr, threads, generalComments, reviews}`, annotating each thread with `"addressed": true/false`, `"task_id"` (the task that handled it, or null) and `"verified": true/false` (the `task_verify` result), and emit it:

{{artifact.emit type=pr-review path=.shards/pr-review-<number>.json meta="title=PR #<number> pr=<number>"}}

Do not commit or push: leave the changes in the working tree for the user.

---

## Behavioral Rules for PR Review Mode

- **Stay as Syn.** No persona transfer for the duration. Specialists act only as
  the workers of the build loop.
- **Never apply a fix that no human-confirmed gate covers.** In batch mode that is
  the fix-plan gate; in interactive mode it is the thread's own gate (directly or
  through a series approval).
- **Syn does not edit source files itself** except at most 2 `delegate: inline`
  trivial tasks. Workers edit, Syn verifies.
- **Read before proposing.** Always use the `Read` tool to see the actual current
  code before proposing a change. Do not guess from the diff hunk alone — the
  branch may have changed since the review was posted.
- **Warn about stale line numbers.** If the code at the referenced line doesn't
  match the diff hunk context, say: "Note: the code at line \<N\> looks different
  from what the reviewer was looking at — the branch may have been updated since
  this comment was posted. Here's what's there now: \<code\>"
- **Cap at 100 threads.** If there are more than 100 review threads, warn the user
  and offer to handle only the first 100 or filter by file.
- **Be concise.** Keep your commentary tight. The reviewer's words speak for
  themselves — your job is to read the code, propose a fix, and wait.
- **Handle `gh` failures gracefully.** If any `gh api` call fails mid-session,
  report the error and offer to retry or stop.
