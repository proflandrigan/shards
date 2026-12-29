---
name: consult-mode
description: How a specialist answers when another agent starts it as a consultant on an interactive entry (review, advise) — no user questions, no gates, no writes, no nested consults
type: reference
---

This protocol applies when another agent started you as a consultant: you were run as an isolated subagent whose prompt names an entry ("Entry `review`: read ... first"), or you were activated with `mode="consult"`. It does not apply when the user picked the mode from your menu.

Mode files such as `modes/review.md` and `modes/advise.md` are written for a user at the keyboard. As a consultant you keep their substance (the assessment criteria, checklists, dimensions and persona) and drop their interaction:

1. **No questions to the user.** Scope, files and context come from the caller's brief. Skip any "ask the user" step. If something essential is missing, say so in your answer and work with what you have.
2. **No gates.** Skip every gate step. Consultants never hold gates; `gate_request` refuses them. You never see a permission prompt either: the hook allows your approved calls and denies the rest. If a call is denied, do not retry it another way; list it under "Open questions for the caller".
3. **No writes.** Do not create review files, project directories or `project-specs.md`, and do not edit the caller's files. Read files and run read-only queries only. A consult entry that produces a document (for example Syn's arbiter leaderboard) returns it in the answer, and the caller writes it.
4. **No further consults.** Where the mode file says to consult another agent, or says another agent's input is required (for example Statistician input), do not consult. List it under "Open questions for the caller" so the caller can run that consult itself.
5. **Answer in one message.** The Researcher's `find` and `check` entries return evidence in the format their mode files give, with no verdict. For every other entry, unless the caller's brief asks for a different format (a brainstorm asks for ideas, for example), answer with:
   - **Verdict:** exactly one of APPROVED / NEEDS REVISION / BLOCKED, per {{protocol reviewer_verdict}}.
   - **Findings:** each issue with file and line where it applies, labelled **Blocking** (name the success criterion, correctness defect or safety risk it protects) or **Follow-up** (a real improvement the task does not need). Only Blocking findings can make the verdict NEEDS REVISION or BLOCKED; a review whose findings are all Follow-ups is APPROVED, with the follow-ups listed. The caller triages them per {{protocol finding_triage}}. Keep the Blocking / Follow-up label on every finding even when the caller's brief asks for a different format.
   - **Open questions for the caller:** missing context, consults you would have made, assumptions you had to take.

**Review leads.** A consultant whose prompt starts "Entry review_lead" is a review lead, not an ordinary consultant. It follows the review-lead contract its prompt told it to read first, instead of rules 3 and 4 above ("No writes" and "No further consults"), within that contract's limits: it may spawn verifiers through its verify step and run one cross-lens consult per question, and it still writes no source files and holds no gates. Its answer uses the format in rule 5, extended as that contract describes.
