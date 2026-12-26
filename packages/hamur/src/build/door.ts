import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, isAbsolute, join, sep } from "node:path"
import { ScanError } from "../scan/pages.ts"
import { toServerRouteRecords } from "../scan/server.ts"
import {
  closing,
  findCalls,
  identifiers,
  jsxOf,
  mask,
  members,
  parseImports,
  type CallSite,
  type ImportBinding,
  type ImportStatement,
} from "./source-scan.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** What the code calls a handler's definition. */
export const DEFINE = "defineHandler"

/** One name a door exports, followed to its definition. */
export interface DoorEntry {
  /** The name in this door. */
  name: string
  /** The file holding the definition. */
  file: string
  /** The `const` of the definition. */
  local: string
  /** The name the definition's file exports it under. */
  exported: string
  /** The specifier of the door that owns it: `#server`, `#server/<name>`. */
  owner: string
  /** The name in the owner's door. */
  ownerName: string
}

export interface DoorReader {
  /** The specifier of the door being read; a re-export from another door keeps that door's. */
  owner: string
  /** `file` as messages name it. */
  shown(file: string): string
  /** The entries of `#server/<name>`, `undefined` when no layer or module has that name. */
  foreign(specifier: string): DoorEntry[] | undefined
  /** The file `specifier` of `door` loads: a virtual module has no directory to resolve from. */
  file(specifier: string, door: string): string
}

/** One entry of `handlerMiddleware`: the imported name and where it comes from. */
export interface MiddlewareRef {
  /** What the stub imports it from and the guard lets through. */
  file: string
  exported: string
}

/** One name of `exports`: what `.output/server/index.mjs` re-exports. */
export interface ServerExport {
  name: string
  /** The file the door imports it from, resolved. */
  file: string
  /** The name that file exports it under. */
  exported: string
  /** The build read its declaration, `class … extends DurableObject` of `cloudflare:workers`. */
  durable: boolean
}

/** What the build reads of `export default defineServer(…)`. */
export interface ServerRoot {
  /** One item per `middleware` entry; `route` when it is written as `{ route, handler }`. */
  middleware: Array<{ route?: string }>
  handlerMiddleware: MiddlewareRef[]
  exports: ServerExport[]
  /** The length of the `plugins` array literal; `undefined` when `plugins` is written any other way, so the count is unknown. */
  plugins: number | undefined
  /** The file of each `plugins` item, from the import its first identifier comes from, else the door; empty when `plugins` is not an array literal. */
  pluginFiles: string[]
  /** The source of the door's `#hamur/server-root` module. */
  text: string
}

type Definition = Omit<DoorEntry, "name" | "ownerName" | "owner"> & Partial<Pick<DoorEntry, "owner" | "ownerName">>

interface ExportedName {
  exported: string
  local: string
  from?: string
}

interface Star {
  specifier: string
  namespace?: string
}

interface ParsedModule {
  code: string
  masked: string
  named: ExportedName[]
  stars: Star[]
  /** Top-level `const <name> = defineHandler(…)`. */
  definitions: Set<string>
  /** Top-level `class <name> extends <base>`: name → base. */
  classes: Map<string, string>
  /** Runtime exports that are declarations and not definitions, with whether they are a `default`. */
  declared: string[]
  defaultAt: number
  /** Spans of the statements read above, for the check of the door file. */
  spans: Array<{ start: number; end: number }>
}

const FOREIGN = /^#server\/[^/]+$/
const q = JSON.stringify

const notDefined = (shown: string, name: string, local = name) =>
  new ScanError("HAMUR_E1147", diagnostic("HAMUR_E1147", { name, define: DEFINE, local }), { at: shown })

function topLevel(masked: string): boolean[] {
  const flags: boolean[] = []
  let depth = 0
  for (let i = 0; i < masked.length; i++) {
    const char = masked[i]
    if (char === ")" || char === "]" || char === "}") depth--
    flags.push(depth === 0)
    if (char === "(" || char === "[" || char === "{") depth++
  }
  return flags
}

function fromClause(code: string, masked: string, at: number): { specifier: string; end: number } | undefined {
  const found = /^\s*from\s*(["'])/.exec(masked.slice(at))
  if (!found) return undefined
  const open = at + found[0].length
  const close = masked.indexOf(found[1]!, open)
  return { specifier: code.slice(open, close), end: close + 1 }
}

const withSemicolon = (masked: string, end: number) => end + (/^[ \t]*;/.exec(masked.slice(end))?.[0].length ?? 0)

/** Where a `type` or `interface` declaration ends: at a `;` or a newline of its own level, unless the next line goes on. */
function typeEnd(masked: string, start: number): number {
  let depth = 0
  for (let i = start; i < masked.length; i++) {
    const char = masked[i]
    if (char === "(" || char === "[" || char === "{" || char === "<") depth++
    else if (char === ")" || char === "]" || char === "}" || (char === ">" && masked[i - 1] !== "=")) depth--
    else if (depth === 0 && char === ";") return i + 1
    if (
      depth === 0 &&
      (char === "\n" || char === "}") &&
      !/^\s*[|&=]/.test(masked.slice(i + 1)) &&
      !/[=|&]\s*$/.test(masked.slice(start, i + (char === "}" ? 1 : 0)))
    )
      return i + 1
  }
  return masked.length
}

export function* handlerDeclarations(masked: string, level = topLevel(masked)) {
  const calls = findCalls(masked, [DEFINE])
  for (const match of masked.matchAll(/(?<![\w$.])(export\s+)?const\s+([\w$]+)\s*(?::[^=]+)?=\s*/g)) {
    if (!level[match.index]) continue
    const call = calls.find((found) => found.start === match.index + match[0].length)
    yield { name: match[2]!, exported: !!match[1], start: match.index, call }
  }
}

function parseModule(file: string): ParsedModule {
  const code = readFileSync(file, "utf8")
  const masked = mask(code, { jsx: jsxOf(file) })
  const level = topLevel(masked)
  const parsed: ParsedModule = {
    code,
    masked,
    named: [],
    stars: [],
    definitions: new Set(),
    classes: new Map(),
    declared: [],
    defaultAt: -1,
    spans: [],
  }

  for (const match of masked.matchAll(/(?<![\w$.])export\s+(type\s+)?\{/g)) {
    const open = match.index + match[0].length - 1
    const close = closing(masked, open)
    const from = fromClause(code, masked, close + 1)
    parsed.spans.push({ start: match.index, end: withSemicolon(masked, from?.end ?? close + 1) })
    if (match[1]) continue
    for (const part of masked.slice(open + 1, close).split(",")) {
      const item = part.trim()
      if (!item || /^type\s/.test(item)) continue
      const [local, exported] = item.split(/\s+as\s+/) as [string, string?]
      parsed.named.push({ exported: exported ?? local, local, ...(from ? { from: from.specifier } : {}) })
    }
  }

  for (const match of masked.matchAll(/(?<![\w$.])export\s*\*\s*(?:as\s+([\w$]+)\s*)?/g)) {
    const from = fromClause(code, masked, match.index + match[0].length)
    if (!from) continue
    parsed.spans.push({ start: match.index, end: withSemicolon(masked, from.end) })
    parsed.stars.push({ specifier: from.specifier, ...(match[1] ? { namespace: match[1] } : {}) })
  }

  for (const { name, exported, start, call } of handlerDeclarations(masked, level)) {
    if (call) {
      parsed.definitions.add(name)
      parsed.spans.push({ start, end: withSemicolon(masked, call.close + 1) })
      if (exported) parsed.named.push({ exported: name, local: name })
    } else if (exported) parsed.declared.push(name)
  }

  for (const match of masked.matchAll(
    /(?<![\w$.])export\s+(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?|class|let|var|enum)\s+([\w$]+)/g,
  ))
    parsed.declared.push(match[1]!)
  for (const match of masked.matchAll(/(?<![\w$.])class\s+([\w$]+)(?:\s*<[^{]*?>)?\s+extends\s+([\w$]+)/g))
    if (level[match.index]) parsed.classes.set(match[1]!, match[2]!)
  for (const match of masked.matchAll(
    /(?<![\w$.])(?:export\s+)?(?:declare\s+)?(?:type\s+[\w$]+[^=;\n]*=|interface\s+[\w$]+)/g,
  )) {
    if (level[match.index])
      parsed.spans.push({ start: match.index, end: typeEnd(masked, match.index + match[0].length) })
  }

  const defaulted = /(?<![\w$.])export\s+default(?![\w$])/.exec(masked)
  if (defaulted) parsed.defaultAt = defaulted.index
  return parsed
}

const cache = new WeakMap<DoorReader, Map<string, ParsedModule>>()

const searched = new WeakMap<DoorReader, Set<string>>()

/** The files `reader` has read, and the folders it looked a specifier up in, where a new file would change what the specifier resolves to. */
export function readFiles(reader: DoorReader): string[] {
  return [...(cache.get(reader)?.keys() ?? []), ...(searched.get(reader) ?? [])]
}

function moduleOf(reader: DoorReader, file: string): ParsedModule {
  let modules = cache.get(reader)
  if (!modules) cache.set(reader, (modules = new Map()))
  let parsed = modules.get(file)
  if (!parsed) modules.set(file, (parsed = parseModule(file)))
  return parsed
}

const RESOLVE_EXTENSIONS = [".tsx", ".jsx", ".mts", ".ts", ".mjs", ".js", ".cts", ".cjs", ".json"]

/** Bun's resolver keeps the entries it listed, so a file created later is missed; a relative path is looked up here, in Bun's order. */
export function pathFile(base: string): string | undefined {
  return [
    base,
    ...RESOLVE_EXTENSIONS.map((extension) => `${base}${extension}`),
    ...RESOLVE_EXTENSIONS.map((extension) => join(base, `index${extension}`)),
  ].find((path) => existsSync(path) && statSync(path).isFile())
}

const DRIVE = /^[A-Za-z]:[\\/]/

/** The path a door's specifier names: relative to `importer`, or absolute, as `importPath` writes a file on another Windows drive; undefined for a package. */
export function doorPath(importer: string, specifier: string): string | undefined {
  if (specifier.startsWith(".")) return join(dirname(importer), specifier)
  return DRIVE.test(specifier) || isAbsolute(specifier) ? specifier : undefined
}

function resolveFrom(reader: DoorReader, importer: string, specifier: string): string {
  const shown = reader.shown(importer)
  const base = doorPath(importer, specifier)
  if (base === undefined)
    throw new ScanError("HAMUR_E1148", diagnostic("HAMUR_E1148", { specifier: q(specifier) }), { at: shown })
  let folders = searched.get(reader)
  if (!folders) searched.set(reader, (folders = new Set()))
  folders.add(dirname(base))
  const file = pathFile(base)
  if (file) return file
  throw new ScanError("HAMUR_E1149", diagnostic("HAMUR_E1149", { direction: "export", specifier: q(specifier) }), {
    at: shown,
  })
}

function foreignEntry(reader: DoorReader, importer: string, specifier: string, name: string): DoorEntry {
  const entries = reader.foreign(specifier)
  const shown = reader.shown(importer)
  if (!entries)
    throw new ScanError("HAMUR_E1150", diagnostic("HAMUR_E1150", { specifier: q(specifier) }), { at: shown })
  const found = entries.find((entry) => entry.name === name)
  if (!found)
    throw new ScanError("HAMUR_E1151", diagnostic("HAMUR_E1151", { name: q(name), specifier: q(specifier) }), {
      at: shown,
    })
  return found
}

function importedBinding(
  parsed: ParsedModule,
  local: string,
): { specifier: string; binding: ImportBinding } | undefined {
  for (const statement of parseImports(parsed.code, parsed.masked)) {
    if (statement.typeOnly) continue
    const binding = statement.bindings.find((candidate) => candidate.local === local && !candidate.typeOnly)
    if (binding) return { specifier: statement.specifier, binding }
  }
  return undefined
}

type Starred = Map<string, { definition: Definition; via: string }>

function addStar(starred: Starred, shown: string, name: string, definition: Definition, specifier: string) {
  const other = starred.get(name)
  if (other && !sameBinding(other.definition, definition))
    throw new ScanError(
      "HAMUR_E1155",
      diagnostic("HAMUR_E1155", {
        quoted: q(name),
        other: other.via,
        specifier,
        name,
        via: q(other.via),
      }),
      { at: shown },
    )
  if (!other) starred.set(name, { definition, via: specifier })
}

/** Follows `exported` of `file`: an `undefined` when `file` does not export it, a throw when what it exports is not a definition. */
function follow(reader: DoorReader, file: string, exported: string, seen: Set<string>): Definition | undefined {
  const key = `${file}#${exported}`
  if (seen.has(key)) return undefined
  seen.add(key)
  const parsed = moduleOf(reader, file)
  const shown = reader.shown(file)
  const via = (specifier: string, name: string): Definition => {
    if (name === "default")
      throw new ScanError("HAMUR_E1152", diagnostic("HAMUR_E1152", { name: q(exported) }), {
        at: shown,
      })
    if (FOREIGN.test(specifier)) return foreignEntry(reader, file, specifier, name)
    const target = resolveFrom(reader, file, specifier)
    const found = follow(reader, target, name, seen)
    if (!found)
      throw new ScanError("HAMUR_E1153", diagnostic("HAMUR_E1153", { name: q(name), specifier: q(specifier) }), {
        at: shown,
      })
    return found
  }
  const named = parsed.named.find((entry) => entry.exported === exported)
  if (named) {
    if (named.from !== undefined) return via(named.from, named.local)
    if (parsed.definitions.has(named.local)) return { file, local: named.local, exported }
    const imported = importedBinding(parsed, named.local)
    if (!imported || imported.binding.kind === "namespace") throw notDefined(shown, exported, named.local)
    return via(imported.specifier, imported.binding.imported)
  }
  if (parsed.declared.includes(exported)) throw notDefined(shown, exported)
  const starred: Starred = new Map()
  for (const { specifier, namespace } of parsed.stars) {
    if (namespace !== undefined || exported === "default") continue
    const found = FOREIGN.test(specifier)
      ? reader.foreign(specifier)?.find((entry) => entry.name === exported)
      : follow(reader, resolveFrom(reader, file, specifier), exported, new Set(seen))
    if (found) addStar(starred, shown, exported, found, specifier)
  }
  return starred.get(exported)?.definition
}

/** The declaration `class … extends <base>` that `exported` of `file` is, following relative imports and re-exports; `undefined` when the build cannot read one. */
function classOf(
  reader: DoorReader,
  file: string,
  exported: string,
  seen: Set<string>,
): { parsed: ParsedModule; base: string } | undefined {
  const key = `${file}#${exported}`
  if (seen.has(key)) return undefined
  seen.add(key)
  let parsed: ParsedModule
  try {
    parsed = moduleOf(reader, file)
  } catch {
    return undefined
  }
  const via = (specifier: string, name: string) => {
    if (!specifier.startsWith(".")) return undefined
    let target: string
    try {
      target = resolveFrom(reader, file, specifier)
    } catch {
      return undefined
    }
    return classOf(reader, target, name, seen)
  }
  const local = (name: string) => {
    const base = parsed.classes.get(name)
    if (base !== undefined) return { parsed, base }
    const imported = importedBinding(parsed, name)
    return imported && imported.binding.kind !== "namespace"
      ? via(imported.specifier, imported.binding.imported)
      : undefined
  }
  const named = parsed.named.find((entry) => entry.exported === exported)
  if (named) return named.from === undefined ? local(named.local) : via(named.from, named.local)
  if (exported === "default") {
    const declared =
      /(?<![\w$.])export\s+default\s+(?:abstract\s+)?class(?:\s+[\w$]+)?(?:\s*<[^{]*?>)?\s+extends\s+([\w$]+)/.exec(
        parsed.masked,
      )
    if (declared) return { parsed, base: declared[1]! }
    const value = /(?<![\w$.])export\s+default\s+([\w$]+)\s*(?:;|$)/m.exec(parsed.masked)
    return value ? local(value[1]!) : undefined
  }
  if (parsed.declared.includes(exported)) return local(exported)
  for (const { specifier, namespace } of parsed.stars) {
    if (namespace !== undefined) continue
    const found = via(specifier, exported)
    if (found) return found
  }
  return undefined
}

/** Whether `exported` of `file` is a class the build reads as `class … extends DurableObject`, with `DurableObject` from `"cloudflare:workers"`; a package's class is never read. */
function readsDurableObject(reader: DoorReader, file: string, exported: string): boolean {
  if (!isAbsolute(file) || file.split(sep).includes("node_modules")) return false
  const found = classOf(reader, file, exported, new Set())
  const base = found && importedBinding(found.parsed, found.base)
  return (
    base?.specifier === "cloudflare:workers" &&
    base.binding.kind === "named" &&
    base.binding.imported === "DurableObject"
  )
}

const sameBinding = (a: Definition, b: Definition) => a.file === b.file && a.local === b.local

/** Every runtime name `file` exports, in the order written, an explicit export before a star, as JavaScript has it. */
function names(reader: DoorReader, file: string, seen: Set<string>): Map<string, Definition> {
  const listed = new Map<string, Definition>()
  if (seen.has(file)) return listed
  seen.add(file)
  const parsed = moduleOf(reader, file)
  const shown = reader.shown(file)
  for (const { exported } of parsed.named) {
    const found = follow(reader, file, exported, new Set())
    if (found) listed.set(exported, found)
  }
  const declared = parsed.declared[0]
  if (declared !== undefined) throw notDefined(shown, declared)
  const starred: Starred = new Map()
  for (const { specifier, namespace } of parsed.stars) {
    if (namespace !== undefined)
      throw new ScanError("HAMUR_E1154", diagnostic("HAMUR_E1154", { namespace }), {
        at: shown,
      })
    let items: Map<string, Definition>
    if (FOREIGN.test(specifier)) {
      const entries = reader.foreign(specifier)
      if (!entries)
        throw new ScanError("HAMUR_E1150", diagnostic("HAMUR_E1150", { specifier: q(specifier) }), { at: shown })
      items = new Map(entries.map((entry) => [entry.name, entry]))
    } else items = names(reader, resolveFrom(reader, file, specifier), seen)
    for (const [name, definition] of items) {
      if (listed.has(name)) continue
      addStar(starred, shown, name, definition, specifier)
    }
  }
  for (const [name, { definition }] of starred) listed.set(name, definition)
  return listed
}

/** The call of `export default defineServer(…)`, `undefined` for a file with no default export. */
function defaultCall(parsed: ParsedModule, shown: string): CallSite | undefined {
  if (parsed.defaultAt === -1) return undefined
  const head = /^export\s+default\s+/.exec(parsed.masked.slice(parsed.defaultAt))
  const call =
    head &&
    findCalls(parsed.masked, ["defineServer"]).find((found) => found.start === parsed.defaultAt + head[0].length)
  if (!call) throw new ScanError("HAMUR_E1156", diagnostic("HAMUR_E1156", {}), { at: shown })
  return call
}

/** The door is never bundled, so the only code it may hold is what the build reads. */
function checkDoorCode(reader: DoorReader, door: string): void {
  const parsed = moduleOf(reader, door)
  const shown = reader.shown(door)
  const rest = parsed.masked.split("")
  const kept = parseImports(parsed.code, parsed.masked).filter((statement) => statement.typeOnly || statement.clause)
  const call = defaultCall(parsed, shown)
  for (const { start, end } of [
    ...kept,
    ...parsed.spans,
    ...(call ? [{ start: parsed.defaultAt, end: withSemicolon(parsed.masked, call.close + 1) }] : []),
  ])
    rest.fill(" ", start, end)
  const offending = rest.findIndex((char) => !/[\s;]/.test(char))
  if (offending !== -1)
    throw new ScanError("HAMUR_E1157", diagnostic("HAMUR_E1157", {}), {
      at: `${shown}:${parsed.code.slice(0, offending).split("\n").length}`,
    })
}

const FIELD = /^\s*(?:([\w$]+)|(["'])([\w$]+)\2)\s*(?=[:(,]|$)/
const ROOT_FIELDS = ["plugins", "middleware", "handlerMiddleware", "exports", "fetch", "error", "render"]

/** The names `.output/server/index.mjs` exports itself on some preset; `exports` may not take one. */
const ENTRY_EXPORTS = [
  "default",
  "fetch",
  "port",
  "websocket",
  "handler",
  "close",
  "listen",
  "renderPage",
  "middleware",
  "scheduled",
  "queue",
  "email",
  "tail",
  "HamurWebSocket",
]

/** The entries of `exports: { Name }` or `{ Name: imported }`, each an imported name. */
function readExports(
  reader: DoorReader,
  door: string,
  masked: string,
  imports: ImportStatement[],
  start: number,
  end: number,
): ServerExport[] {
  const shown = reader.shown(door)
  const refused = () =>
    new ScanError("HAMUR_E1158", diagnostic("HAMUR_E1158", {}), {
      at: shown,
    })
  const value = masked.slice(start, end)
  const open = start + value.search(/\S/)
  if (masked[open] !== "{" || closing(masked, open) !== start + value.trimEnd().length - 1) throw refused()
  const found: ServerExport[] = []
  for (const item of members(masked, open, closing(masked, open))) {
    const entry = /^\s*([\w$]+)\s*(?::\s*([\w$]+)\s*)?$/.exec(masked.slice(item.start, item.end))
    const local = entry?.[2] ?? entry?.[1]
    const statement = imports.find(({ bindings }) =>
      bindings.some((binding) => binding.local === local && !binding.typeOnly),
    )
    const binding = statement?.bindings.find((candidate) => candidate.local === local)
    if (!entry || !statement || !binding || binding.kind === "namespace") throw refused()
    const name = entry[1]!
    if (ENTRY_EXPORTS.includes(name))
      throw new ScanError("HAMUR_E1159", diagnostic("HAMUR_E1159", { name }), { at: shown })
    const file = reader.file(statement.specifier, door)
    found.push({ name, file, exported: binding.imported, durable: readsDurableObject(reader, file, binding.imported) })
  }
  return found
}

/** The members of the array literal between two offsets, `undefined` for anything else. */
function listItems(masked: string, start: number, end: number): Array<{ start: number; end: number }> | undefined {
  const value = masked.slice(start, end)
  const open = start + value.search(/\S/)
  const stop = start + value.trimEnd().length - 1
  return masked[open] === "[" && closing(masked, open) === stop ? members(masked, open, stop) : undefined
}

function readRoute(
  code: string,
  masked: string,
  item: { start: number; end: number },
  name: string,
  shown: string,
): string | undefined {
  const open = item.start + masked.slice(item.start, item.end).search(/\S/)
  if (masked[open] !== "{") return undefined
  for (const part of members(masked, open, closing(masked, open))) {
    const field = FIELD.exec(masked.slice(part.start, part.end))
    if ((field?.[1] ?? field?.[3]) !== "route") continue
    const literal = /^\s*(?:route|(["'])route\1)\s*:\s*(["'])([^"'\n]*)\2\s*$/.exec(code.slice(part.start, part.end))
    if (!literal) throw new ScanError("HAMUR_E1160", diagnostic("HAMUR_E1160", { name }), { at: shown })
    const route = literal[3]!
    try {
      toServerRouteRecords({ route }, () => `${name}.route`)
    } catch (error) {
      throw new ScanError("HAMUR_E1161", (error as ScanError).text, { at: shown })
    }
    return route
  }
  return undefined
}

/**
 * What the build reads of the default export, and `rootText`, the module that holds the default export and the
 * imports it uses. Named re-exports stay out, so composing the server loads no handler. Runs no user code.
 */
export function readRoot(door: string, reader: DoorReader): ServerRoot | undefined {
  const parsed = moduleOf(reader, door)
  const { code, masked } = parsed
  const shown = reader.shown(door)
  const call = defaultCall(parsed, shown)
  if (!call) return undefined
  const at = masked.slice(call.open + 1, call.close).search(/\S/)
  const open = call.open + 1 + at
  const close = at === -1 || masked[open] !== "{" ? -1 : closing(masked, open)
  if (close === -1 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close)))
    throw new ScanError("HAMUR_E1162", diagnostic("HAMUR_E1162", {}), { at: shown })
  const imports = parseImports(code, masked).filter((statement) => !statement.typeOnly)
  const root: ServerRoot = { middleware: [], handlerMiddleware: [], exports: [], plugins: 0, pluginFiles: [], text: "" }
  const parts = members(masked, open, close)
  let exportsPart: { start: number; end: number } | undefined
  for (const part of parts) {
    const text = masked.slice(part.start, part.end)
    if (/^\s*\.\.\./.test(text)) throw new ScanError("HAMUR_E1163", diagnostic("HAMUR_E1163", {}), { at: shown })
    const field = FIELD.exec(text)
    const name = field?.[1] ?? field?.[3]
    if (name === undefined || !ROOT_FIELDS.includes(name))
      throw new ScanError(
        "HAMUR_E1164",
        diagnostic("HAMUR_E1164", { name: q(name ?? text.trim()), fields: ROOT_FIELDS.join(", ") }),
        { at: shown },
      )
    const colon = part.start + field![0].length
    if (name === "plugins") {
      const listed = masked[colon] === ":" ? listItems(masked, colon + 1, part.end) : undefined
      root.plugins =
        listed && !listed.some((item) => /^\s*\.\.\./.test(masked.slice(item.start, item.end)))
          ? listed.length
          : undefined
      root.pluginFiles =
        root.plugins === undefined
          ? []
          : listed!.map((item) => {
              const first = /^\s*([\w$]+)/.exec(masked.slice(item.start, item.end))?.[1]
              const statement = imports.find(({ bindings }) => bindings.some(({ local }) => local === first))
              return statement ? reader.file(statement.specifier, door) : door
            })
      continue
    }
    if (name === "fetch" || name === "error" || name === "render") continue
    if (name === "exports") {
      if (masked[colon] !== ":")
        throw new ScanError("HAMUR_E1158", diagnostic("HAMUR_E1158", {}), {
          at: shown,
        })
      root.exports = readExports(reader, door, masked, imports, colon + 1, part.end)
      exportsPart = part
      continue
    }
    const items = masked[colon] === ":" ? listItems(masked, colon + 1, part.end) : undefined
    if (!items) throw new ScanError("HAMUR_E1165", diagnostic("HAMUR_E1165", { name }), { at: shown })
    for (const [index, item] of items.entries()) {
      if (name === "middleware") {
        const route = readRoute(code, masked, item, `middleware[${index}]`, shown)
        root.middleware.push(route === undefined ? {} : { route })
        continue
      }
      const entry = code.slice(item.start, item.end).trim()
      const statement = imports.find(({ bindings }) =>
        bindings.some(({ local, typeOnly }) => local === entry && !typeOnly),
      )
      const binding = statement?.bindings.find(({ local }) => local === entry)
      if (!statement || !binding || binding.kind === "namespace")
        throw new ScanError("HAMUR_E1166", diagnostic("HAMUR_E1166", { entry: q(entry) }), { at: shown })
      root.handlerMiddleware.push({ file: reader.file(statement.specifier, door), exported: binding.imported })
    }
  }
  const object = exportsPart
    ? `{${parts
        .filter((part) => part !== exportsPart)
        .map((part) => code.slice(part.start, part.end))
        .join(",")} }`
    : code.slice(open, close + 1)
  const used = identifiers(mask(object, { jsx: jsxOf(door) }))
  used.add("defineServer")
  const lines = imports.flatMap((statement) =>
    statement.bindings
      .filter(({ local, typeOnly }) => used.has(local) && !typeOnly)
      .map(({ kind, imported, local }) => {
        const clause =
          kind === "namespace" ? `* as ${local}` : kind === "default" ? local : `{ ${imported} as ${local} }`
        return `import ${clause} from ${q(reader.file(statement.specifier, door))};`
      }),
  )
  root.text = [...lines, `export default defineServer(${object}, ${q(shown)});`, ""].join("\n")
  return root
}

/** What a door exports, read as text, with no user code run. A definition exported twice keeps its first name as the id's. */
export function readDoor(door: string, reader: DoorReader): DoorEntry[] {
  const parsed = moduleOf(reader, door)
  for (const local of parsed.definitions) {
    const name = parsed.named.find((entry) => entry.from === undefined && entry.local === local)?.exported ?? local
    throw new ScanError("HAMUR_E1167", diagnostic("HAMUR_E1167", { name: q(name) }), {
      at: reader.shown(door),
    })
  }
  const listed = names(reader, door, new Set())
  checkDoorCode(reader, door)
  const firstName = new Map<string, string>()
  const entries: DoorEntry[] = []
  for (const [name, definition] of listed) {
    const key = `${definition.file}#${definition.local}`
    if (!firstName.has(key)) firstName.set(key, name)
    entries.push({
      ...definition,
      name,
      owner: definition.owner ?? reader.owner,
      ownerName: definition.ownerName ?? firstName.get(key)!,
    })
  }
  return entries
}
