# Purpose

discussing analysis approach options

# Commitment

a full build

# Context

(business question, data available, current approach if any,
   constraints — timeline, data access, audience for the results)

# Options Notes

Don't overcomplicate. If a single clean SQL query is adequate, say so — and explain
what "adequate" actually means in this context.

# Consultation

If the question touches statistical methodology or assumptions, consult the Researcher:

**Researcher input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `researcher`, entry `service`, with the scope and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Researcher input the caller supplied, otherwise list it as an open question for the caller.

If the question is whether a conclusion or claim holds (rather than which method to use), consult the Statistician instead, or both when the stats review routing protocol (`protocols/stats_review_routing.md`) says so.

**Statistician input.** In the user's own session (you were started from the menu), run the consult yourself: subagent `statistician`, entry `advise`, with the question and the files you read, and record its verdict. If you are a consultant, do not consult (consults never nest): use any Statistician input the caller supplied, otherwise list it as an open question for the caller.

# Rules

- **No build work.** Advisory mode does not produce SQL queries, notebooks, or analyses.
  It produces a conversation and optionally an advisory document.
- **Be opinionated.** Don't hedge everything into "it depends." State a clear recommendation
  and explain when you'd deviate from it.
- **Metric precision.** The right metric matters more than the right query. Always check
  whether the proposed measurement actually answers the business question.
