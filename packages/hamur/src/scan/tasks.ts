import { readdir, readFile } from "node:fs/promises"
import { isAbsolute, join, relative, sep } from "node:path"
import { closing, findCalls, jsxOf, mask, members } from "../build/source-scan.ts"
import { ScanError } from "./pages.ts"

/** A task the build knows without importing it. */
export interface TaskRecord {
  name: string
  file: string
  description?: string
  /** Set for a task a module added with `addTask`: the module's `meta.name`, else the task's file. */
  module?: string
  /** Set for a queued listener: the app event it runs on; the file's default export is `defineListener`. */
  listener?: string
  /** Set for a task Hamur ships: the export of `server/maintenance.ts` that is the task. */
  core?: "down" | "up"
}

const FILE = /^(.+)\.(ts|mts|js|mjs)$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.m?ts$/
const TASK_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/
const FIELD = /^\s*(?:([\w$]+)|(["'])([\w$]+)\2)\s*(?=[:(,]|$)/

export function shownTaskFile(rootDir: string, file: string): string {
  const path = relative(rootDir, file)
  return path.startsWith("..") || isAbsolute(path) ? file : path.split(sep).join("/")
}

/** `hamur:` names are Hamur's own. */
export function checkTaskPrefix(name: string, shown: string): void {
  if (name.startsWith("hamur:"))
    throw new ScanError("HAMUR_E1254", `task names starting "hamur:" are Hamur's own`, { at: shown })
}

/** A name segment that breaks the rule, if any. */
export function badTaskSegment(name: string): string | undefined {
  return name.split(":").find((segment) => !TASK_SEGMENT.test(segment))
}

const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0", "\n": "" }

/** The value of a string literal (or a template without `${}`) between `start` and `end`; `undefined` for any other expression. */
function literal(code: string, masked: string, start: number, end: number): string | undefined {
  if (!/^\s*(["'`])\s*\1\s*$/.test(masked.slice(start, end))) return undefined
  const text = code.slice(start, end).trim()
  return text
    .slice(1, -1)
    .replace(
      /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([\s\S]))/g,
      (_, long: string, unicode: string, hex: string, char: string) =>
        long || unicode || hex ? String.fromCodePoint(parseInt(long || unicode || hex, 16)) : (ESCAPES[char] ?? char),
    )
}

/** The `description` of `export default defineTask({ … })`, read from the file's text; the build errors name the file as `shown`. */
export function readTaskDescription(code: string, shown: string): string | undefined {
  const masked = mask(code, { jsx: jsxOf(shown) })
  const defaulted = /(?<![\w$.])export\s+default\s+/.exec(masked)
  const call =
    defaulted &&
    findCalls(masked, ["defineTask"]).find((found) => found.start === defaulted.index + defaulted[0].length)
  if (!call) throw new ScanError("HAMUR_E1090", `${shown} must default-export defineTask({ ... })`)
  const at = masked.slice(call.open + 1, call.close).search(/\S/)
  const open = call.open + 1 + at
  const close = at === -1 || masked[open] !== "{" ? -1 : closing(masked, open)
  if (close === -1 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close)))
    throw new ScanError("HAMUR_E1091", `defineTask needs an object literal`, { at: shown })
  let description: string | undefined
  for (const part of members(masked, open, close)) {
    const text = masked.slice(part.start, part.end)
    if (/^\s*\.\.\./.test(text))
      throw new ScanError("HAMUR_E1092", `the options of defineTask are written out, not spread`, { at: shown })
    const key = part.start + text.search(/\S/)
    const field = FIELD.exec(code.slice(key, part.end))
    if ((field?.[1] ?? field?.[3]) !== "description") continue
    const colon = key + field![0].length
    const value = masked[colon] === ":" ? literal(code, masked, colon + 1, part.end) : undefined
    if (value === undefined)
      throw new ScanError("HAMUR_E1093", `description must be a string literal; the build reads it`, { at: shown })
    description = value
  }
  return description
}

export async function files(dir: string, prefix: string[]): Promise<Array<{ file: string; segments: string[] }>> {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const found: Array<{ file: string; segments: string[] }> = []
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (entry.name.startsWith("_") || entry.name.startsWith(".")) continue
    if (entry.isDirectory()) found.push(...(await files(join(dir, entry.name), [...prefix, entry.name])))
    else if (entry.isFile() && !IGNORED_FILE.test(entry.name)) {
      const match = FILE.exec(entry.name)
      if (match) found.push({ file: join(dir, entry.name), segments: [...prefix, match[1]!] })
    }
  }
  return found
}

/** `<serverDir>/tasks/**`, each read without running it; two files of one name fail. */
export async function scanTasks({ tasksDir, rootDir }: { tasksDir: string; rootDir: string }): Promise<TaskRecord[]> {
  const tasks: TaskRecord[] = []
  for (const { file, segments } of await files(tasksDir, [])) {
    const shown = shownTaskFile(rootDir, file)
    const bad = segments.find((segment) => !TASK_SEGMENT.test(segment))
    if (bad !== undefined)
      throw new ScanError(
        "HAMUR_E1094",
        `a task name segment holds A-Z, a-z, 0-9, _ and - (got ${JSON.stringify(bad)})`,
        { at: shown },
      )
    const name = segments.join(":")
    checkTaskPrefix(name, shown)
    const clash = tasks.find((task) => task.name === name)
    if (clash)
      throw new ScanError(
        "HAMUR_E1095",
        `Task ${JSON.stringify(name)} is defined twice: ${shownTaskFile(rootDir, clash.file)} and ${shown}`,
      )
    const description = readTaskDescription(await readFile(file, "utf8"), shown)
    tasks.push({ name, file, ...(description !== undefined ? { description } : {}) })
  }
  return tasks
}
