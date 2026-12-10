import { createHash } from "node:crypto"
import { dirname, join, resolve } from "node:path"
import type { BunPlugin } from "bun"
import type { Adapter, AdapterBuildContext, RenderImportsInput } from "hamur/adapter"
import { addDevServerHandler, DiagnosticError, useHamur } from "hamur/kit"
import type { RouteRecord } from "hamur/kit"
import {
  builtClient,
  builtClients,
  builtPublicPath,
  clientComponentsOf,
  freshState,
  mappingOf,
  setClientComponents,
  setMapping,
  setPageFiles,
  setSourceDirs,
  type Segment,
} from "./build-state.ts"
import type { QwikSymbolManifest } from "./manifest.ts"
import { SEGMENT, segmentPath } from "./optimize.ts"

const NAMESPACE = "hamur-qwik"
const DEV_MODULE = join(import.meta.dir, "dev.ts")
const SYMBOL_PATH = /^\/_hamur\/qwik\/(\w+)\.js$/
const CLIENT_COMPONENTS = /^@hamur\/adapter-qwik\/client-components$/
const SYMBOL_HEADERS = { "content-type": "text/javascript", "cache-control": "no-store" }

/**
 * The module a dev client's `/_hamur/qwik/<symbol>.js` import gets: the segment once a module of the page registered it.
 * Qwik's loader can import it on a click before the page's modules have created the registry, so it waits for that too.
 */
export const symbolModule = (symbol: string): string =>
  [
    "const until = Date.now() + 10000;",
    "while (!globalThis.__hamurQwik) {",
    `  if (Date.now() > until) throw new Error("Qwik symbol ${symbol}: the page's modules did not load");`,
    "  await new Promise((resolve) => setTimeout(resolve, 10));",
    "}",
    `export const ${symbol} = await globalThis.__hamurQwik.get(${JSON.stringify(symbol)});`,
    "",
  ].join("\n")

/** The first 8 hex characters of the SHA-256 of the sorted mapping. */
export const manifestHashOf = (mapping: Record<string, string>): string =>
  createHash("sha256")
    .update(JSON.stringify(Object.entries(mapping).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))))
    .digest("hex")
    .slice(0, 8)

/**
 * `symbol → chunk file` for every segment of the client graph: a segment is in the graph when its path is a key of the
 * metafile's `inputs` (resolved against `cwd`), and its chunk is the output whose `exports` name it.
 */
export function symbolMapping(
  segments: Map<string, Segment>,
  metafile: Bun.BuildMetafile,
  cwd: string,
): QwikSymbolManifest {
  const inGraph = new Set(Object.keys(metafile.inputs).map((key) => resolve(cwd, key)))
  const chunkOf = new Map<string, string>()
  for (const [key, output] of Object.entries(metafile.outputs))
    for (const name of output.exports) if (!chunkOf.has(name)) chunkOf.set(name, key.replace(/^\.\//, ""))
  const found: Array<[string, string]> = []
  const missing: string[] = []
  for (const [path, segment] of segments) {
    if (!inGraph.has(path)) continue
    const chunk = chunkOf.get(segment.symbol)
    if (chunk) found.push([segment.symbol, chunk])
    else missing.push(`@hamur/adapter-qwik: segment ${segment.symbol} of ${segment.origin} is in no client chunk`)
  }
  if (missing.length) throw new Error(missing.join("\n"))
  const mapping = Object.fromEntries(found.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  return { manifestHash: manifestHashOf(mapping), mapping }
}

/** The `$` functions whose segments run while Qwik renders a component in the browser, before the paint. */
export const RENDER_CONTEXTS: ReadonlySet<string> = new Set([
  "component$",
  "useTask$",
  "useComputed$",
  "createComputed$",
  "useResource$",
  "useSerializer$",
  "useStyles$",
  "useStylesScoped$",
])

/**
 * `Adapter.renderImports`: each render segment of the client graph under the module that holds its `qrl(() => import(…))`, the file
 * it was cut from or the segment it was cut from, by the metafile's `inputs` keys.
 */
export function renderImports({ metafile, cwd }: RenderImportsInput): Record<string, string[]> {
  const keyOf = new Map(Object.keys(metafile.inputs).map((key) => [resolve(cwd, key), key]))
  const state = builtClients().find((candidate) => [...candidate.segments.keys()].some((path) => keyOf.has(path)))
  if (!state) return {}
  const pathOf = new Map([...state.segments].map(([path, segment]) => [segment.symbol, path]))
  const found = new Map<string, Set<string>>()
  for (const [path, segment] of state.segments) {
    if (segment.ctxKind !== "function" || !RENDER_CONTEXTS.has(segment.ctxName)) continue
    const key = keyOf.get(path)
    const holder = segment.parent === null ? segment.file : pathOf.get(segment.parent)
    const importer = holder === undefined ? undefined : keyOf.get(holder)
    if (key === undefined || importer === undefined) continue
    const targets = found.get(importer) ?? new Set<string>()
    targets.add(key)
    found.set(importer, targets)
  }
  return Object.fromEntries([...found].map(([importer, targets]) => [importer, [...targets].sort()]))
}

function manifestModule(ctx: AdapterBuildContext): string {
  if (ctx.dev)
    return `export const manifest = ${JSON.stringify({ manifestHash: "dev", mapping: {} })};\nexport const publicPath = "";\n`
  const manifest = mappingOf(ctx.buildDir)
  if (!manifest && ctx.target === "server")
    throw new Error(
      "@hamur/adapter-qwik: the server build needs the symbol mapping of the client build, which has not run",
    )
  return `export const manifest = ${JSON.stringify(manifest ?? { manifestHash: "", mapping: {} })};\nexport const publicPath = ${JSON.stringify(builtPublicPath(ctx.buildDir) ?? "")};\n`
}

/** Where the registry of the client-only components lives: under `client-components`, where the build resolves an import of a component's file to the file itself. */
const registryFile = (buildDir: string): string => join(buildDir, "client-components", "registry.js")

/** `name → () => import(file)` of every client-only component, which a page the server rendered uses to load one by the name its markup carries. */
const registryModule = (buildDir: string): string =>
  `export default {\n${clientComponentsOf(buildDir)
    .map(({ name, file }) => `  ${JSON.stringify(name)}: () => import(${JSON.stringify(file)}),\n`)
    .join("")}};\n`

/** Answers `@qwik.dev/core/build` and `@hamur/adapter-qwik/manifest` in every build, and the segment modules from memory in a client build. */
export function segmentsPlugin(ctx: AdapterBuildContext): BunPlugin {
  const state = freshState(ctx)
  const server = ctx.target === "server"
  return {
    name: "hamur-qwik-segments",
    setup(build) {
      build.onResolve({ filter: /^@qwik\.dev\/core\/build$/ }, () => ({ path: "build", namespace: NAMESPACE }))
      build.onResolve({ filter: /^@hamur\/adapter-qwik\/manifest$/ }, () => ({
        path: "manifest",
        namespace: NAMESPACE,
      }))
      build.onResolve({ filter: CLIENT_COMPONENTS }, () =>
        server
          ? { path: "client-components", namespace: NAMESPACE }
          : { path: registryFile(ctx.buildDir), namespace: "file" },
      )
      build.onLoad({ filter: /^client-components$/, namespace: NAMESPACE }, () => ({
        loader: "js",
        contents: "export default {};\n",
      }))
      if (!server)
        build.onLoad({ filter: /[\\/]client-components[\\/]registry\.js$/, namespace: "file" }, ({ path }) =>
          path === registryFile(ctx.buildDir) ? { loader: "js", contents: registryModule(ctx.buildDir) } : undefined,
        )
      build.onLoad({ filter: /^(?:build|manifest)$/, namespace: NAMESPACE }, ({ path }) => ({
        loader: "js",
        contents:
          path === "build"
            ? `export const isServer = ${server}, isBrowser = ${!server}, isDev = ${ctx.dev};\n`
            : manifestModule(ctx),
      }))
      if (!server && ctx.dev)
        build.onResolve({ filter: /^@hamur\/adapter-qwik\/dev$/ }, () => ({ path: DEV_MODULE, namespace: "file" }))
      if (server || ctx.dev) return
      build.onResolve({ filter: SEGMENT }, ({ path, importer }) => {
        if (!importer) return undefined
        const absolute = segmentPath(resolve(dirname(importer), path))
        return state.segments.has(absolute) ? { path: absolute, namespace: "file" } : undefined
      })
      build.onLoad({ filter: SEGMENT, namespace: "file" }, ({ path }) => {
        const segment = state.segments.get(path)
        return segment ? { contents: segment.code, loader: "js" } : undefined
      })
    },
  }
}

/** Every component file the route table names: pages, children, slots with their defaults and intercepts, and the files a record's boundaries, template and not-found point at. */
export function routeFiles(routes: RouteRecord[], files = new Set<string>()): Set<string> {
  for (const route of routes) {
    for (const file of [route.file, route.template, route.error, route.pending, route.notFound, route.outletNotFound])
      if (file) files.add(file)
    routeFiles(route.children, files)
    for (const slot of Object.values(route.slots ?? {})) {
      if (slot.default) files.add(slot.default)
      routeFiles(slot.routes, files)
      routeFiles(slot.intercepts, files)
    }
  }
  return files
}

export const qwikHooks: NonNullable<Adapter["hooks"]> = {
  "pages:extend": (routes) => setPageFiles(useHamur().options.buildDir, routeFiles(routes)),
  "modules:done": () => {
    const { buildDir, srcDir, layers, dev, app } = useHamur().options
    setSourceDirs(buildDir, [srcDir, ...layers.map((layer) => layer.srcDir)])
    const hamur = useHamur()
    setClientComponents(buildDir, () => hamur.clientComponents ?? [])
    if (!dev) return
    addDevServerHandler({
      route: "/_hamur/qwik",
      handler: (request) => {
        if (request.method !== "GET" && request.method !== "HEAD") return undefined
        const path = new URL(request.url).pathname.slice(app.baseURL.replace(/\/+$/, "").length)
        const symbol = SYMBOL_PATH.exec(path)?.[1]
        return symbol ? new Response(symbolModule(symbol), { headers: SYMBOL_HEADERS }) : undefined
      },
    })
  },
  "build:before": () => {
    const { build, dev } = useHamur().options
    if (!dev && (build.clientBundle === "single" || build.clientBundle === "inline"))
      throw new DiagnosticError(
        "HAMUR_E4706",
        `@hamur/adapter-qwik: build.clientBundle ${JSON.stringify(build.clientBundle)} cannot build a Qwik app: each segment is a chunk of its own, loaded on its first event. Set build.clientBundle to "split"`,
      )
  },
  "build:manifest": (manifest, client) => {
    const { buildDir } = useHamur().options
    setMapping(
      buildDir,
      symbolMapping(builtClient(buildDir)?.segments ?? new Map(), client.metafile, process.cwd()),
      manifest.publicPath ?? "",
    )
  },
}
