import { existsSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, resolve } from "node:path"
import { literalOf, skipLiteral, transpiledScripts } from "../scan/page-meta.ts"
import {
  blocksOf,
  expressionEnd,
  importsOf,
  nameAt,
  objectMembers,
  OWN_SPECIFIER,
  SFC,
  skip,
  textAt,
  type Imported,
} from "../scan/page-reads.ts"
import { SCRIPT_FILE, ScanError } from "../scan/pages.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { pathFile } from "./door.ts"
import { mapImport } from "./imports.ts"

const DEFINE = "defineRouteMiddleware"
const ADD = "addRouteMiddleware"

/** Where an expression starts in transpiled code. */
interface Place {
  code: string
  at: number
}

type Exported = Place | { local: string } | Pick<Imported, "specifier" | "imported">

/** The top level of a file, as far as its text tells: the name of a value it may change is left out. */
interface ModuleNames {
  imports: Map<string, Imported>
  consts: Map<string, Place>
  exports: Map<string, Exported>
}

/** Whether a plugin may add route middleware, and whether the reads wait for one of them. */
export interface PluginMiddleware {
  adds: boolean
  waits: boolean
}

/** Reads which middleware say `readsWait: false` in one state of the files. A value the text does not settle counts as one that waits. */
export interface MiddlewareReader {
  /** The value of a `meta.middleware` of `file`, at `at` of its transpiled `code`. */
  meta(file: string, code: string, at: number): boolean
  /** The export `name` of `file`. */
  exported(file: string, name: string): boolean
  plugin(file: string): PluginMiddleware
  /** What `exported` answered, by file and name, also for the files it followed an import to. */
  readonly answers: ReadonlyMap<string, ReadonlyMap<string, boolean>>
}

/** Calls `found` for each name of `code` outside strings, comments and regexes; it returns where to go on. */
function eachName(code: string, found: (name: string, start: number, end: number, depth: number) => number): void {
  let depth = 0
  for (let at = 0; at < code.length;) {
    const end = skipLiteral(code, at)
    if (end !== at) {
      at = end
      continue
    }
    const word = nameAt(code, at)
    if (word) {
      at = code[at - 1] === "." ? word.end : found(word.value, at, word.end, depth)
      continue
    }
    if ("{[(".includes(code[at]!)) depth++
    else if ("}])".includes(code[at]!)) depth--
    at++
  }
}

/** The names of `export { a as b }` and `export { a as b } from "x"` whose `{` is at `open`, and the index after the list. */
function readExportList(code: string, open: number, exports: Map<string, Exported>): number {
  const names: Array<[name: string, local: string]> = []
  let at = skip(code, open + 1)
  while (code[at] !== "}") {
    const own = nameAt(code, at) ?? textAt(code, at)
    if (!own) return at + 1
    let next = skip(code, own.end)
    const as = nameAt(code, next)?.value === "as" ? skip(code, next + 2) : undefined
    const given = as === undefined ? own : (nameAt(code, as) ?? textAt(code, as))
    if (!given) return at + 1
    if (as !== undefined) next = skip(code, given.end)
    names.push([given.value, own.value])
    at = code[next] === "," ? skip(code, next + 1) : next
    if (code[next] !== "," && code[next] !== "}") return next + 1
  }
  const from = nameAt(code, skip(code, at + 1))
  const specifier = from?.value === "from" ? textAt(code, skip(code, from.end)) : undefined
  for (const [name, local] of names)
    exports.set(name, specifier ? { specifier: specifier.value, imported: local } : { local })
  return specifier?.end ?? at + 1
}

function readTopLevel(code: string, { consts, exports }: ModuleNames): void {
  let exporting = false
  eachName(code, (word, _, end, depth) => {
    if (depth > 0) return end
    const next = skip(code, end)
    if (word === "export") {
      if (code[next] === "{") return readExportList(code, next, exports)
      const name = nameAt(code, next)
      if (name?.value !== "default") {
        exporting = true
        return end
      }
      exports.set("default", { code, at: name.end })
      return name.end
    }
    const exported = exporting
    exporting = false
    if (word !== "const") return end
    for (let at = next; ;) {
      const name = nameAt(code, at)
      const equals = name && skip(code, name.end)
      if (name && code[equals!] === "=") {
        consts.set(name.value, { code, at: equals! + 1 })
        if (exported) exports.set(name.value, { local: name.value })
      }
      at = expressionEnd(code, at)
      if (code[at] !== ",") return at
      at = skip(code, at + 1)
    }
  })
}

/** Where the first argument of each call of `callee` in `code` starts. */
function argumentsOf(code: string, callee: string): number[] {
  const starts: number[] = []
  eachName(code, (name, _, end) => {
    const open = skip(code, end)
    if (name === callee && code[open] === "(") starts.push(skip(code, open + 1))
    return end
  })
  return starts
}

/** How often `code` names `name`, a property of that name aside. */
function usesOf(code: string, name: string): number {
  let count = 0
  eachName(code, (each, _, end) => {
    if (each === name) count++
    return end
  })
  return count
}

export function createMiddlewareReader(shown: (file: string) => string): MiddlewareReader {
  const modules = new Map<string, ModuleNames>()
  const answers = new Map<string, Map<string, boolean>>()
  /** What a `const` of a file holds, by the file and its name; `false` while it is looked up, so a circle ends. */
  const held = new Map<string, boolean>()

  function moduleOf(file: string): ModuleNames {
    const known = modules.get(file)
    if (known) return known
    const names: ModuleNames = { imports: new Map(), consts: new Map(), exports: new Map() }
    modules.set(file, names)
    if (!(SCRIPT_FILE.test(file) || SFC.test(file)) || !existsSync(file)) return names
    const source = readFileSync(file, "utf8")
    names.imports = importsOf(blocksOf(file, source))
    for (const code of transpiledScripts(file, source)) readTopLevel(code, names)
    return names
  }

  /** The file an import of `from` names; none for one only the bundler knows. */
  function fileOf(specifier: string, from: string): string | undefined {
    const path = mapImport(specifier, from)
    const local = path.startsWith(".") || isAbsolute(path)
    try {
      return (local ? pathFile(resolve(dirname(from), path)) : undefined) ?? Bun.resolveSync(path, dirname(from))
    } catch {
      return undefined
    }
  }

  function follow(file: string, { specifier, imported }: Pick<Imported, "specifier" | "imported">): boolean {
    const target = imported === "*" ? undefined : fileOf(specifier, file)
    return target !== undefined && exported(target, imported)
  }

  function exported(file: string, name: string): boolean {
    let own = answers.get(file)
    if (!own) answers.set(file, (own = new Map()))
    const known = own.get(name)
    if (known !== undefined) return known
    own.set(name, false)
    const found = moduleOf(file).exports.get(name)
    const free =
      found !== undefined &&
      ("code" in found
        ? value(file, found.code, found.at)
        : "local" in found
          ? named(file, found.local)
          : follow(file, found))
    own.set(name, free)
    return free
  }

  function named(file: string, name: string): boolean {
    const { imports, consts } = moduleOf(file)
    const own = consts.get(name)
    if (!own) {
      const from = imports.get(name)
      return from !== undefined && follow(file, from)
    }
    const key = `${file}\n${name}`
    if (!held.has(key)) {
      held.set(key, false)
      held.set(key, value(file, own.code, own.at))
    }
    return held.get(key)!
  }

  /** The `readsWait` of the options at `at`, and the index after them. */
  function optionsAt(file: string, code: string, at: number): { free: boolean; end: number } {
    const object = code[at] === "{" ? objectMembers(code, at + 1) : undefined
    const end = object && skip(code, object.end)
    const waits = object?.members.flatMap(({ key, rest }) =>
      key === undefined ? [undefined] : key === "readsWait" ? [literalOf(rest)] : [],
    )
    if (!waits || !",)".includes(code[end!] ?? ";") || waits.some((wait) => typeof wait !== "boolean"))
      throw new ScanError("HAMUR_E1505", diagnostic("HAMUR_E1505", { file: shown(file) }))
    return { free: waits.at(-1) === false, end: code[end!] === "," ? skip(code, end! + 1) : end! }
  }

  /** Whether the whole expression at `start` is a middleware with `readsWait: false`. */
  function value(file: string, code: string, start: number): boolean {
    const at = skip(code, start)
    const end = expressionEnd(code, at)
    const name = nameAt(code, at)
    if (!name) return false
    const open = skip(code, name.end)
    if (open >= end) return named(file, name.value)
    const from = moduleOf(file).imports.get(name.value)
    if (code[open] !== "(" || from?.imported !== DEFINE || mapImport(from.specifier, file) !== "hamur/app") return false
    if (code.startsWith("...", skip(code, open + 1))) return false
    const first = expressionEnd(code, open + 1)
    const second = code[first] === "," ? skip(code, first + 1) : first
    if (code[second] === ")") return false
    const options = optionsAt(file, code, second)
    return options.free && code[options.end] === ")" && skip(code, options.end + 1) >= end
  }

  function meta(file: string, code: string, start: number): boolean {
    const at = skip(code, start)
    if (code[at] !== "[") return value(file, code, at)
    let next = skip(code, at + 1)
    let free = code[next] !== "]"
    while (code[next] !== "]") {
      if (!value(file, code, next)) free = false
      const end = expressionEnd(code, next)
      if (code[end] !== "," && code[end] !== "]") return false
      next = code[end] === "," ? skip(code, end + 1) : end
    }
    return free && skip(code, next + 1) >= expressionEnd(code, at)
  }

  function plugin(file: string): PluginMiddleware {
    if (!existsSync(file)) return { adds: true, waits: true }
    const source = readFileSync(file, "utf8")
    if (!source.includes(ADD)) return { adds: false, waits: false }
    const { imports } = moduleOf(file)
    const scripts = transpiledScripts(file, source)
    const from = imports.get(ADD)
    if (!scripts.length || from?.imported !== ADD || OWN_SPECIFIER.test(from.specifier))
      return { adds: true, waits: true }
    let adds = false
    let waits = false
    for (const code of scripts) {
      const given = argumentsOf(code, ADD)
      if (given.length) adds = true
      // One more mention than the calls is the import; any other may hand the function on.
      if (code.split(ADD).length - 1 > given.length + 1) return { adds: true, waits: true }
      const names = given.map((at) => {
        const name = nameAt(code, at)
        return name && skip(code, name.end) >= expressionEnd(code, at) ? name.value : undefined
      })
      for (const [index, at] of given.entries()) {
        const name = names[index]
        // A name with a use of its own besides its declaration may be another one inside a function.
        const other = name !== undefined && usesOf(code, name) !== names.filter((each) => each === name).length + 1
        if (!value(file, code, at) || other) waits = true
      }
    }
    return { adds, waits }
  }

  return { meta, exported, plugin, answers }
}
