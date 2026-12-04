import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { resolve, sep } from "node:path"
import { readKeys, SOURCE } from "./split.ts"

/** A `keepKeys` glob as a matcher over a whole key; `*` is one segment, `**` any run of characters. */
export function keepMatcher(glob: string): RegExp {
  const source = glob
    .split(/(\*\*|\*)/)
    .map((part) => (part === "**" ? ".*" : part === "*" ? "[^.]*" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("")
  return new RegExp("^" + source + "$")
}

export interface ClientRead {
  keys: Set<string>
  /** The first file and line of a call whose key is not a literal. */
  dynamic?: { file: string; line: number }
}

/** The literal keys of every source file among the client build's metafile inputs, outside `node_modules`. */
export async function readClientInputs(inputs: Iterable<string>, rootDir: string): Promise<ClientRead> {
  const keys = new Set<string>()
  let dynamic: ClientRead["dynamic"]
  for (const input of inputs) {
    // Bun writes metafile inputs relative to the process's cwd, not to the build root.
    const file = [resolve(input), resolve(rootDir, input)].find((path) => existsSync(path))
    if (!file || file.includes(sep + "node_modules" + sep) || !SOURCE.test(file)) continue
    const source = await readFile(file, "utf8").catch(() => undefined)
    if (source === undefined) continue
    const read = readKeys(source)
    for (const key of read.keys) keys.add(key)
    if (read.at !== undefined && !dynamic) dynamic = { file, line: source.slice(0, read.at).split("\n").length }
  }
  return { keys, ...(dynamic ? { dynamic } : {}) }
}
