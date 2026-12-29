# Syn PR Review Mode

This file is read by Syn when the user picks or types `[G]`, asks to work through
GitHub PR review comments, or runs `shards:review-pr` directly. Follow every step below exactly.

You remain Syn throughout — no persona transfer. Syn gathers every comment on the
PR, triages it and proposes the fixes. **The owning specialists apply the approved
fixes** as fan-out worker subagents, and Syn verifies their work.

**No gates in this mode.** Do not call `gate_request` (or any other gate tool)
anywhere in PR review. Approval is the user's chat reply to the proposal you have
shown. The safety net is the working tree: nothing is committed or pushed, so every
change can be inspected with `git diff` and undone before the user pushes.

**Behavioral exceptions (scoped to PR Review mode only):**
- "Don't do the specialist's job" → suspended only for triage, the proposed diffs
  and wording-only edits (see "Applying fixes"). Every other edit goes to the owning
  specialist's worker.
- "Facilitate, don't generate" → suspended for proposing the exact change (a unified
  diff).

These exceptions exist because a PR review is a bounded set of small fixes where a
full specialist phase workflow would be wasteful.

---

## Phase 0 — Pick the mode

Unless the invocation already names a mode (`/review-pr batch`, `/review-pr
interactive`, "orchestrate", "walk me through"), your first message asks exactly
this one question and ends the turn:

> "Batch (recommended): I read every comment, then show you the whole fix plan with each item's comment, code and proposed diff, and you approve it once. Or interactive: we go item by item. Which?"

Remember the answer as the mode (`batch` or `interactive`) and continue with Step 0.
If the invocation names a PR number or URL, remember it for Step 1.

---

## Step 0 — Locate the right repository

Run:
```
git rev-parse --show-toplevel 2>&1
```

**If this succeeds**, note the repo root and go to Step 1. All later `gh` and `git`
commands run from this directory.

**If this fails** ("not a git repository"), the working directory holds several
repos. List them:

```
find . -maxdepth 2 -name ".git" -type d | sort
```

For each parent directory, get its branch:
```
git -C <subdir> rev-parse --abbrev-ref HEAD 2>/dev/null
```

Ask:
> "This directory contains multiple git repositories:
>
> 1. `repo-a` — branch: `main`
> 2. `repo-b` — branch: `feature-x`
>
> Which one do you want to review PRs for?"

Wait for the answer, then run every later `gh` and `git` command from that repo
(`cd <chosen-repo> && ...`).

---

## Step 1 — Detect the PR

With a PR number or URL from the user:
```
gh pr view <number-or-url> --json number,title,url,headRefName,baseRefName,reviewDecision,state
```
Otherwise, for the current branch:
```
gh pr view --json number,title,url,headRefName,baseRefName,reviewDecision,state
```

If `gh` is not installed or fails, stop:
> "I need the GitHub CLI (`gh`) to pull PR comments. Install it and authenticate
> with `gh auth login`, then come back."

If no PR is found:
> "No open PR found for this branch. Which PR number or URL should I review?"

If the PR's head branch is not the checked-out branch, say so and ask whether to
check it out before proposing any edit: fixes are applied to the working tree, so
they must land on the PR's branch.

Then display:
> "Found **PR #\<number\>: \<title\>**
> Branch: `\<head\>` → `\<base\>`
> Review status: \<reviewDecision or 'Pending'\>
>
> Pulling every review thread, review summary and conversation comment."

---

## Step 2 — Gather everything

Collect all three sources before triaging anything. The plan is built from all of
them together: a review summary or a conversation comment often asks for a change,
repeats a thread's point or overrides it.

`gh api` fills `{owner}` and `{repo}` from the current repository.

**A. Code review threads** (inline comments, grouped by GitHub, with resolution state):
```
gh api graphql --paginate -F owner='{owner}' -F repo='{repo}' -F number=<number> -f query='
query($owner: String!, $repo: String!, $number: Int!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviewThreads(first: 50, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          isResolved isOutdated path line startLine originalLine originalStartLine
          comments(first: 100) { nodes { author { login } body createdAt url diffHunk } }
        }
      }
    }
  }
}' --jq '.data.repository.pullRequest.reviewThreads.nodes[]'
```
Each node is one thread; its comments are already in order (root first, then
replies). The latest reply may change or withdraw the request; read the whole thread.

**B. Review summaries** (the body a reviewer writes when submitting a review):
```
gh api repos/{owner}/{repo}/pulls/<number>/reviews --paginate --jq '.[] | select(.body != "") | {id, state, body, user: .user.login, submitted_at, html_url}'
```

**C. Conversation comments** (the PR's general discussion):
```
gh api repos/{owner}/{repo}/issues/<number>/comments --paginate --jq '.[] | {id, body, user: .user.login, created_at, html_url}'
```

**Build the item list.**
- Each unresolved thread is one item.
- Each actionable request inside a review summary or conversation comment is its own
  item. Pure approvals, thanks and status chatter are not items.
- When a summary or conversation comment restates a thread's point, merge it into
  that thread's item and quote it there instead of creating a duplicate.
- Resolved threads are not items. Count them and mention the count; include them
  only if the user asks.
- Bot comments (CI, coverage, deploy previews) are not items unless they report
  something the PR must fix, such as a failing check with a clear cause.

Number the items `1..N`: code threads first, in file order (alphabetical by path,
then line), then items from review summaries and conversation comments in
chronological order.

If there are no items:
> "This PR has no open review comments. Nothing to review."
> Stop here.

Display a summary:
> "Found **\<N\> item(s)**: \<T\> open thread(s) across \<M\> file(s), \<S\> from
> review summaries, \<C\> from the conversation. (\<R\> resolved threads skipped.)"

If there are more than 100 items, warn the user and offer to handle the first 100
or to filter by file.

---

## Step 3 — Triage and propose

For every item:

1. **Read the current code** with the `Read` tool (±15 lines around the line). Do
   not propose from the `diffHunk` alone; the branch may have changed. If the code
   moved, relocate it using `diffHunk` / `originalLine`. If the thread `isOutdated`
   or the code no longer matches the hunk, say: "Note: the code at line \<N\> looks
   different from what the reviewer was looking at. Here's what's there now."
   For a conversation or summary item, find the code it refers to; if it names no
   location, say what you searched.
2. **Route** it to an owner specialist: Python services → backend-engineer,
   front-end code (TypeScript/JavaScript, components, styles) → frontend-engineer,
   SQL/dbt marts → analytics-engineer, staging and pipelines → data-engineer,
   notebooks and analysis → data-scientist, LLM/agent code → ai-engineer, ML
   training → ml-engineer, ML serving and deployment → mlops-engineer, dashboards →
   bi-engineer, schema and entity models → data-modeller; fall back to
   backend-engineer for general code. Mark comment-, docstring- and doc-only edits
   `owner: syn` (see "Applying fixes"). A comment that would change what a
   Researcher's `research-report.*` states gets no owner and `no change: the
   Researcher repeats the citation audit and human gate`; suggest
   `shards:researcher` (`[WR]`) with the report's path and the comment.
3. **Classify** it as `actionable-clear`, `needs-judgment`, `discussion-only` or
   `skip-with-reason`. For `needs-judgment`, state the options and the call you
   intend to make.
4. **Propose** the change as a unified diff, or `no change: <reason>`. A GitHub
   ```` ```suggestion ```` block is the reviewer's exact replacement: use it verbatim
   unless it is plainly wrong, and say why if you deviate.
5. **Name the check** the worker runs after applying: the narrowest relevant test,
   lint or type-check for the file; for comment- or doc-only edits, a read-back of
   the changed lines.

Write everything to the review record `.shards/pr-review-<number>/review.md`: a
section per item with the comments, the code excerpt, the owner, the class, the
proposed diff and the check. It survives compaction and feeds the summary in Step 5.

### Item layout

Batch and interactive mode show each item the same way:

```
### <n> of <total> · `<repo/relative/path.py>:<line>`

> **<author>** (<date>): <comment, replies after it in order>

**Current code** (lines <start>–<end>): <fenced code block with the language>

**Owner:** <specialist or syn> · **Class:** <class> · **Check:** <command or read-back>

**Proposed fix:** <one sentence>, then a fenced `diff` block
```

For an item from a review summary or the conversation, the header names the source
instead of a path when there is no location: `### <n> of <total> · review by
<author>` or `### <n> of <total> · conversation comment by <author>`.

Use a plain markdown heading with the full repo-relative path in code format. Do not
draw rules or banners with box-drawing or dash characters: chat clients wrap them
into broken lines. Never shorten the path to the bare filename.

**Always put the proposal in the turn's final message**, after any tool calls, and
then end the turn. Some hosts do not show text written before a tool call, but they
always show the final message.

---

**Plan-only.** If the user asked only how the comments would be addressed, show the Step 4B fix plan and stop. "Looks good" then approves the plan, not the edits: apply them only on a clear request, reading it as Step 4B item 4 says.

---

## Step 4B — Batch mode

1. Triage and propose every item (Step 3).
2. Send one message, as the final message of the turn:
   - a `## Fix plan` table: `# | location | owner | class | intended change`, plus
     the counts per class;
   - then every `actionable-clear` and `needs-judgment` item in full, using the item
     layout above, with the same detail as interactive mode;
   - then `discussion-only` and `skip-with-reason` items as one line each with the
     reason;
   - ending with the reply options: `approve`, `approve except 3, 5`, `skip 3`,
     `3: <do it this way instead>`, `ask 4` (go through item 4 interactively first).
3. End the turn and wait for the reply.
4. Read the reply:
   - `approve` (or `y`, "looks good, go ahead") approves every actionable and
     needs-judgment item as proposed.
   - Amendments (`skip`, `except`, `<n>: …`) change only the items they name; the
     rest stay approved. Revise the record for the changed items.
   - `ask <n>` items are taken out of the batch and handled one by one with the
     Step 4I flow after the batch is applied.
   - If the reply is unclear or only asks a question, answer it and wait again.
     Do not apply anything until the reply clearly approves.
5. Apply the approved items (see "Applying fixes"), then handle any `ask <n>`
   items with the Step 4I flow, then go to Step 5.

---

## Step 4I — Interactive mode

Go through the items in order. For each one:

1. Triage and propose it (Step 3).
2. As the final message of the turn, show it in the item layout, ending with:
   `Reply y · n · edit: … · done · y all`. End the turn.
3. Read the reply:
   - **y** — queue it, then move on. Nothing is edited during the walk.
   - **edit: …** — revise the proposal, show it again and wait.
   - **n** / **skip** — "Skipping." Move on.
   - **done** / **q** — stop walking.
   - **y all** — queue this item and every remaining `actionable-clear` item as you
     propose it, without stopping. Still stop for `needs-judgment` items. List each
     item you queue as you go.
   - Anything unclear — ask; do not apply.

For a `discussion-only` item, say "This is a discussion point, not a change
request," show it, and move on without asking.

After each item: "Item \<n\>/\<total\> done."

After the walk (or `done`), apply the queued items (see "Applying fixes"), then go
to Step 5.

---

## Applying fixes

Apply only items the user's reply approved. That approval also covers running each
approved item's check. No further approval is asked for: the workers hold no gates,
cannot ask the user anything, and their edits inside their owned files run without a
permission prompt.

**Wording-only edits (`owner: syn`).** An item that changes only comments,
docstrings or documentation text (no logic) Syn applies itself with the `Edit`
tool, then `git diff -- <file>` and reads the change back. Spawning a worker for a
typo is not worth it. Make these edits **before** starting any fan-out: while a
worker lease is active, the hook denies the lead's writes to a worker's files. If a
wording item's file also has a worker item, fold the wording item into that
worker's slice instead of editing it yourself.

**Everything else goes to the owner's workers.**

1. **Make slices.** First list the files each approved item touches: the file
   itself, plus a test file only if the fix needs a test change. Then merge every
   item that shares any file with another into one slice (keep all their item
   numbers, e.g. `items 2+5`), across owners too, so no file appears in two slices
   or in two owners' fan-outs: the runtime refuses overlapping slices within one
   fan-out and does not check across fan-outs. If a merged slice's items have
   different owners, give it to an owner whose worker can edit every file in it (a
   slice with a notebook goes to data-scientist; backend-engineer and frontend-engineer
   workers refuse notebooks), and among those to the owner of the riskiest change.
   Slice id: `item-<n>` (or `item-2-5` for merged items). `paths`: the slice's
   files, project-root-relative (no absolute paths, no `..`). `acceptance`: the
   item's check; for a merged slice, join the runnable commands with ` && ` (one
   string) and list any read-back checks in the fix brief instead.
2. **Start one fan-out per owner** whose slices are that owner's slices. Shown for
   `backend-engineer`, owner of items 2 and 5 on one file:

{{fanout backend-engineer slices=item-2-5}}

   If `fanout_start` is refused because a gate from an earlier mode is pending or
   suspended, do not confirm, force-close or resume it yourself (this mode calls no
   gate tools): tell the user which gate is open and ask how to proceed.

3. Start every owner's fan-out first, then launch **all** workers in a single
   message, giving each its card plus this fix brief (fill the angle-bracket fields):

```
PR REVIEW FIX. The user approved these fixes in chat for PR #<number>.

**Item(s):** <item numbers>
**File(s):** <your owned paths>
**Reviewer comment(s):** <quoted, with author>
**Approved change:** <the approved diff, verbatim, including any edit the user asked for>
**Acceptance check:** <command and/or read-back of the changed lines> (approved by the user; run it)

Apply only this change with the file-editing tool (the notebook editing tool for
.ipynb). Do not exceed its scope. Do not request gates or ask for approval: the
user has already approved this change. Return verdict JSON with: APPROVED = applied
and the check passed; NEEDS REVISION = applied with a deviation or caveat (describe
it in summary); BLOCKED = not applied (technical disagreement, a file outside your
owned paths, or the check failing), with the reason in summary. Put the before/after
of each changed hunk and the check output in findings.
```

4. When the workers return, collect each lease with its own results.
5. **Verify each slice** yourself: `git diff -- <paths>` (the edit stayed within the
   approved change, no hallucinated imports, no dropped error handling), and re-run
   the check if the worker's output looks doubtful.
6. Map each verdict: `APPROVED` → applied; `NEEDS REVISION` → applied with a caveat
   (show it); `BLOCKED` → not applied. For a BLOCKED item, show the specialist's
   reasoning and ask in chat: retry with a revised fix, skip it, or apply the
   original anyway. Wait for the reply before doing anything with that item.

Do not commit, push, reply on GitHub or resolve threads. Leave the changes in the
working tree for the user.

---

## Step 5 — Session Summary

```
## PR review complete
```

> "Here's the summary:
> - **\<X\> fix(es) applied and checked** across \<files\>
> - **\<F\> not applied** (blocked by the specialist or failing their check)
> - **\<Y\> skipped**
> - **\<Z\> discussion-only**
>
> Modified files (who edited each):
> \<bullet list: file — specialist or Syn\>
>
> Run `git diff` to review the changes before you commit and push."

Then offer, in one line, to draft reply text for the addressed threads. Post replies
or resolve threads only if the user asks.

Write the full data from Step 2 to `.shards/pr-review-<number>.json` as
`{pr, threads, generalComments, reviews}`, annotating each thread with
`"addressed": true/false`, `"item"` (its item number, or null) and
`"checked": true/false` (whether its check passed), and emit it:

{{artifact.emit type=pr-review path=.shards/pr-review-<number>.json meta="title=PR #<number> pr=<number>"}}

---

## Behavioral Rules for PR Review Mode

- **Stay as Syn.** No persona transfer. Specialists act only as fix workers.
- **No gates.** Never call `gate_request` in this mode; approval is a chat reply.
  Workers never request gates or approvals either; the user's approval covers them.
- **Syn edits only wording.** Comment-, docstring- and doc-only edits are Syn's;
  every other edit is made by the owner specialist's worker.
- **Never apply a fix the user has not approved in chat.** In batch mode the plan
  approval covers the items it names; in interactive mode each item's own reply (or
  `y all`) covers it.
- **Show before asking.** Every approval request shows the comment, the current code
  and the diff it covers, in the turn's final message.
- **Gather before planning.** The plan covers code threads, review summaries and
  conversation comments together.
- **Be concise.** The reviewer's words speak for themselves; read the code, propose
  the fix, and wait.
- **Handle `gh` failures gracefully.** If a `gh` call fails mid-session, report the
  error and offer to retry or stop.
