import { diagnostic, useLogger, writeAppKey } from "hamur/kit"

/** True when git ignores `.env` in `rootDir`, or when `rootDir` is not in a git work tree (exit 128) or git cannot run. */
function ignoredByGit(rootDir: string): boolean {
  try {
    return (
      Bun.spawnSync(["git", "check-ignore", "-q", ".env"], { cwd: rootDir, stdout: "ignore", stderr: "ignore" })
        .exitCode !== 1
    )
  } catch {
    return true
  }
}

/**
 * Under `hamur dev`, with no `HAMUR_KEY` in the environment or set to a value in `<rootDir>/.env`, writes one to
 * `.env` (in place of an empty `HAMUR_KEY=` line, else appended) and sets it in this process, so the dev handler and its SSR
 * workers (which inherit the environment) use it from this start on.
 */
export function ensureDevKey(rootDir: string): void {
  if (process.env.HAMUR_KEY) return
  const written = writeAppKey(rootDir)
  if (written.status === "present") return
  process.env.HAMUR_KEY = written.key
  const log = useLogger("auth")
  log.info("Wrote HAMUR_KEY to .env")
  if (!ignoredByGit(rootDir))
    log.warn(diagnostic("HAMUR_W5105", ".env holds HAMUR_KEY and is not ignored by git; add .env to .gitignore"))
}
