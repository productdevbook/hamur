import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { basename, dirname, relative, resolve, sep } from "node:path"
import { importHook, withImportHooks } from "./import-hooks.ts"
import { shownPath } from "../config/errors.ts"
import type { CssModulesConfig } from "../config/types.ts"
import { kitState } from "../kit/context.ts"
import type { HamurContext } from "./context.ts"
import { noteComposedSheets } from "./query.ts"
import { realPath } from "./paths.ts"
import type { BuildTarget } from "./vfs.ts"

const MODULE = /\.module\.(css|s[ac]ss|less|styl)$/
/** `@hamur/css`'s dev client path of `x.module.scss`. */
const DEV_MAPPED = /\.module\.(?:s[ac]ss|less|styl)\.module\.css$/
/** Ends `.css`, the only stylesheet Bun's dev bundler links, but not `.module.css`, which Bun would scope again. */
const SHEET = /\.(css|s[ac]ss|less|styl)-module\.css$/

export const sheetPath = (file: string): string => file.replace(MODULE, ".$1-module.css")
export const sheetSource = (sheet: string): string => sheet.replace(SHEET, ".module.$1")

export const DEFAULT_SCOPED_NAME = "[name]_[local]_[hash]"

/** `[name]` the file name before `.module.`, `[local]` the class, `[hash]` 8 hex of the SHA-256 of `<root-relative path>:<class>`. */
export function scopedName(template: string, rootDir: string, file: string, local: string): string {
  const near = relative(rootDir, file)
  const path = (near.startsWith("..") ? relative(realPath(rootDir), realPath(file)) : near).split(sep).join("/")
  const hash = new Bun.CryptoHasher("sha256").update(`${path}:${local}`).digest("hex").slice(0, 8)
  const stem = basename(file)
    .replace(MODULE, "")
    .replace(/[^A-Za-z0-9_-]/g, "_")
  const name = template.replace(/\[(name|local|hash)\]/g, (_, token: string) =>
    token === "name" ? stem : token === "local" ? local : hash,
  )
  return /^-?\d/.test(name) ? `_${name}` : name
}

export function cssEscape(name: string): string {
  let out = ""
  for (const char of name) {
    const code = char.codePointAt(0)!
    if (/[A-Za-z0-9_-]/.test(char) || code >= 0x80) out += char
    else if (code < 0x20 || code === 0x7f) out += `\\${code.toString(16)} `
    else out += `\\${char}`
  }
  return out
}

const isNameStart = (char: string | undefined) =>
  char !== undefined && (/[A-Za-z_]/.test(char) || char.charCodeAt(0) >= 0x80)
const isName = (char: string | undefined) =>
  char !== undefined && (/[A-Za-z0-9_-]/.test(char) || char.charCodeAt(0) >= 0x80)
const isEscape = (text: string, at: number) => text[at] === "\\" && at + 1 < text.length && text[at + 1] !== "\n"
const startsName = (text: string, at: number) => isNameStart(text[at]) || isEscape(text, at)

function escapeEnd(text: string, at: number): number {
  let end = at + 1
  if (/[0-9a-fA-F]/.test(text[end]!)) {
    const start = end
    while (end < text.length && end - start < 6 && /[0-9a-fA-F]/.test(text[end]!)) end++
    if (/[ \t\n]/.test(text[end] ?? "")) end++
    return end
  }
  return end + 1
}

/** The end of the CSS identifier at `at`, or -1. */
function identEnd(text: string, at: number): number {
  let end = at
  if (text[end] === "-") {
    end++
    if (text[end] === "-") end++
    else if (!startsName(text, end)) return -1
  } else if (!startsName(text, end)) return -1
  while (end < text.length) {
    if (isEscape(text, end)) end = escapeEnd(text, end)
    else if (isName(text[end])) end++
    else break
  }
  return end
}

const unescape = (raw: string): string =>
  raw.replace(/\\([0-9a-fA-F]{1,6})[ \t\n]?|\\([\s\S])/g, (_, hex: string | undefined, char: string | undefined) =>
    hex ? String.fromCodePoint(parseInt(hex, 16) || 0xfffd) : char!,
  )

function stringEnd(text: string, at: number): number {
  const quote = text[at]
  let end = at + 1
  while (end < text.length) {
    if (text[end] === "\\") end += 2
    else if (text[end] === quote) return end + 1
    else if (text[end] === "\n") return end
    else end++
  }
  return text.length
}

/** The index after the `)` that closes a `(` just before `at`. */
function closeParen(text: string, at: number): number {
  let depth = 1
  let end = at
  while (end < text.length) {
    const char = text[end]
    if (char === "/" && text[end + 1] === "*") end = commentEnd(text, end)
    else if (char === '"' || char === "'") end = stringEnd(text, end)
    else if (char === "\\") end += 2
    else {
      if (char === "(") depth++
      else if (char === ")" && --depth === 0) return end + 1
      end++
    }
  }
  return text.length
}

function commentEnd(text: string, at: number): number {
  const close = text.indexOf("*/", at + 2)
  return close < 0 ? text.length : close + 2
}

export interface ScopedSheet {
  /** The CSS with each local class renamed, `:global(…)` unwrapped and `composes` removed. */
  css: string
  /** Each local class, in order, with its names: its own scoped name, then those it composes. */
  locals: Map<string, string[]>
  /** The `composes … from "<path>"` paths, as written. */
  composed: string[]
}

export interface ScopeOptions {
  /** The scoped name of a class of this file, or of the file at `from` (a path as written in `composes … from`). */
  name(local: string, from?: string): string
  file: string
  displayFile?: string
}

interface CssClass {
  name: string
  composes: Array<CssClass | string>
}

function classNames(local: CssClass): string[] {
  const seen = new Set<CssClass>()
  const names = new Set<string>()
  function visit(entry: CssClass | string) {
    if (typeof entry === "string") {
      names.add(entry)
      return
    }
    if (seen.has(entry)) return
    seen.add(entry)
    names.add(entry.name)
    for (const other of entry.composes) visit(other)
  }
  visit(local)
  return [...names]
}

type ClassTable = Map<string, Map<string, CssClass>>

const COMPOSES = /^\s*composes\s*:([\s\S]*?);?\s*$/i
const FROM = /^([\s\S]*?)\s+from\s+(?:(global)|"([^"]*)"|'([^']*)')$/i

/**
 * Renames the class selectors of `text`, read with a tokenizer of its own: comments, strings, `url(…)` and attribute
 * selectors are copied, a rule's prelude is a selector unless it starts with `@`, and what ends at `;` or `}` is a declaration.
 */
export function scopeCss(text: string, options: ScopeOptions, classes: ClassTable = new Map()): ScopedSheet {
  const composed: string[] = []
  function table(file: string) {
    let entries = classes.get(file)
    if (!entries) classes.set(file, (entries = new Map()))
    return entries
  }
  const locals = table(options.file)
  const local = (name: string, from?: string) => {
    const entries = from === undefined ? locals : table(resolve(dirname(options.file), from))
    let entry = entries.get(name)
    if (!entry) {
      entry = { name: options.name(name, from), composes: [] }
      entries.set(name, entry)
    }
    return entry
  }

  const selector = (prelude: string): string => {
    let out = ""
    let at = 0
    while (at < prelude.length) {
      const char = prelude[at]!
      if (char === "/" && prelude[at + 1] === "*") {
        const end = commentEnd(prelude, at)
        out += prelude.slice(at, end)
        at = end
      } else if (char === '"' || char === "'") {
        const end = stringEnd(prelude, at)
        out += prelude.slice(at, end)
        at = end
      } else if (char === "[") {
        let end = at + 1
        while (end < prelude.length && prelude[end] !== "]")
          end =
            prelude[end] === '"' || prelude[end] === "'"
              ? stringEnd(prelude, end)
              : prelude[end] === "\\"
                ? end + 2
                : end + 1
        out += prelude.slice(at, end + 1)
        at = end + 1
      } else if (char === "\\") {
        out += prelude.slice(at, at + 2)
        at += 2
      } else if (char === ":" && /^:(global|local)\(/i.test(prelude.slice(at, at + 8))) {
        const open = prelude.indexOf("(", at) + 1
        const end = closeParen(prelude, open)
        const inner = prelude.slice(open, end - 1)
        out += prelude[at + 1]!.toLowerCase() === "g" ? inner : selector(inner)
        at = end
      } else if (char === "." && identEnd(prelude, at + 1) > at + 1) {
        const end = identEnd(prelude, at + 1)
        out += `.${cssEscape(local(unescape(prelude.slice(at + 1, end))).name)}`
        at = end
      } else {
        out += char
        at++
      }
    }
    return out
  }

  const rules: Array<string | undefined> = []
  const comments: Array<[number, number]> = []
  const code = (segment: string) => {
    if (!comments.length) return segment
    let at = 0
    let clean = ""
    for (const [left, right] of comments) {
      clean += segment.slice(at, left) + " "
      at = right
    }
    return clean + segment.slice(at)
  }
  const declaration = (segment: string): string => {
    const match = COMPOSES.exec(code(segment))
    if (!match) return segment
    const owner = rules.at(-1)
    if (owner === undefined)
      throw new DiagnosticError("HAMUR_E1429", diagnostic("HAMUR_E1429", {}), {
        at: options.displayFile ?? options.file,
      })
    const value = match[1]!.trim()
    const from = FROM.exec(value)
    const names = (from ? from[1]! : value).split(/\s+/).filter(Boolean)
    const path = from?.[3] ?? from?.[4]
    if (path !== undefined) {
      if (!/^\.\.?\//.test(path))
        throw new DiagnosticError(
          "HAMUR_E1430",
          diagnostic("HAMUR_E1430", { local: names[0]!, from: JSON.stringify(path) }),
          {
            at: options.displayFile ?? options.file,
          },
        )
      composed.push(path)
    }
    const list = locals.get(owner)!.composes
    for (const name of names) list.push(from?.[2] ? name : local(name, path))
    return comments.map(([left, right]) => segment.slice(left, right)).join(" ")
  }

  let out = ""
  let start = 0
  let depth = 0
  let at = 0
  while (at < text.length) {
    const char = text[at]!
    if (char === "/" && text[at + 1] === "*") {
      const end = commentEnd(text, at)
      comments.push([at - start, end - start])
      at = end
    } else if (char === '"' || char === "'") at = stringEnd(text, at)
    else if (char === "\\") at += 2
    else if (char === "(") {
      const unquoted =
        /url$/i.test(text.slice(Math.max(0, at - 3), at)) && !/^\s*["']/.test(text.slice(at + 1, at + 64))
      if (unquoted) {
        const close = text.indexOf(")", at)
        at = close < 0 ? text.length : close + 1
      } else {
        depth++
        at++
      }
    } else if (char === ")") {
      depth = Math.max(0, depth - 1)
      at++
    } else if (depth > 0) at++
    else if (char === "{") {
      const prelude = text.slice(start, at)
      const trimmed = code(prelude).trim()
      if (trimmed.startsWith("@")) {
        out += prelude
        rules.push(undefined)
      } else {
        out += selector(prelude)
        rules.push(
          trimmed[0] === "." && identEnd(trimmed, 1) === trimmed.length ? unescape(trimmed.slice(1)) : undefined,
        )
      }
      out += "{"
      comments.length = 0
      start = ++at
    } else if (char === ";") {
      out += declaration(text.slice(start, at + 1))
      comments.length = 0
      start = ++at
    } else if (char === "}") {
      out += `${declaration(text.slice(start, at))}}`
      rules.pop()
      comments.length = 0
      start = ++at
    } else at++
  }
  out += text.slice(start)
  return {
    css: out,
    get locals() {
      return new Map(Array.from(locals, ([key, entry]) => [key, classNames(entry)] as const))
    },
    composed,
  }
}

const RESERVED = new Set(
  "await break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield arguments eval".split(
    " ",
  ),
)
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

export const camelCase = (name: string): string =>
  name.replace(/-+([^-])/g, (_, char: string) => char.toUpperCase()).replace(/-+$/, "")

/** The keys of the class map, in order: the classes as written, then (`camelCase`) the converted names no class already has, or (`camelCaseOnly`) only those. */
export function classMap(
  locals: Map<string, string[]>,
  convention: CssModulesConfig["localsConvention"],
): Array<[string, string]> {
  const map = new Map<string, string>()
  if (convention !== "camelCaseOnly") for (const [local, names] of locals) map.set(local, names.join(" "))
  if (convention !== "asIs") {
    for (const [local, names] of locals) {
      const key = camelCase(local)
      if (!map.has(key)) map.set(key, names.join(" "))
    }
  }
  return [...map]
}

/** The JS module of a CSS module: the class map as the default export and each key that is an identifier as a named export; where stylesheets are bundled, an import of its scoped sheet and of each file it composes from. */
export function moduleSource(entries: Array<[string, string]>, imports: string[]): string {
  const lines = imports.map((specifier) => `import ${JSON.stringify(specifier)};`)
  for (const [key, value] of entries)
    if (IDENTIFIER.test(key) && !RESERVED.has(key)) lines.push(`export const ${key} = ${JSON.stringify(value)};`)
  lines.push(
    `export default {${entries.map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(", ")}};`,
  )
  return `${lines.join("\n")}\n`
}

const LOCATED = /^[^\s:][^\n]*?:\d+:\d+: /

/**
 * Hamur names the classes of `*.module.{css,scss,sass,less,styl}` in every build, so the server's class map
 * is the client's. The file loads as a JS module (the class map); on the client it imports its scoped sheet, `x.<ext>-module.css`,
 * which this plugin loads. With `marks` the server's module imports it too, and the plugin that loads style marks loads it.
 * A Sass, Less or Stylus file is compiled through `@hamur/css`'s preprocessor; without it the load is left to the preprocessor guard.
 */
export function cssModulesPlugin(
  hamur: HamurContext,
  target: BuildTarget,
  { marks = false }: { marks?: boolean } = {},
): Bun.BunPlugin {
  const linked = target === "client" || marks
  const { rootDir } = hamur.options
  const { localsConvention, generateScopedName } = hamur.options.build.cssModules
  const scope = async (
    file: string,
    loaded: string,
    classes: ClassTable = new Map(),
    seen = new Set<string>(),
  ): Promise<ScopedSheet | undefined> => {
    if (seen.has(file)) return undefined
    seen.add(file)
    const lang = MODULE.exec(file)![1]!
    let css: string
    try {
      css = await Bun.file(file).text()
      if (lang !== "css") {
        const style = kitState(hamur).stylePreprocessor
        if (!style) return undefined
        css = (await style.preprocess({ lang, code: css, file })).code
      }
    } catch (error) {
      if (file === loaded || !(error instanceof Error) || LOCATED.test(error.message)) throw error
      throw new Error(`${shownPath(rootDir, file)}: ${error.message}`, { cause: error })
    }
    const name = (local: string, from?: string) =>
      scopedName(generateScopedName, rootDir, from === undefined ? file : resolve(dirname(file), from), local)
    const sheet = scopeCss(css, { name, file, displayFile: shownPath(rootDir, file) }, classes)
    if (SHEET.test(loaded)) return sheet
    for (const from of sheet.composed) {
      const other = resolve(dirname(file), from)
      if (MODULE.test(other)) await scope(other, loaded, classes, seen)
    }
    return sheet
  }
  const hooks = linked
    ? [
        importHook({
          name: "hamur:css-modules",
          target,
          filter: { id: SHEET },
          resolve: ({ path, resolveDir }) => ({ path: resolve(resolveDir, path), namespace: "file" }),
        }),
      ]
    : []
  return withImportHooks(loads(), hooks, target)
  function loads(): Bun.BunPlugin {
    return {
      name: "hamur-css-modules",
      setup(build) {
        build.onLoad({ filter: /\.module\.(?:css|s[ac]ss|less|styl)$/, namespace: "file" }, async ({ path }) => {
          const file = DEV_MAPPED.test(path) ? path.slice(0, -".module.css".length) : path
          if (!MODULE.test(file)) return undefined
          const inputs = new Set<string>()
          const sheet = await scope(file, path, new Map(), inputs)
          if (hamur.options.dev) noteComposedSheets(hamur, file, inputs)
          if (!sheet) return undefined
          const imports = linked ? [...sheet.composed, `./${basename(sheetPath(file))}`] : []
          return { contents: moduleSource(classMap(sheet.locals, localsConvention), imports), loader: "js" }
        })
        if (target !== "client") return
        build.onLoad({ filter: SHEET, namespace: "file" }, async ({ path }) => {
          const sheet = await scope(sheetSource(path), path)
          return { contents: sheet?.css ?? "", loader: "css" }
        })
      },
    }
  }
}
