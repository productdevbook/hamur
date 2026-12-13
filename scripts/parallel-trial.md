# parallel-trial

Measures how often agents working at the same time on this repository collide. Ten agents each build one small feature in
a git worktree of their own, all from one base commit; the script then merges their branches in order and prints, per
branch, the files it touched and whether its merge conflicted and on which files, with the wall time of the agents.

The ten features are the `FEATURES` list in `parallel-trial.ts`: five on `examples/todo-db` (two server functions, a
page, a migration, the layout) and five on `packages/hamur` (a config key, a request step, a navigator part, a
diagnostic, a preset fact). Each prompt says what to build, not which file to change, so the same list runs on any commit.
The figures are information; the trial sets no target.

## Run

```sh
bun scripts/parallel-trial.ts --dry-run                # print the plan, run nothing
bun scripts/parallel-trial.ts --base <commit>          # run the trial on <commit>
bun scripts/parallel-trial.ts --base <commit> --keep   # keep the worktrees and branches to read them
```

| Flag        | Default                                        | What                                                       |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------- |
| `--base`    | `HEAD`                                         | the commit every worktree starts from                      |
| `--agent`   | `claude -p "$1" --permission-mode acceptEdits` | a shell command run in each worktree; `$1` is the prompt   |
| `--dry-run` |                                                | print the worktrees, branches, prompts and the merge order |
| `--keep`    |                                                | leave the worktrees and branches in place at the end       |

## What it does

1. Adds ten worktrees under a new temporary directory, on branches `trial/<base>-<run>/<feature>`, and runs
   `bun install --frozen-lockfile` in each.
2. Starts the ten agents at once, each in its worktree with its prompt, and logs each one's output to
   `logs/<feature>.out` and `.err` in that directory. When an agent ends with changes it did not commit, the script commits
   them on its branch.
3. Adds an eleventh worktree on `trial/<base>-<run>/merged` at the base and merges the branches into it with
   `git merge --no-ff`, in the order of the list. A merge that conflicts is aborted and named; the next one goes on.
4. Prints a Markdown table, one row per branch, and the wall time from the start of the agents to the end of the last one.
5. Removes the worktrees and the branches unless `--keep`; the logs stay. It never pushes.

An agent that exits with an error makes the script exit 1 after the table.
