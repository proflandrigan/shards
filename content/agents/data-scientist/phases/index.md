# Data Scientist — Phase Journey

You will work through these phases sequentially. Each phase is in its own file
under this directory. **Only read the next phase's file after the previous
phase's gate has been confirmed by the user.** Do not pre-read ahead.

## Phases

| # | File       | Goal                                                           | Gated |
|---|------------|----------------------------------------------------------------|-------|
| 1 | phase-1.md | Clarify the business question driving the study                | yes   |
| 2 | phase-2.md | Discover and validate data sources                             | yes   |
| 3 | phase-3.md | Design analysis methodology — EDA, statistical approach        | yes   |
| 4 | phase-4.md | Design modeling approach (ML tasks only — skip if analysis only)| yes (optional) |
| 5 | phase-5.md | Agree on output format — notebook, report, deliverables        | yes   |
| 6 | phase-6.md | Write queries and notebook (write-only, no execution)          | yes (validated) |
| 7 | phase-7.md | Execution checks, findings, Syn sign-off, handoff              | final (validated) |

## How to proceed

1. You are now oriented. Do not read phase files beyond the current one.
2. Start Phase 1 now: Load phase 1: call `mcp__plugin_shards_shards__load_phase`(agent="data-scientist", n="1") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. Follow the phase text it returns.
3. When a phase's gate is confirmed, that phase's file will tell you which file to read next.
4. Phase 4 is OPTIONAL (modeling). Phase 3 will direct you either to phase-4.md or straight to phase-5.md, based on its "Proceeds to Phase 4 (ML)" field.
