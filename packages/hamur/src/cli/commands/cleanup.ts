import type { Stats } from "node:fs"
import { lstat, readdir, realpath, rmdir, stat, unlink } from "node:fs/promises"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { configFileOf, loadConfig } from "../../config/load.ts"
import { liveDevLock } from "../../dev/lock.ts"
import { buildLogger } from "../../log/index.ts"
import { CliError, defineCommand } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const DEFAULTS = [".hamur", ".output", "node_modules/.cache/hamur"]
const DEFAULT_KEPT = ["app", "server", "public"]

const posix = (path: string): string => path.split(sep).join("/")
const isInside = (root: string, path: string): boolean => {
  const inside = relative(root, path)
  return inside !== "" && inside !== ".." && !inside.startsWith(".." + sep) && !isAbsolute(inside)
}

const missing = (error: unknown): boolean => (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT"
const ignoreMissing = (error: unknown): undefined => {
  if (missing(error)) return undefined
  throw error
}

/**
 * Removes `path` and everything below it; a symbolic link is removed as a link and never followed. `expected` is the `lstat` of
 * `path` taken when it was checked: a directory whose device or inode differs when the walk reaches it stops the removal.
 */
export async function removeTree(path: string, expected?: Stats): Promise<void> {
  const stats = await lstat(path).catch(ignoreMissing)
  if (!stats) return
  if (expected && (stats.dev !== expected.dev || stats.ino !== expected.ino))
    throw new CliError("HAMUR_E0185", diagnostic("HAMUR_E0185", { path }))
  if (!stats.isDirectory()) {
    await unlink(path).catch(ignoreMissing)
    return
  }
  for (const name of (await readdir(path).catch(ignoreMissing)) ?? []) {
    const child = join(path, name)
    const childStats = await lstat(child).catch(ignoreMissing)
    if (!childStats) continue
    if (childStats.isDirectory()) await removeTree(child, childStats)
    else await unlink(child).catch(ignoreMissing)
  }
  await rmdir(path).catch(ignoreMissing)
}

export const cleanup = defineCommand({
  name: "cleanup",
  summary: "Remove the build, output and cache directories",
  usage: "hamur cleanup [root] [--dry-run] [--debug]",
  positional: "root",
  loadsConfig: true,
  options: { "dry-run": { type: "boolean" }, debug: { type: "boolean" } },
  async run({ root, values, config: flags, out }) {
    const given = resolve(root)
    if (!(await stat(given).catch(() => undefined))?.isDirectory())
      throw new CliError("HAMUR_E0016", diagnostic("HAMUR_E0016", { rootDir: given }))
    let rootDir = given
    let dirs: string[]
    let kept: string[]
    try {
      const config = await loadConfig({ rootDir: given, ...flags })
      rootDir = config.rootDir
      dirs = [config.buildDir, config.outputDir, config.cacheDir]
      kept = [config.srcDir, config.serverDir, config.publicDir]
    } catch (error) {
      if (flags.configFile !== undefined || flags.set?.length) throw error
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W0198",
          diagnostic("HAMUR_W0198", { error: error instanceof Error ? error.message : String(error) }),
        ),
      )
      dirs = DEFAULTS.map((dir) => join(given, dir))
      kept = DEFAULT_KEPT.map((dir) => join(given, dir))
    }
    const realRoot = await realpath(rootDir).catch(() => undefined)
    if (!realRoot) throw new CliError("HAMUR_E0016", diagnostic("HAMUR_E0016", { rootDir }))
    const configFile = await configFileOf(given, flags.configFile).catch(() => undefined)
    kept.push(
      ...(configFile ? [configFile] : []),
      join(rootDir, "package.json"),
      join(rootDir, "node_modules"),
      join(rootDir, ".git"),
    )
    const shown = (path: string) => posix(relative(rootDir, path))

    const buildDir = dirs[0]!
    const running = await liveDevLock(buildDir)
    if (running)
      throw new CliError(
        "HAMUR_E0186",
        diagnostic("HAMUR_E0186", {
          dir: shown(buildDir),
          reason: `hamur dev runs there (pid ${running.pid}); run hamur dev stop`,
        }),
      )
    const found: Array<{ dir: string; stats: Stats }> = []
    for (const dir of new Set(dirs)) {
      if (dir === rootDir)
        throw new CliError("HAMUR_E0186", diagnostic("HAMUR_E0186", { dir, reason: "it is the root directory" }))
      if (!isInside(rootDir, dir))
        throw new CliError("HAMUR_E0186", diagnostic("HAMUR_E0186", { dir, reason: `it is outside ${rootDir}` }))
      const holds = kept.find((path) => path === dir || isInside(dir, path))
      if (holds)
        throw new CliError(
          "HAMUR_E0186",
          diagnostic("HAMUR_E0186", { dir: shown(dir), reason: `it holds ${shown(holds)}` }),
        )
      const stats = await lstat(dir).catch(ignoreMissing)
      if (!stats) continue
      if (stats.isSymbolicLink())
        throw new CliError(
          "HAMUR_E0186",
          diagnostic("HAMUR_E0186", { dir: shown(dir), reason: "it is a symbolic link" }),
        )
      const real = await realpath(dir).catch(ignoreMissing)
      if (!real) continue
      if (!isInside(realRoot, real))
        throw new CliError(
          "HAMUR_E0186",
          diagnostic("HAMUR_E0186", { dir: shown(dir), reason: `it is outside ${rootDir}` }),
        )
      found.push({ dir, stats })
    }
    const removed = found.filter(({ dir }) => !found.some((other) => isInside(other.dir, dir)))
    if (!removed.length) {
      out.line("Nothing to clean")
      return 0
    }
    const dryRun = values["dry-run"] === true
    for (const { dir, stats } of removed) {
      if (!dryRun) await removeTree(dir, stats)
      out.line((dryRun ? "Would remove " : "Removed ") + shown(dir))
    }
    return 0
  },
})
