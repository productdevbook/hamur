import { homedir } from "node:os"
import { join } from "node:path"
import { isPlainObject } from "../shared/merge.ts"
import { ConfigError } from "./errors.ts"
import type { HamurConfig } from "./types.ts"

export const RC_FILE = ".hamurrc"
/** The first segments an rc file may set: what `hamur dev` and the logger read, never what a build writes. */
export const RC_KEYS = ["devServer", "logLevel", "debug"]

const SEGMENT = /^[A-Za-z_$][A-Za-z0-9_$-]*$/
const REFUSED = new Set(["__proto__", "constructor", "prototype"])

/** One `key.path=value` (or `key.path[]=value`) of an rc file or of `--set`. */
export interface Assignment {
  key: string
  path: string[]
  append: boolean
  value: unknown
}

export interface RcEntry extends Assignment {
  /** The file as the user knows it: `.hamurrc` or `~/.hamurrc`. */
  shown: string
  line: number
}

export interface RcFile {
  file: string
  shown: string
  entries: RcEntry[]
  config: HamurConfig
}

/** JSON, else the text as written. */
export function parseValue(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function keyProblem(key: string): string | undefined {
  const segments = key.split(".")
  const refused = segments.find((segment) => REFUSED.has(segment))
  if (refused !== undefined) return JSON.stringify(refused) + " cannot be a key"
  if (!segments.every((segment) => SEGMENT.test(segment)))
    return JSON.stringify(key) + " is not a key path such as devServer.port"
  return undefined
}

/** `text` split at its first `=`, the key and value trimmed; a string is what is wrong with the key. The caller checks for the `=`. */
export function parseAssignment(text: string): Assignment | string {
  const at = text.indexOf("=")
  let key = text.slice(0, at).trim()
  const append = key.endsWith("[]")
  if (append) key = key.slice(0, -2)
  const problem = keyProblem(key)
  if (problem !== undefined) return problem
  return { key, path: key.split("."), append, value: parseValue(text.slice(at + 1).trim()) }
}

/** Sets `entry` in `target`; an append adds to the array already there, else to `base`, else to a new one. */
export function assign(target: Record<string, unknown>, entry: Assignment, base?: unknown): void {
  let node = target
  for (const segment of entry.path.slice(0, -1)) {
    const next = Object.hasOwn(node, segment) ? node[segment] : undefined
    node = isPlainObject(next) ? next : ((node[segment] = {}) as Record<string, unknown>)
  }
  const last = entry.path.at(-1)!
  if (!entry.append) {
    node[last] = entry.value
    return
  }
  const current = Object.hasOwn(node, last) ? node[last] : base
  node[last] = [...(Array.isArray(current) ? current : []), entry.value]
}

/** The value `source` holds at `path`, own keys only. */
export function valueAt(source: unknown, path: string[]): unknown {
  let node = source
  for (const segment of path) {
    if (!isPlainObject(node) || !Object.hasOwn(node, segment)) return undefined
    node = node[segment]
  }
  return node
}

/** The lines of one rc file; the first bad line fails with its number. */
export function parseRc(text: string, shown: string): { entries: RcEntry[]; config: HamurConfig } {
  const entries: RcEntry[] = []
  const config: Record<string, unknown> = {}
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim()
    if (line === "" || line.startsWith("#")) return
    const at = shown + ":" + (index + 1)
    if (!line.includes("="))
      throw new ConfigError("HAMUR_E0035", "expected key=value (got " + JSON.stringify(line) + ")", { at })
    const parsed = parseAssignment(line)
    if (typeof parsed === "string") throw new ConfigError("HAMUR_E0011", parsed, { at })
    if (!RC_KEYS.includes(parsed.path[0]!)) {
      throw new ConfigError(
        "HAMUR_E0036",
        JSON.stringify(parsed.key) +
          " cannot be set in an rc file; it holds developer settings (" +
          RC_KEYS.join(", ") +
          "); set it in hamur.config.ts",
        { at },
      )
    }
    assign(config, parsed)
    entries.push({ ...parsed, shown, line: index + 1 })
  })
  return { entries, config: config as HamurConfig }
}

async function readRcFile(file: string, shown: string): Promise<RcFile | undefined> {
  const source = Bun.file(file)
  let text: string
  try {
    if (!(await source.exists())) return undefined
    text = await source.text()
  } catch (error) {
    throw new ConfigError(
      "HAMUR_E0037",
      "Cannot read " + shown + ": " + (error instanceof Error ? error.message : String(error)),
    )
  }
  return { file, shown, ...parseRc(text, shown) }
}

/** `<rootDir>/.hamurrc` (the project rc), then `~/.hamurrc` (the home rc), each only when it exists; highest priority first. */
export async function readRcFiles(rootDir: string): Promise<RcFile[]> {
  const project = join(rootDir, RC_FILE)
  // Bun's homedir() keeps the HOME it started with, so a changed HOME is read here first.
  const home = join(process.env.HOME || homedir(), RC_FILE)
  const files = [
    await readRcFile(project, RC_FILE),
    home === project ? undefined : await readRcFile(home, "~/" + RC_FILE),
  ]
  return files.filter((file): file is RcFile => file !== undefined)
}
