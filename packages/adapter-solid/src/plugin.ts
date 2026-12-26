import { transformAsync } from "@babel/core"
import presetTypescript from "@babel/preset-typescript"
import solidBabel from "@solidjs/babel-plugin"
import { readFileSync, realpathSync } from "node:fs"
import { dirname, join, posix, relative, win32 } from "node:path"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { dropDevOnly } from "hamur/adapter/build"
import { mask, slashPath } from "hamur/kit"
import { locateJsx } from "./jsx-locator.ts"
import { mdxDynamicTags } from "./mdx-tags.ts"

const HMR_RUNTIME = join(import.meta.dir, "runtime/hmr.ts")
const PORTAL_RUNTIME = slashPath(join(import.meta.dir, "runtime/portal.ts"))
const CLIENT_RUNTIME = join(import.meta.dir, "runtime/client.ts")
const HYDRATION_DEV = join(import.meta.dir, "runtime/hydration-dev.ts")
const WEB_IMPORT = /^import\s*\{([^}]*)\}\s*from\s*(["'])@solidjs\/web\2;?/gm
const PORTAL_SPECIFIER = /^Portal(?:\s+as\s+[\w$]+)?$/
const SHIM = join(import.meta.dir, "runtime/hmr-solid.ts")
const ROUTE_MODULE = /(^|\/)((pages|layouts)\/|app\.[jt]sx$)/
const WINDOWS = /^[A-Za-z]:[\\/]/
const NODE_MODULES = /[\\/]node_modules[\\/]/
const SIGNATURE_CALL = /\b(createSignal|createStore)\s*(?:<[^>]*>)?\s*\(/g
const SIGNATURE_ARGUMENTS = new Set(["createSignal", "createStore"])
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

function hasSibling(source: string): boolean {
  let depth = 0
  for (const char of mask(source.slice(source.indexOf("=") + 1), { jsx: true })) {
    if ("([{".includes(char)) depth++
    else if (")]}".includes(char)) depth--
    else if (depth === 0 && (char === "," || char === ";")) return char === ","
  }
  return false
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
    renders(text, at) && !hasSibling(declaration(text, at)) ? (components.set(name, name), `let ${name}`) : match,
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
      `import { hotModule as __hamurHot } from ${JSON.stringify(runtime)};`,
      ...dependencies.map((path, index) => `import * as __hamurDep${index} from ${JSON.stringify(path)};`),
      body,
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

/** The id `refreshTransform` gives an app's or a layer's `.tsx` or `.jsx` module, and whether it is a route's; `undefined` for any other file. */
function hotModules({ rootDir, buildDir }: Pick<AdapterBuildContext, "rootDir" | "buildDir">) {
  const appModule = appModuleId(rootDir, buildDir)
  return (path: string): { id: string; route: boolean } | undefined => {
    if (NODE_MODULES.test(path) || !/\.[jt]sx$/.test(path)) return undefined
    const id = appModule(path)
    if (id !== undefined) return { id, route: ROUTE_MODULE.test(id) }
    const layerRoute = slashPath(relative(rootDir, path))
    return ROUTE_MODULE.test(layerRoute) ? { id: layerRoute, route: true } : undefined
  }
}

/** Resolves the `solid-js` of every module `refreshTransform` wraps to the dev shim; `solidDevBuild` has written its file by then. */
export function solidShim(ctx: Pick<AdapterBuildContext, "rootDir" | "buildDir">): Bun.BunPlugin {
  const hotModule = hotModules(ctx)
  return {
    name: "hamur-solid-shim",
    setup(build) {
      const solid = solidDevFiles(ctx.rootDir)["solid-js"]!
      build.onResolve({ filter: new RegExp(`^${solid.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }, ({ importer }) =>
        hotModule(importer) ? { path: SHIM } : undefined,
      )
    },
  }
}

/** The server build takes `Portal` from the adapter, because @solidjs/web's server `Portal` renders nothing. */
export function serverPortal(code: string): string {
  return code.replace(WEB_IMPORT, (statement, list: string) => {
    const specifiers = list
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
    const portal = specifiers.find((part) => PORTAL_SPECIFIER.test(part))
    if (!portal) return statement
    const rest = specifiers.filter((part) => part !== portal)
    const own = `import { ${portal} } from ${JSON.stringify(PORTAL_RUNTIME)};`
    return rest.length ? `import { ${rest.join(", ")} } from "@solidjs/web";\n${own}` : own
  })
}

export async function compileSolid(path: string, input: string, target: "client" | "server"): Promise<string> {
  const source = path.endsWith(".mdx") ? await mdxDynamicTags(path, input) : input
  const result = await transformAsync(source, {
    filename: path,
    babelrc: false,
    configFile: false,
    plugins: [
      [solidBabel, { moduleName: "@solidjs/web", generate: target === "server" ? "ssr" : "dom", hydratable: true }],
    ],
    presets: [presetTypescript],
  })
  if (!result?.code) throw new Error(`Babel produced no output for ${path}`)
  return target === "server" ? serverPortal(result.code) : result.code
}

export function solidPlugin({ target, dev, hmr, rootDir, buildDir }: AdapterBuildContext): AdapterTransform {
  const hot = hmr && target === "client"
  const appModule = appModuleId(rootDir, buildDir)
  const hotModule = hotModules({ rootDir, buildDir })
  return {
    name: `hamur-solid-${target}`,
    filter: { id: /\.(?:[jt]sx|mdx)$/ },
    async transform(code, { id: path }) {
      if (NODE_MODULES.test(path)) return undefined
      const mdx = path.endsWith(".mdx")
      let source = code
      try {
        if (!mdx) {
          if (!dev) source = dropDevOnly(source, "@hamur/adapter-solid", "markup")
          else {
            const file = appModule(path)
            if (file !== undefined) source = locateJsx(source, file)
          }
        }
        const module = hot ? hotModule(path) : undefined
        if (module) source = refreshTransform(source, module).code
        return { code: await compileSolid(path, source, target), loader: "js" }
      } catch (failure) {
        // Refresh can fail during the scan or move the token before Babel sees it.
        const error =
          !mdx && (dev || source !== code)
            ? await compileSolid(path, code, target).then(
                () => undefined,
                (original: unknown) => original,
              )
            : failure
        const at = (error as { loc?: { line: number; column: number } })?.loc
        if (!at || !(error instanceof Error)) throw failure
        throw Object.assign(error, {
          pluginLocation: {
            file: path,
            line: at.line,
            column: at.column,
            lineText: code.split(/\r?\n/)[at.line - 1],
            length: 1,
          },
        })
      }
    },
  }
}

const DEV_CONDITIONS = new Set(["browser", "development", "import", "default"])
const SOLID_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(solid-js(?:\/internal)?|@solidjs\/(?:web|signals))\2/g

function exportTarget(target: unknown): string | undefined {
  if (typeof target === "string") return target
  if (target === null || typeof target !== "object") return undefined
  for (const [condition, value] of Object.entries(target)) {
    if (!DEV_CONDITIONS.has(condition)) continue
    const found = exportTarget(value)
    if (found !== undefined) return found
  }
  return undefined
}

/** The file each Solid specifier has under the `browser` and `development` conditions, read from its package's `exports`, with `/` between its segments because it is written into an import; `@solidjs/signals` is the one `solid-js` depends on. */
export function solidDevFiles(rootDir: string): Record<string, string> {
  const solid = Bun.resolveSync("solid-js/package.json", rootDir)
  const manifests: Record<string, string> = {
    "solid-js": solid,
    "@solidjs/web": Bun.resolveSync("@solidjs/web/package.json", rootDir),
    "@solidjs/signals": Bun.resolveSync("@solidjs/signals/package.json", dirname(solid)),
  }
  const files: Record<string, string> = {}
  for (const [specifier, name, subpath] of [
    ["solid-js", "solid-js", "."],
    ["solid-js/internal", "solid-js", "./internal"],
    ["@solidjs/web", "@solidjs/web", "."],
    ["@solidjs/signals", "@solidjs/signals", "."],
  ] as const) {
    const manifest = manifests[name]!
    const { exports } = JSON.parse(readFileSync(manifest, "utf8")) as { exports: Record<string, unknown> }
    const target = exportTarget(exports[subpath])
    if (target === undefined) throw new Error(`${name} has no development build for ${specifier}`)
    files[specifier] = slashPath(join(dirname(manifest), target))
  }
  return files
}

/** In `hamur dev` every import of `solid-js`, `@solidjs/web` and `@solidjs/signals`, in the app, the adapter and other packages alike, reaches the development build, so one Solid runs and its devtools hooks exist. */
export function solidDevBuild({ rootDir }: AdapterBuildContext): AdapterTransform {
  let files: Record<string, string> | undefined
  return {
    name: "hamur-solid-development",
    filter: { id: /\.(?:[cm]?[jt]sx?|mdx)$/ },
    transform(code, { id }) {
      if (!code.includes("solid-js") && !code.includes("@solidjs/")) return undefined
      files ??= solidDevFiles(rootDir)
      const found = files
      const visible = mask(code, { jsx: /\.(?:[jt]sx|mdx)$/.test(id) })
      const contents = code.replace(
        SOLID_IMPORT,
        (match, head: string, quote: string, specifier: string, at: number) =>
          visible.startsWith(head + quote, at) ? `${head}${quote}${found[specifier]}${quote}` : match,
      )
      return contents === code ? undefined : contents
    },
  }
}

/** In `hamur dev` the client runtime imports `runtime/hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function solidHydrationPlugin(): AdapterTransform {
  return {
    name: "hamur-solid-hydration",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import ${JSON.stringify(HYDRATION_DEV)}; ${code}`,
  }
}
