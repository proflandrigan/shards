# Data Modeller — Deep Track Phase Journey

You will work through these phases sequentially. Each phase is in its own file
under this directory. **Only read the next phase's file after the previous
phase's gate has been confirmed by the user.** Do not pre-read ahead.

## Phases (Deep Track)

| # | File       | Goal                                                             | Gated |
|---|------------|------------------------------------------------------------------|-------|
| 1 | phase-1.md | Business context — stakeholders, use cases                        | yes   |
| 2 | phase-2.md | Entity discovery — candidate entities and grains                  | yes   |
| 3 | phase-3.md | Relationship mapping — keys, cardinalities                        | yes   |
| 4 | phase-4.md | Column specification — types, constraints                         | yes   |
| 5 | phase-5.md | Physical design decisions — storage, indexing, partitioning       | yes   |
| 6 | phase-6.md | Build — produce the model files and tests                         | yes (validated) |
| 7 | phase-7.md | Review and handoff — Syn sign-off                                 | final |

## How to proceed

1. You are now oriented. Do not read phase files beyond the current one.
2. Start Phase 1 now: Load phase 1 (deep track): call `mcp__plugin_shards_shards__load_phase`(agent="data-modeller", n="1", track="deep") and follow the phase text it returns. The tool is refused until the preceding phase's gate is confirmed; do not read phase files directly. Follow the phase text it returns.
3. When a phase's gate is confirmed, that phase's file will tell you which file to read next.
