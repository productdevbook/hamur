import { statSync } from "node:fs"
import { dirname, relative, sep } from "node:path"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import { IGNORED, isInside } from "./watch.ts"

/** An `addWatchDir` call: `dir` is absolute; without `files` every file below it counts. */
export interface WatchDir {
  dir: string
  files?: string[]
}

/** The `addWatchDir` directories together: which files below them count, and which folders can hold one. */
export interface NamedDirs {
  /** Absolute, each once. */
  readonly dirs: string[]
  counts(file: string): boolean
  enters(dir: string): boolean
}

const DOTTED = /(^|[{,])\./

const balanced = (segment: string): boolean =>
  !segment.includes("\\") && segment.split("{").length === segment.split("}").length

/** Whether a file that `pattern` matches can lie below the folder `path`; true when the pattern does not tell. `*` enters no dot folder. */
export function mayHold(pattern: string, path: string): boolean {
  const parts = pattern.split("/")
  const folders = path.split("/")
  for (const [index, folder] of folders.entries()) {
    const part = parts[index]
    const plain = folders.slice(index).every((name) => !name.startsWith("."))
    if (part === undefined || index === parts.length - 1) return part === "**" && plain
    if (part.includes("**") || !balanced(part)) return plain || parts.slice(index, -1).some((rest) => DOTTED.test(rest))
    if (folder.startsWith(".") && !DOTTED.test(part)) return false
    if (!new Bun.Glob(part).match(folder)) return false
  }
  return true
}

/** `generated` are the output, build and cache directories: none is entered, unless the named directory itself lies in it. */
export function namedDirs(entries: readonly WatchDir[], generated: readonly string[]): NamedDirs {
  const rules = entries.map(({ dir, files = [] }) => {
    const patterns = files.map((pattern) => pattern.replace(/^(!?)(?:\.\/)+/, "$1"))
    const only = patterns.filter((pattern) => !pattern.startsWith("!"))
    const globs = only.map((pattern) => new Bun.Glob(pattern))
    const without = patterns
      .filter((pattern) => pattern.startsWith("!"))
      .map((pattern) => new Bun.Glob(pattern.slice(1)))
    const closed = generated.filter((path) => !isInside(dir, path))
    const enters = (path: string): boolean => {
      if (!isInside(path, dir) || closed.some((other) => isInside(path, other))) return false
      const folder = relative(dir, path).split(sep).join("/")
      if (folder === "") return true
      if (folder.split("/").some((name) => IGNORED.has(name))) return false
      return !only.length || only.some((pattern) => mayHold(pattern, folder))
    }
    const matches = (path: string): boolean => {
      const name = relative(dir, path).split(sep).join("/")
      return (!globs.length || globs.some((glob) => glob.match(name))) && !without.some((glob) => glob.match(name))
    }
    return { dir, enters, matches }
  })
  return {
    dirs: [...new Set(entries.map(({ dir }) => dir))],
    enters: (dir) => rules.some((rule) => rule.enters(dir)),
    counts: (file) => rules.some((rule) => rule.enters(dirname(file)) && rule.matches(file)),
  }
}

/** Warns of each named directory that does not exist; none for one that `watched` says lies in the app. */
export function warnMissing(named: NamedDirs, rootDir: string, watched: (dir: string) => boolean): void {
  for (const dir of named.dirs)
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory() && !watched(dir))
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W1492", diagnostic("HAMUR_W1492", { dir: slashPath(relative(rootDir, dir)) })),
      )
}

/** Warns once of each folder the user may not read, and once of any other reason a watch did not open. */
export function unreadWarner(rootDir: string): (dir: string, code: string) => void {
  const told = new Set<string>()
  return (dir, code) => {
    const key = code === "EACCES" || code === "EPERM" ? dir : code
    if (told.has(key)) return
    told.add(key)
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W1493", diagnostic("HAMUR_W1493", { dir: slashPath(relative(rootDir, dir)) || ".", code })),
    )
  }
}
