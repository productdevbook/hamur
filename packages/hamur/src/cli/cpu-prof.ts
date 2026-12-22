import { mkdir, readdir, rm, stat } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import { buildLogger } from "../log/index.ts"

/** Set for the process that runs under `bun --cpu-prof`, so it does not run itself again; the CLI removes it once read. */
export const CPU_PROF_ENV = "HAMUR_CPU_PROF"

/** Where the profiles go and whether the markdown form is written too. */
export interface CpuProf {
  dir: string
  md: boolean
}

export function cpuProfOf(env: Record<string, string | undefined> = process.env): CpuProf | undefined {
  const value = env[CPU_PROF_ENV]
  if (!value) return undefined
  try {
    const parsed = JSON.parse(value) as Partial<CpuProf>
    return typeof parsed.dir === "string" ? { dir: parsed.dir, md: parsed.md === true } : undefined
  } catch {
    return undefined
  }
}

/** The runtime flags that profile a process: Bun's, or Node's, which has no markdown form. */
export function cpuProfArgs(prof: CpuProf | undefined, runtime: "bun" | "node" = "bun"): string[] {
  if (!prof) return []
  return ["--cpu-prof", "--cpu-prof-dir", prof.dir, ...(prof.md && runtime === "bun" ? ["--cpu-prof-md"] : [])]
}

const PROFILE_FILE = /\.(?:cpuprofile|md)$/

const profiles = async (dir: string): Promise<string[]> =>
  (await readdir(dir).catch(() => [] as string[])).filter((name) => PROFILE_FILE.test(name))

/** Removes what process `pid`, started at `since`, wrote: Bun names a profile `CPU.<date>.<time>.<pid>.…`. */
export async function dropProfiles({ dir }: CpuProf, pid: number, since: number): Promise<void> {
  for (const name of await profiles(dir)) {
    const file = join(dir, name)
    // An earlier run's process may have had the same pid.
    if (name.split(".")[3] === String(pid) && (await stat(file)).mtimeMs >= since) await rm(file, { force: true })
  }
}

/**
 * Runs `hamur <argv>` again under `bun --cpu-prof` with `prof` in `CPU_PROF_ENV`, forwards SIGINT and SIGTERM to it, and logs
 * `Profile written: <path>` for every profile that appeared in `prof.dir` once it ended. Returns its exit code.
 */
export async function runProfiled(argv: string[], prof: CpuProf, rootDir: string): Promise<number> {
  await mkdir(prof.dir, { recursive: true })
  const before = new Set(await profiles(prof.dir))
  const child = Bun.spawn([process.execPath, ...cpuProfArgs(prof), process.argv[1]!, ...argv], {
    env: { ...process.env, [CPU_PROF_ENV]: JSON.stringify(prof) },
    stdio: ["inherit", "inherit", "inherit"],
  })
  const forward = (signal: NodeJS.Signals) => () => child.kill(signal)
  const onInt = forward("SIGINT")
  const onTerm = forward("SIGTERM")
  process.on("SIGINT", onInt)
  process.on("SIGTERM", onTerm)
  let code: number
  try {
    code = await child.exited
  } finally {
    process.off("SIGINT", onInt)
    process.off("SIGTERM", onTerm)
  }
  const added = (await profiles(prof.dir)).filter((name) => !before.has(name)).sort()
  for (const name of added)
    buildLogger("hamur").info("Profile written: " + relative(rootDir, join(prof.dir, name)).split(sep).join("/"))
  return code
}
