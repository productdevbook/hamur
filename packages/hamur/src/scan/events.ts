import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { jsxOf, members } from "../build/source-scan.ts"
import { suggest } from "../shared/suggest.ts"
import { defaultCall, memberKey } from "./default-call.ts"
import { ScanError } from "./pages.ts"
import { files, shownTaskFile } from "./tasks.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** An `events.ts` of the app or a layer, or a module's `addAppEvents` file, and the event names it declares. */
export interface AppEventsFile {
  file: string
  names: string[]
  /** The `meta.name` of the module that added the file. */
  module?: string
}

/** A file of `server/listeners/**` the build knows without importing it. */
export interface ListenerRecord {
  name: string
  file: string
  on: string
  queue: boolean
}

export interface AppEventsScan {
  files: AppEventsFile[]
  listeners: ListenerRecord[]
}

export const EVENTS_FILES = ["events.ts", "events.mts", "events.js", "events.mjs"]
const EVENT_NAME = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)*$/
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/
const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0", "\n": "" }

function unescape(text: string): string {
  return text.replace(
    /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([\s\S]))/g,
    (_, long: string, unicode: string, hex: string, char: string) =>
      long || unicode || hex ? String.fromCodePoint(parseInt(long || unicode || hex, 16)) : (ESCAPES[char] ?? char),
  )
}

export function stringLiteral(code: string, masked: string, start: number, end: number): string | undefined {
  if (!/^\s*(["'`])\s*\1\s*$/.test(masked.slice(start, end))) return undefined
  const text = code.slice(start, end).trim()
  if (text.startsWith("`") && text.includes("${")) return undefined
  return unescape(text.slice(1, -1))
}

/** The keys of `export default defineAppEvents({ … })`, read from the file's text. */
export function readEventNames(code: string, shown: string): string[] {
  const object = defaultCall(code, "defineAppEvents", jsxOf(shown))
  if (!object) throw new ScanError("HAMUR_E1248", diagnostic("HAMUR_E1248", { file: shown }))
  const { masked, open, close } = object
  const names: string[] = []
  for (const part of members(masked, open, close)) {
    const key = memberKey(code, masked, part)
    if (!key) throw new ScanError("HAMUR_E1249", diagnostic("HAMUR_E1249", {}), { at: shown })
    const { name } = key
    if (!EVENT_NAME.test(name))
      throw new ScanError("HAMUR_E1250", diagnostic("HAMUR_E1250", { name: JSON.stringify(name) }), { at: shown })
    if (!names.includes(name)) names.push(name)
  }
  return names
}

/** `on` and `queue` of `export default defineListener({ … })`, read from the file's text. */
export function readListener(code: string, shown: string): { on: string; queue: boolean } {
  const object = defaultCall(code, "defineListener", jsxOf(shown))
  if (!object) throw new ScanError("HAMUR_E1253", diagnostic("HAMUR_E1253", { file: shown }))
  const { masked, open, close } = object
  let on: string | undefined
  let queue = false
  for (const part of members(masked, open, close)) {
    const text = masked.slice(part.start, part.end)
    if (/^\s*\.\.\./.test(text))
      throw new ScanError("HAMUR_E1253", diagnostic("HAMUR_E1253", { file: shown }), { at: shown })
    const { name, after: colon } = memberKey(code, masked, part) ?? { name: undefined, after: part.end }
    if (name !== "on" && name !== "queue") continue
    if (masked[colon] !== ":") {
      throw new ScanError(
        "HAMUR_E1252",
        diagnostic("HAMUR_E1252", { name, form: name === "on" ? "a string literal" : "true or false" }),
        { at: shown },
      )
    }
    if (name === "on") on = stringLiteral(code, masked, colon + 1, part.end)
    else {
      const value = text.slice(colon + 1 - part.start).trim()
      if (value !== "true" && value !== "false")
        throw new ScanError("HAMUR_E1252", diagnostic("HAMUR_E1252", { name: "queue", form: "true or false" }), {
          at: shown,
        })
      queue = value === "true"
    }
  }
  if (on === undefined)
    throw new ScanError("HAMUR_E1252", diagnostic("HAMUR_E1252", { name: "on", form: "a string literal" }), {
      at: shown,
    })
  return { on, queue }
}

/**
 * Each `server/events.ts` of the app and its layers, then the modules' `addAppEvents` files, and `server/listeners/**`, read without
 * running them; a listener of the app wins over a layer's of one name. A name a module's file declares is declared by no other file.
 */
export async function scanAppEvents({
  serverDirs,
  rootDir,
  modules = [],
}: {
  serverDirs: readonly string[]
  rootDir: string
  modules?: ReadonlyArray<{ file: string; module: string }>
}): Promise<AppEventsScan> {
  const eventFiles: AppEventsFile[] = []
  const known = new Set<string>()
  for (const dir of serverDirs) {
    for (const name of EVENTS_FILES) {
      const file = join(dir, name)
      let code: string
      try {
        code = await readFile(file, "utf8")
      } catch {
        continue
      }
      const names = readEventNames(code, shownTaskFile(rootDir, file))
      eventFiles.push({ file, names })
      for (const event of names) known.add(event)
      break
    }
  }
  for (const { file, module } of modules) {
    let code: string
    try {
      code = await readFile(file, "utf8")
    } catch {
      throw new ScanError("HAMUR_E1489", diagnostic("HAMUR_E1489", {}), { at: file })
    }
    const shown = shownTaskFile(rootDir, file)
    const names = readEventNames(code, shown)
    for (const name of names) {
      const other = eventFiles.find((declared) => declared.names.includes(name))
      if (!other) continue
      const otherShown = shownTaskFile(rootDir, other.file)
      const [at, owner, ownerFile] =
        other.module === undefined ? [otherShown, module, shown] : [shown, other.module, otherShown]
      throw new ScanError(
        "HAMUR_E1490",
        diagnostic("HAMUR_E1490", { name: JSON.stringify(name), module: JSON.stringify(owner), file: ownerFile }),
        { at },
      )
    }
    eventFiles.push({ file, names, module })
    for (const event of names) known.add(event)
  }
  const listeners: ListenerRecord[] = []
  for (const dir of serverDirs) {
    for (const { file, segments } of await files(join(dir, "listeners"), [])) {
      const shown = shownTaskFile(rootDir, file)
      const bad = segments.find((segment) => !SEGMENT.test(segment))
      if (bad !== undefined)
        throw new ScanError("HAMUR_E1094", diagnostic("HAMUR_E1094", { bad: JSON.stringify(bad) }), { at: shown })
      const name = segments.join(":")
      if (listeners.some((listener) => listener.name === name)) continue
      const { on, queue } = readListener(await readFile(file, "utf8"), shown)
      if (!known.has(on)) {
        const hint = suggest(on, [...known])
        throw new ScanError(
          "HAMUR_E1251",
          diagnostic("HAMUR_E1251", {
            name: JSON.stringify(on),
            hint: hint ? ` (did you mean ${JSON.stringify(hint)}?)` : "",
          }),
          { at: shown },
        )
      }
      listeners.push({ name, file, on, queue })
    }
  }
  return { files: eventFiles, listeners }
}
