import { realpathSync } from "node:fs"
import { basename, dirname, join, relative, resolve, sep } from "node:path"
import type * as QwikOptimizer from "@qwik.dev/core/optimizer"
import type { Diagnostic, Optimizer, TransformModulesOptions } from "@qwik.dev/core/optimizer"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { dropDevOnly } from "hamur/adapter/build"
import { DiagnosticError, useLogger } from "hamur/kit"
import { pageFilesOf, sourceDirsOf, stateOf } from "./build-state.ts"

/** The experiments the adapter renders with; every other `__EXPERIMENTAL__.<name>` reads `false`. */
const ENABLED_EXPERIMENTS = new Set(["catchBoundary", "pendingBoundary"])
const EXPERIMENTAL = /__EXPERIMENTAL__\.(\w+)/g

export const SEGMENT = /\.(?:tsx|jsx|ts|mts|js|mjs|mdx)_\w+\.js$/
const RELATIVE_IMPORT = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(["'])(\.\.?\/[^"'\n]*)\2/g
const CORE_DIST = /[\\/]node_modules[\\/]@qwik\.dev[\\/]core[\\/]dist[\\/][^\\/]+\.mjs$/
const QWIK_LIBRARY = /[\\/]node_modules[\\/].+\.qwik\.mjs$/
const JSX_FILE = /\.(?:[jt]sx|mdx)$/
const QWIK_CALL = /\$[(<]/
const SERVER_QRL = /\bserverQrl\(/
const DEV_QRL = /\bconst (\w+) = \/\*#__PURE__\*\/ _noopQrlDEV\("(\w+)"/g
const SET_SYMBOL = /^(\w+)\.s\((\w+)\);$/gm
const SELF_IMPORT = /\bimport \{([^}]*)\} from\s"@qwik\.dev\/core";/g
const RELOAD_ON_UPDATE =
  "if (import.meta.hot) { import.meta.hot.accept(); if (import.meta.hot.data.loaded) location.reload(); import.meta.hot.data.loaded = true }"

const WORKSPACE_PACKAGES = /[\\/]node_modules[\\/]/.test(import.meta.dir)
  ? undefined
  : dirname(dirname(import.meta.dir))
/** Where the step optimizes component files that are not the app's: every package of a checkout, else the adapter's own sources, which a packed tarball installs uncompiled. */
const OWN_DIR = WORKSPACE_PACKAGES ?? dirname(import.meta.dir)

const SERVER_OPTIONS: Partial<TransformModulesOptions> = {
  entryStrategy: { type: "hoist" },
  stripCtxName: ["useClient", "useBrowser", "useVisibleTask", "client", "browser", "event$"],
  stripEventHandlers: true,
  regCtxName: ["server"],
}

const clientOptions = (dev: boolean): Partial<TransformModulesOptions> => ({
  entryStrategy: { type: dev ? "hoist" : "segment" },
  stripCtxName: ["useServer", "server"],
})

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const dirPattern = (dir: string): string => escape(dir.replaceAll("\\", "/")).replaceAll("/", "[\\\\/]")

const realOf = (dir: string): string => {
  try {
    return realpathSync(dir)
  } catch {
    return dir
  }
}

/** Each dir as given and as Bun reports it: a symlinked dir (`/var` for `/private/var` on macOS) names its files by the real path. */
const withReal = (dirs: string[]): string[] => [...new Set(dirs.flatMap((dir) => [dir, realOf(dir)]))]

/** `id`, a real path, written under the dir it is in as the dir was given. */
function asGiven(dirs: string[], id: string): string {
  for (const dir of dirs) {
    const real = realOf(dir)
    if (real !== dir && (id === real || id.startsWith(real + sep))) return dir + id.slice(real.length)
  }
  return id
}

/** The path a segment of `file` loads at: each `..` written `.%2E`, since Bun refuses a plugin's path holding `..` anywhere (`[...slug]`, `(..)photo`). */
export const segmentPath = (file: string): string => file.replaceAll("..", ".%2E")

/** `code`, a module written for the directory `from`, with each relative import it makes written from `to`. */
export function rebaseImports(code: string, from: string, to: string): string {
  if (from === to) return code
  const imported = new Set(new Bun.Transpiler({ loader: "js" }).scanImports(code).map((entry) => entry.path))
  return code.replace(RELATIVE_IMPORT, (whole, keyword: string, _quote: string, specifier: string) => {
    if (!imported.has(specifier)) return whole
    const rebased = relative(to, resolve(from, specifier)).split(sep).join("/")
    return `${keyword}${JSON.stringify(/^\.\.?\//.test(rebased) ? rebased : `./${rebased}`)}`
  })
}

/** App files under each `srcDir`, `<buildDir>/markdown/` and `<buildDir>/svg/`, the adapter's own components in the workspace, every `.qwik.mjs` under `node_modules`, and Qwik's own `dist/*.mjs`; never a loader, a declaration or a segment module. */
export function optimizeFilter(ctx: Pick<AdapterBuildContext, "rootDir" | "buildDir">): RegExp {
  const dirs = withReal([...sourceDirsOf(ctx), join(ctx.buildDir, "markdown"), join(ctx.buildDir, "svg")])
    .map(dirPattern)
    .join("|")
  const own = WORKSPACE_PACKAGES
    ? `${dirPattern(WORKSPACE_PACKAGES)}[\\\\/][^\\\\/]+[\\\\/]src`
    : dirPattern(import.meta.dir)
  const generated = `(?!(?:${withReal([ctx.buildDir]).map(dirPattern).join("|")})[\\\\/](?!(?:markdown|svg)[\\\\/]))`
  const inApp = "(?!(?:.*[\\\\/])?node_modules[\\\\/])"
  const skipped = `(?!.*(?:\\.load\\.[cm]?ts|\\.d\\.[cm]?ts|${SEGMENT.source.slice(0, -1)})$)`
  return new RegExp(
    `^${generated}${skipped}(?:(?:${dirs})[\\\\/]${inApp}.+\\.(?:tsx|jsx|ts|mts|js|mjs|mdx)|${own}[\\\\/].+\\.[jt]sx|.*${QWIK_LIBRARY.source.slice(0, -1)}|.*${CORE_DIST.source.slice(0, -1)})$`,
  )
}

/** Each `__EXPERIMENTAL__.<name>` read becomes a literal, as Qwik's own plugin does before anything else. */
export const withExperiments = (code: string): string =>
  code.replace(EXPERIMENTAL, (_, name: string) => String(ENABLED_EXPERIMENTS.has(name)))

/** `symbol → local` for each `_noopQrlDEV("<symbol>")` of a dev `hoist` module that its `.s(<local>)` gives a segment. */
export function hoistedSymbols(code: string): Map<string, string> {
  const symbolOf = new Map<string, string>()
  for (const [, qrl, symbol] of code.matchAll(DEV_QRL)) symbolOf.set(qrl!, symbol!)
  const symbols = new Map<string, string>()
  for (const [, qrl, local] of code.matchAll(SET_SYMBOL)) {
    const symbol = symbolOf.get(qrl!)
    if (symbol) symbols.set(symbol, local!)
  }
  return symbols
}

/**
 * Each `import { … } from "@qwik.dev/core"` of the core's own dev output becomes a wrapper that calls the core's binding when
 * called: Bun's dev bundler hands a module that imports itself a null namespace while it evaluates (oven-sh/bun#40248).
 */
export function withoutSelfImport(code: string, path: string): string {
  const localOf = new Map<string, string>()
  for (const entry of (/\bexport \{([^}]*)\};/.exec(code)?.[1] ?? "").split(",")) {
    const [local, exported = local] = entry.trim().split(/\s+as\s+/)
    if (local) localOf.set(exported!.trim(), local.trim())
  }
  const wrappers: string[] = []
  const rest = code.replace(SELF_IMPORT, (_, names: string) => {
    for (const entry of names
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)) {
      const [name, alias = name] = entry.split(/\s+as\s+/).map((part) => part.trim())
      const local = localOf.get(name!)
      if (!local) throw new Error(`@hamur/adapter-qwik: ${path} imports ${name} from itself and does not export it`)
      wrappers.push(`var ${alias} = (...args) => ${local}(...args);`)
    }
    return ""
  })
  return wrappers.length ? `${wrappers.join("\n")}\n${rest}` : rest
}

/** The dev client's parent module: the core's self-imports rewritten, its segments registered, and an app module reloading the page when an edit evaluates it again. */
function devClientCode(code: string, path: string, kind: { core: boolean; app: boolean; hmr: boolean }): string {
  const own = kind.core ? withoutSelfImport(code, path) : code
  const symbols = hoistedSymbols(own)
  const parts = [own]
  if (symbols.size) {
    const entries = [...symbols].map(([symbol, local]) => `${JSON.stringify(symbol)}: ${local}`).join(", ")
    parts.push(
      `import { registerSymbols as ɵhamurQwikRegister } from "@hamur/adapter-qwik/dev";\nɵhamurQwikRegister({ ${entries} });`,
    )
  }
  if (kind.app && kind.hmr) parts.push(RELOAD_ON_UPDATE)
  return parts.length === 1 ? own : `${parts.join("\n")}\n`
}

/** One line per diagnostic: `<file>(<line>,<col>): error <code>: <message>`. */
export function diagnosticLine(diagnostic: Diagnostic): string {
  const at = diagnostic.highlights?.[0]
  const where = at ? `${diagnostic.file}(${at.startLine},${at.startCol})` : diagnostic.file
  const kind = diagnostic.category === "warning" ? "warning" : "error"
  return `${where}: ${kind}${diagnostic.code ? ` ${diagnostic.code}` : ""}: ${diagnostic.message}`
}

const optimizers = new Map<string, Promise<Optimizer>>()

/** The app's own `@qwik.dev/core/optimizer`, loaded once per install. */
export function optimizerOf(rootDir: string): Promise<Optimizer> {
  const file = Bun.resolveSync("@qwik.dev/core/optimizer", rootDir)
  let optimizer = optimizers.get(file)
  if (!optimizer) {
    optimizer = (import(file) as Promise<typeof QwikOptimizer>).then((module) => module.createOptimizer())
    optimizers.set(file, optimizer)
  }
  return optimizer
}

const ENTRY_KINDS: Array<[RegExp, string]> = [
  [/^pages[\\/](?:.+[\\/])?_(?:template|pending|not-found|error)\.(?:[jt]sx|mdx)$/, "page"],
  [/^layouts[\\/].+\.[jt]sx$/, "layout"],
  [/^app\.[jt]sx$/, "app root"],
  [/^error\.[jt]sx$/, "error page"],
]
const PAGE_FILE = /^pages[\\/].+\.(?:[jt]sx|mdx)$/

/** What `id` is to the app: a page only when `pages` lists it (every file under `pages/` while the route table is not known). */
function entryKind(dirs: string[], id: string, pages?: ReadonlySet<string>): string | undefined {
  for (const dir of dirs) {
    if (!id.startsWith(dir + sep)) continue
    const rel = relative(dir, id)
    if (PAGE_FILE.test(rel) && (!pages || pages.has(id))) return "page"
    return ENTRY_KINDS.find(([pattern]) => pattern.test(rel))?.[1]
  }
  return undefined
}

const PURE = /^\/\*#__PURE__\*\/\s*/

/** What a value written at the start of `text` is, or `undefined` when it is a `component$` or cannot be known here (an import). */
function valueKind(text: string, code: string, view: string, follow: boolean): string | undefined {
  const value = text.replace(PURE, "")
  if (value.startsWith("componentQrl(")) return undefined
  if (/^(?:async\s+)?function\b|^class\b/.test(value)) return "function"
  if (/^(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>/.test(value)) return "function"
  if (value.startsWith("{")) return "object"
  if (value.startsWith("[")) return "array"
  if (/^["'`]/.test(value)) return "string"
  if (/^-?\.?\d/.test(value)) return "number"
  if (/^(?:undefined\b|void 0\b)/.test(value)) return "undefined"
  if (/^(?:null|true|false)\b/.test(value)) return "other value"
  const name = /^([\w$]+)\s*(?:;|$)/m.exec(value)?.[1]
  if (name && follow) return bindingKind(name, code, view)
  return "other value"
}

const REGEX_AFTER = new Set("(,=:[!&|?{};+-*%<>~^")
const blank = (text: string): string => text.replace(/[^\n]/g, " ")

/** `code` with each comment written as `;` and the text of each string, template literal and regular expression blanked, the same length. */
function masked(code: string): string {
  let out = ""
  let last = ""
  let depth = 0
  const resumes: number[] = []
  let i = 0
  const text = (quote: string, from: number): number => {
    let j = from
    while (j < code.length && code[j] !== quote) {
      if (code[j] === "\\") j++
      else if (quote === "`" && code[j] === "$" && code[j + 1] === "{") break
      else if (quote !== "`" && code[j] === "\n") break
      j++
    }
    out += blank(code.slice(from, Math.min(j, code.length)))
    if (code[j] === quote) {
      out += quote
      return j + 1
    }
    if (quote === "`" && code[j] === "$") {
      out += "${"
      resumes.push(depth)
      return j + 2
    }
    return j
  }
  while (i < code.length) {
    const c = code[i]!
    if (c === "/" && (code[i + 1] === "/" || code[i + 1] === "*")) {
      const line = code[i + 1] === "/"
      const close = line ? code.indexOf("\n", i) : code.indexOf("*/", i + 2)
      const to = close < 0 ? code.length : line ? close : close + 2
      out += code.slice(i, to).replace(/[^\n]/g, ";")
      i = to
    } else if (c === "*" && code[i + 1] === "/") {
      out += ";;"
      i += 2
    } else if (c === '"' || c === "'" || c === "`") {
      out += c
      i = text(c, i + 1)
      last = c
    } else if (c === "/" && (last === "" || REGEX_AFTER.has(last))) {
      out += c
      let j = i + 1
      let inClass = false
      while (j < code.length && code[j] !== "\n" && (inClass || code[j] !== "/")) {
        if (code[j] === "\\") j++
        else if (code[j] === "[") inClass = true
        else if (code[j] === "]") inClass = false
        j++
      }
      out += blank(code.slice(i + 1, j))
      if (code[j] === "/") out += "/"
      i = j + 1
      last = "/"
    } else {
      if (c === "{") depth++
      else if (c === "}") {
        if (resumes.at(-1) === depth) {
          resumes.pop()
          out += c
          i = text("`", i + 1)
          last = "`"
          continue
        }
        depth--
      }
      out += c
      if (!/\s/.test(c)) last = c
      i++
    }
  }
  return out
}

/** A statement starts at the module's start, a line's, or after `;`, `}` or a comment (written `;`). */
const STATEMENT = "(?:^|[;}\\n])[ \\t]*"

function bindingKind(name: string, code: string, view: string): string | undefined {
  const id = escape(name)
  const declared = new RegExp(`${STATEMENT}(?:export\\s+)?(?:const|let|var)\\s+${id}\\s*=\\s*`).exec(view)
  if (declared) return valueKind(code.slice(declared.index + declared[0].length), code, view, false)
  if (new RegExp(`${STATEMENT}(?:export\\s+)?(?:async\\s+)?(?:function\\s*\\*?|class)\\s+${id}\\b`).test(view))
    return "function"
  if (new RegExp(`${STATEMENT}import\\b[^;]*\\b${id}\\b`).test(view)) return undefined
  return "undefined"
}

const EXPORT_DEFAULT = new RegExp(`${STATEMENT}export\\s+default(?![\\w$])\\s*`)
const EXPORT_LIST = new RegExp(`${STATEMENT}export\\s*\\{[^}]*\\}\\s*(from\\b)?`, "g")

/** `undefined` when the default export of the emitted module is a `component$`, else what it is. */
export function defaultExportFound(code: string): string | undefined {
  const view = masked(code)
  const direct = EXPORT_DEFAULT.exec(view)
  if (direct) return valueKind(code.slice(direct.index + direct[0].length), code, view, true)
  for (const found of view.matchAll(EXPORT_LIST)) {
    const open = found.index + found[0].indexOf("{")
    const names = code.slice(open + 1, code.indexOf("}", open)).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")
    for (const part of names.split(",")) {
      const [local, exported = local] = part.trim().split(/\s+as\s+/)
      if (exported?.trim() !== "default") continue
      return found[1] ? undefined : bindingKind(local!.trim(), code, view)
    }
  }
  return "undefined"
}

/** The optimizer step: one `transformModules` per file, its segment modules kept for the segments plugin. */
export function optimizeStep(ctx: AdapterBuildContext): AdapterTransform {
  const state = stateOf(ctx)
  const client = ctx.target === "client"
  const segments = client && !ctx.dev
  const devClient = client && ctx.dev
  const options = client ? clientOptions(ctx.dev) : SERVER_OPTIONS
  return {
    name: "hamur-qwik-optimize",
    filter: { id: optimizeFilter(ctx) },
    async transform(code, { id }) {
      const library = QWIK_LIBRARY.test(id)
      const source = ctx.dev || library ? code : dropDevOnly(code, "@hamur/adapter-qwik", "markup")
      const replaced = withExperiments(source)
      if (!library && (CORE_DIST.test(id) || (!JSX_FILE.test(id) && !QWIK_CALL.test(replaced))))
        return replaced === code ? null : replaced
      const given = asGiven([ctx.rootDir, ...sourceDirsOf(ctx)], id)
      const path = relative(ctx.rootDir, given).split(sep).join("/")
      const optimizer = await optimizerOf(ctx.rootDir)
      const output = await optimizer.transformModules({
        input: [{ path, code: replaced }],
        srcDir: ctx.rootDir,
        rootDir: ctx.rootDir,
        transpileTs: true,
        transpileJsx: true,
        explicitExtensions: true,
        preserveFilenames: true,
        minify: "simplify",
        sourceMaps: ctx.dev,
        mode: ctx.dev ? "dev" : "prod",
        isServer: !client,
        ...options,
      })
      const errors = output.diagnostics.filter((diagnostic) => diagnostic.category !== "warning")
      if (errors.length) throw new DiagnosticError("HAMUR_E4703", errors.map(diagnosticLine).join("\n"))
      for (const warning of output.diagnostics.filter((diagnostic) => diagnostic.category === "warning"))
        useLogger("qwik").warn(diagnosticLine(warning))
      const parent = output.modules.find((module) => module.segment === null)
      if (!parent) throw new Error(`@hamur/adapter-qwik: the optimizer emitted no module for ${path}`)
      if (!library) {
        if (client && output.modules.some((module) => SERVER_QRL.test(module.code)))
          throw new DiagnosticError(
            "HAMUR_E4704",
            `${path}: server$ is Qwik Router's; call a handler through #server instead`,
          )
        const kind = entryKind(sourceDirsOf(ctx), given, pageFilesOf(ctx))
        const found = kind && defaultExportFound(parent.code)
        if (kind && found)
          throw new DiagnosticError(
            "HAMUR_E4705",
            `${path}: the default export of a Qwik ${kind} must be a component$ (found: ${found})`,
          )
      }
      if (segments) {
        state.files.set(id, parent.code)
        for (const module of output.modules) {
          if (!module.segment) continue
          const file = segmentPath(join(dirname(id), basename(module.path)))
          state.segments.set(file, {
            code: rebaseImports(module.code, dirname(id), dirname(file)),
            symbol: module.segment.name,
            origin: path,
            file: id,
            ctxKind: module.segment.ctxKind,
            ctxName: module.segment.ctxName,
            parent: module.segment.parent,
          })
        }
      }
      const core = CORE_DIST.test(id)
      if (devClient) {
        const app = !library && !id.startsWith(OWN_DIR + sep)
        const code = devClientCode(parent.code, path, { core, app, hmr: ctx.hmr })
        return { code, loader: "js", ...(!core && parent.map ? { map: parent.map } : {}) }
      }
      return { code: parent.code, loader: "js", ...(ctx.dev && parent.map ? { map: parent.map } : {}) }
    },
  }
}
