# Experiment Versioning

This protocol detects how a project is versioned (dvc, git or none) and defines versioned experiment checkpoints. The iterate mode (`[IT]`, typed `[EX]` or `[AR]`, on ML Engineer, AI Engineer, Data Scientist, Applied ML Scientist and Deep Learning Engineer) uses only the detection step and takes no checkpoints: when the runtime runs the loop it journals every iteration on its research ref, and the record-only path (no runtime) keeps per-iteration snapshots under `experiments/snapshots/`. See [Autonomous Research](autonomous-research.md).

## Detection

Once during setup the specialist picks a versioning mode and tells you which:

1. **dvc**: `dvc version` succeeds and `.dvc/` exists at the repository root.
2. **git**: otherwise, if the directory is inside a git work tree.
3. **none**: neither is available. Results are tracked in markdown and JSON only.

If uncommitted changes exist outside the experiment directory, the specialist warns you. Checkpoints commit experiment files only.

## Checkpoints

After each experiment's results are written (and before the reviewer is consulted), the specialist stages `experiments/` plus any files it changed, commits with `experiment: <N> <name> - <metric> delta: <delta>`, and creates an annotated tag `exp/<project_name>/<N>-<name>` carrying the metrics. In dvc mode, large artifacts are added with `dvc add` first and `dvc push` is attempted afterwards (skipped with a note if no remote exists). In none mode the step is skipped silently.

If a git or dvc command fails, the specialist warns, records the failure in the experiment file and in `results.json`, and continues the loop without retrying. A failed checkpoint never stops the run.

## Artifacts

| File | Purpose |
|---|---|
| `experiments/results.json` | Top-level `versioningMode`, and per experiment a `checkpoint` object with `type`, `tag` and `commit`. |
| `experiments/experiment_<N>_<name>.md` | The per-experiment result file. |
| `experiments/research_summary.md` | Phase 3 summary. With versioning on it ends with a Versioning section: mode, checkpoints created, failures, tag prefix, and the commands to restore (file-level: `git checkout exp/<project_name>/<N>-<name> -- <paths>`) or list tags. |

## Parallel branches

When DIVERGE branches or AR fan-out run in parallel they share one repository, so each branch picks a git strategy at spawn time: `branch-dir` (its own folder and no git operations, the default), `worktree` (its own git worktree, only if you opt in), or `no-vcs`. See [DIVERGE](diverge.md).

## Attended versus unattended iterate

| | Attended (`[EX]`) | Unattended (`[AR]`) |
|---|---|---|
| Planning | Human-planned (you approve the iterations at Phase 1) | Specialist adapts hypotheses |
| Stop condition | Plan complete, or first to reach the target | Budget or convergence |
| Decision-making | Runtime keeps or reverts; blocking decisions wait for you | Runtime keeps or reverts; human decisions deferred to Phase 3 |
| Steering | `research_brief.md` | `research_brief.md` |

## Relation to build evidence

Experiment checkpoints log results. Task evidence logs the build (see [Incremental Testing](incremental-testing.md)). In the iterate mode the runtime's journal (or the record-only snapshots) takes the place of checkpoints.

## See also

- [Autonomous Research](autonomous-research.md)
- [DIVERGE](diverge.md)
- Source: `core/protocols/experiment_versioning.md`
