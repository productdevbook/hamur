import { realpathSync } from "node:fs"
import { join, posix, relative, win32 } from "node:path"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { dropDevOnly } from "hamur/adapter/build"
import { slashPath } from "hamur/kit"
import { locateJsx } from "./jsx-locator.ts"

const HMR_RUNTIME = join(import.meta.dir, "runtime/hmr.ts")
const CLIENT_RUNTIME = join(import.meta.dir, "runtime/client.ts")
const HYDRATION_DEV = join(import.meta.dir, "runtime/hydration-dev.ts")
const ROUTE_MODULE = /(^|\/)((pages|layouts)\/|app\.[jt]sx$)/
const WINDOWS = /^[A-Za-z]:[\\/]/
const NODE_MODULES = /[\\/]node_modules[\\/]/
const SIGNATURE_CALL = /\b(use[A-Z]\w*)\s*(?:<[^>]*>)?\s*\(/g
const SIGNATURE_ARGUMENTS = new Set(["useState", "useReducer"])
const ARROW = String.raw`(?:async\s*)?(?:\((?:[^()]|\([^()]*\))*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]+)?=>`
const DEFAULT_FUNCTION = /^export default (async )?function\b\s*([A-Za-z_$][\w$]*)?/m
const DEFAULT_ARROW = new RegExp(String.raw`^export default (?=${ARROW})`, "m")
const DEFAULT_NAME = /^export default ([A-Z][\w$]*)\s*;?\s*$/m
const DEFAULT_ANY = /^export default /m
const NAMED_FUNCTION = /^export function ([A-Z][\w$]*)(?=\s*[<(])/gm
const NAMED_CONST = new RegExp(
  String.raw`^export const ([A-Z][\w$]*)(?=(?:\s*:[^=]+)?\s*=\s*(?:function\b|${ARROW}))`,
  "gm",
)
/** A JSX tag or fragment: `<` not preceded by an identifier, `)`, `]` or `.` (generics, comparisons). */
const JSX = /(?<![\w$)\].])<(?:[A-Za-z][\w.:-]*(?=[\s/>])|>)/
const TOP_LEVEL = /^(?:export|import|const|let|var|function|class|async\s+function|interface|type)\b/m
/** Imports whose namespace says nothing about code: styles, assets, data and Hamur's own virtual modules. */
const NOT_A_MODULE =
  /^#hamur\/|\.(?:css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|avif|ico|json|txt|md|wasm|html)(?:\?.*)?$|\?/i
const BINDING = /(?:const|let|var)\s+(\[[^\]]*\]|\{[^}]*\}|[\w$]+)\s*(?::[^=;]+)?=\s*$/

/** From `start` to the next top-level statement: the declaration a match belongs to. */
function declaration(source: string, start: number): string {
  const line = source.indexOf("\n", start)
  if (line === -1) return source.slice(start)
  const next = source.slice(line + 1).search(TOP_LEVEL)
  return source.slice(start, next === -1 ? source.length : line + 1 + next)
}

/** The text inside the parentheses opening at `open`, strings skipped. */
function argumentsAt(source: string, open: number): string {
  let depth = 0
  let quote = ""
  for (let i = open; i < source.length; i++) {
    const char = source[i]
    if (quote) {
      if (char === "\\") i++
      else if (char === quote) quote = ""
    } else if (char === '"' || char === "'" || char === "`") quote = char
    else if (char === "(") depth++
    else if (char === ")" && --depth === 0) return source.slice(open + 1, i)
  }
  return source.slice(open + 1)
}

/**
 * One `<binding>=<call>` entry per call in source order; the calls in `withArguments`
 * also carry their arguments, so reordering or swapping two of them changes the signature.
 */
export function refreshSignature(source: string, calls: RegExp, withArguments: ReadonlySet<string>): string {
  const entries: string[] = []
  for (const match of source.matchAll(calls)) {
    const name = match[1]!
    const binding = source.slice(Math.max(0, match.index - 200), match.index).match(BINDING)?.[1] ?? ""
    const args = withArguments.has(name) ? `(${argumentsAt(source, match.index + match[0].length - 1)})` : ""
    entries.push(`${binding}=${name}${args}`.replace(/\s+/g, " "))
  }
  return entries.join(";")
}

export interface RefreshOptions {
  /** Path relative to `rootDir`, also the module's key in the hot runtime. */
  id: string
  /** Pages, layouts and `app.<ext>` accept themselves even with other exports (`meta`). */
  route: boolean
  runtime?: string
}

export interface RefreshResult {
  code: string
  signature: string
  accepted: boolean
}

/**
 * Wraps every component export in the hot runtime and bakes the module's refresh signature. A component is
 * a capitalised function or arrow whose declaration renders JSX. Its binding stays the module's own (a hoisted
 * `function` or a `let`) and is reassigned to the wrapper at the end, so the export, a circular importer and the
 * module's other components all see the wrapper once the module has run.
 */
export function refreshTransform(source: string, { id, route, runtime = HMR_RUNTIME }: RefreshOptions): RefreshResult {
  const { exports, imports } = new Bun.Transpiler({ loader: "tsx" }).scan(source)
  const dependencies = [
    ...new Set(
      imports
        .filter(({ kind, path }) => kind === "import-statement" && !NOT_A_MODULE.test(path))
        .map(({ path }) => path),
    ),
  ]
  const signature = refreshSignature(source, SIGNATURE_CALL, SIGNATURE_ARGUMENTS)
  const components = new Map<string, string>()
  const renders = (text: string, at: number) => JSX.test(declaration(text, at))
  let body = source.replace(NAMED_FUNCTION, (match, name: string, at: number, text: string) =>
    renders(text, at) ? (components.set(name, name), `function ${name}`) : match,
  )
  body = body.replace(NAMED_CONST, (match, name: string, at: number, text: string) =>
    renders(text, at) ? (components.set(name, name), `let ${name}`) : match,
  )
  const fn = body.match(DEFAULT_FUNCTION)
  const named = body.match(DEFAULT_NAME)?.[1]
  const declared = (name: string) => {
    const at = body.search(
      new RegExp(String.raw`^(?:async\s+)?function\s+${name}\b|^(?:const|let|var)\s+${name}\b`, "m"),
    )
    return at !== -1 && renders(body, at)
  }
  if (fn?.[2] && (route || renders(body, fn.index!))) {
    body = body.replace(DEFAULT_FUNCTION, `${fn[1] ?? ""}function ${fn[2]}`)
    components.set("default", fn[2])
  } else if (
    route
      ? DEFAULT_ANY.test(body)
      : (fn && renders(body, fn.index!)) ||
        (DEFAULT_ARROW.test(body) && renders(body, body.search(DEFAULT_ARROW))) ||
        (named !== undefined && declared(named))
  ) {
    body = body.replace(DEFAULT_ANY, "let __hamurDefault = ")
    components.set("default", "__hamurDefault")
  }
  if (components.size === 0) return { code: source, signature: "", accepted: false }
  const accepted = route || exports.every((name) => components.has(name))
  const names = [...components]
  return {
    signature,
    accepted,
    code: [
      // the imports share the module's first line, so every source line keeps its number
      `${[`import { hotModule as __hamurHot } from ${JSON.stringify(runtime)};`, ...dependencies.map((path, index) => `import * as __hamurDep${index} from ${JSON.stringify(path)};`)].join(" ")} ${body}`,
      `const __hamurMod = __hamurHot(import.meta.hot ? import.meta.hot.data.hamur : undefined, ${JSON.stringify(id)}, ${JSON.stringify(signature)}, ${JSON.stringify(String(Bun.hash(source)))}, [${dependencies.map((_, index) => `__hamurDep${index}`).join(", ")}]);`,
      `if (import.meta.hot) import.meta.hot.data.hamur = __hamurMod;`,
      ...names.map(([name, local]) => `${local} = __hamurMod.component(${JSON.stringify(name)}, ${local});`),
      `export { ${names.map(([name, local]) => (name === local ? name : `${local} as ${name}`)).join(", ")} };`,
      `__hamurMod.commit();`,
      ...(accepted ? [`if (import.meta.hot) import.meta.hot.accept();`] : []),
    ].join("\n"),
  }
}

/** The module's path relative to `rootDir` when it is an app source (not under `node_modules` or the build dir). */
export function appModuleId(rootDir: string, buildDir: string): (path: string) => string | undefined {
  const at = WINDOWS.test(rootDir) ? win32 : posix
  let real = rootDir
  try {
    real = realpathSync(rootDir)
  } catch {}
  const roots = [...new Set([rootDir, real])]
  const build = slashPath(at.relative(rootDir, buildDir))
  const inBuild = (id: string) =>
    build !== "" && !build.startsWith("..") && (id === build || id.startsWith(`${build}/`))
  return (path) => {
    if (NODE_MODULES.test(path)) return undefined
    for (const root of roots) {
      const id = slashPath(at.relative(root, path))
      if (!id.startsWith("..") && !at.isAbsolute(id)) return inBuild(id) ? undefined : id
    }
    return undefined
  }
}

// Bun's dev bundler gets no `jsx` config, so it would import react/jsx-dev-runtime.
export function preactPlugin(ctx: AdapterBuildContext): AdapterTransform {
  const appModule = appModuleId(ctx.rootDir, ctx.buildDir)
  return {
    name: `hamur-preact-${ctx.target}`,
    filter: { id: /\.[jt]sx$/ },
    transform(code, { id: path }) {
      if (NODE_MODULES.test(path)) return undefined
      let source = code
      const id = appModule(path)
      const layerRoute = id === undefined ? slashPath(relative(ctx.rootDir, path)) : undefined
      if (ctx.hmr && id !== undefined) source = refreshTransform(source, { id, route: ROUTE_MODULE.test(id) }).code
      else if (ctx.hmr && layerRoute !== undefined && ROUTE_MODULE.test(layerRoute))
        source = refreshTransform(source, { id: layerRoute!, route: true }).code
      return `/** @jsxImportSource preact */ ${source}`
    },
  }
}

/** The source locator: in `hamur dev`, each app component's root host element gets `data-hamur-src`, on the server and in the client alike. */
export function preactLocatorPlugin(ctx: AdapterBuildContext): AdapterTransform {
  const appModule = appModuleId(ctx.rootDir, ctx.buildDir)
  return {
    name: `hamur-preact-locator-${ctx.target}`,
    filter: { id: /\.[jt]sx$/ },
    transform(code, { id }) {
      const file = appModule(id)
      if (file === undefined) return undefined
      const located = locateJsx(code, file)
      return located === code ? undefined : located
    },
  }
}

/** A production build empties the children of every `<DevOnly>` imported from `@hamur/adapter-preact`. */
export function preactProductionPlugin(ctx: AdapterBuildContext): AdapterTransform {
  return {
    name: `hamur-preact-production-${ctx.target}`,
    filter: { id: /\.[jt]sx$/ },
    transform(code, { id }) {
      if (NODE_MODULES.test(id)) return undefined
      const contents = dropDevOnly(code, "@hamur/adapter-preact", "markup")
      return contents === code ? undefined : contents
    },
  }
}

/** In `hamur dev` the client runtime imports `preact/debug` first, so Preact's devtools hooks are set before the first render; a build adds nothing. */
export function preactDebugPlugin(): AdapterTransform {
  return {
    name: "hamur-preact-debug",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import "preact/debug"; ${code}`,
  }
}

/** In `hamur dev` the client runtime imports `runtime/hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function preactHydrationPlugin(): AdapterTransform {
  return {
    name: "hamur-preact-hydration",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import ${JSON.stringify(HYDRATION_DEV)}; ${code}`,
  }
}
