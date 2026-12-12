import { nodeReadsMaps } from "./defines.ts"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import {
  entryOf,
  exportsMetrics,
  findPreset,
  getPreset,
  passwordEntry,
  resolveFeatures,
  runtimeName,
  serverTargetOf,
} from "../presets/index.ts"
import { declaresKvNamespace, usesAssetsBinding, usesSocketObject } from "../presets/cloudflare-output.ts"
import { readLiterals } from "../scan/page-meta.ts"
import { pluginName, pluginsFor } from "../scan/plugins.ts"
import { kitState } from "../kit/context.ts"
import type { RouteRecord } from "../scan/types.ts"
import { serializeSchema } from "../server/graphql/schema.ts"
import type { StorageMount } from "../config/types.ts"
import { isPlainObject } from "../shared/merge.ts"
import { builtInName, driverFile, driverLabel, isStorageMount, mountLayers } from "../storage/built-in.ts"
import { redirectEntries } from "../config/redirects.ts"
import { minifyHtml } from "../shared/minify-html.ts"
import { redirectKey } from "../shared/redirects.ts"
import { appRules, hasIsrRule, type RouteRuleTable } from "../shared/route-rules.ts"
import { appGlobal, globalAccess, scopedApp } from "../shared/app-id.ts"
import { asksKeepAlive, asksTransition, asksViewTransition, type ClientFeatures } from "../app/features.ts"
import type { HamurContext } from "./context.ts"
import { graphqlErrorReport } from "./graphql.ts"
import { operationBinding } from "./graphql-operations.ts"
import { clientPaths, pagePatterns, payloadPatterns, scanPublicFiles } from "./client-paths.ts"
import { readsPayloadFiles } from "./payload-files.ts"
import { doorFiles, doorTable, functionTableModule, serverExports, serverRootOrder } from "./functions.ts"
import type { McpMetadataRecord } from "../server/mcp/metadata.ts"
import { SERVER_COMPONENTS_MODULE } from "./import-guard.ts"
import { markdownComponentsModule } from "./markdown-pages.ts"
import { assetsPath } from "./shared.ts"
import { graphSpecifier } from "./chunks.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { FIXED_PARAMS_PLACEHOLDER } from "./fixed-params.ts"
import { SHELLS_PLACEHOLDER } from "./shells.ts"
import { hasShellRule } from "../shared/shells.ts"
import { ISR_SEED_PRESETS } from "../presets/isr-seeds.ts"
import { EMBEDDED_KEY } from "../presets/embedded-key.ts"
import { isrBypassToken } from "../presets/vercel-isr.ts"
import { sharedClientFiles } from "../presets/static-routes.ts"
import { findLayered, publicDirs, sourceDirs } from "./layers.ts"
import { serverAssetsModule } from "./server-assets.ts"
import { transportModule } from "./transport.ts"
import { parseCron } from "../server/cron.ts"
import { readsEnv } from "../server/storage/secrets.ts"
import { withTrustedTypes } from "../runtime/csp.ts"
import { headWithManifest } from "../shared/manifest.ts"
import { iconLinks } from "./icons.ts"
import { metadataImageMeta, pageKeyOf, scanMetadataImages } from "./metadata-images.ts"
import { platformQueue, queueBinding, scheduledTaskTable, tasksModule } from "./tasks.ts"
import { AUTHZ_POLICIES_MODULE, authzEntry, authzModule } from "./authz.ts"
import { ENV_SOURCE, envEntryImports, envOption, registerEnvModules } from "./env.ts"
import { templateLoader, type BuildTarget } from "./vfs.ts"
import { realPath } from "./paths.ts"
import { discoversLazily, partitionRoutes } from "./route-manifest.ts"
import { serverBundles, type ServerBundles } from "./server-bundles.ts"
import { FILE_ONLY_MODULE, isFileOnly } from "./file-only.ts"
import { pageComponentFile, prepareServerOnlyPages, wrapsServerPage, writeGenerated } from "./server-only-pages.ts"
import { highlightThemeCss } from "../markdown/highlight/themes.ts"
import {
  isIslandPage,
  islandDirectivesOption,
  islandsRuntimeModule,
  serverIslandsImport,
  serverIslandsOption,
} from "./islands.ts"
import type { ManifestRoute } from "../app/route-manifest.ts"
import pkg from "../../package.json" with { type: "json" }
import { registersServiceWorker, unregistersServiceWorker } from "./service-worker.ts"
import { SYNCED_PATH } from "../server/synced-state.ts"

const RUNTIME = join(import.meta.dir, "../runtime")
const APP_SEARCH_CODEC = join(import.meta.dir, "../app/search-codec.ts")
export const SEARCH_CODEC_FILES = ["search.ts", "search.js", "search.mjs"]
const SHARED_REROUTE = join(import.meta.dir, "../shared/reroute.ts")
export const REROUTE_FILES = ["reroute.ts", "reroute.js", "reroute.mts"]
const rerouteScanner = new Bun.Transpiler({ loader: "ts" })
export const ROUTER_OPTIONS_FILES = ["router.options.ts", "router.options.js", "router.options.mjs"]
const APP_HISTORY = join(import.meta.dir, "../app/history.ts")
const q = JSON.stringify

/** One import per file of `hamur.options.css`, in order; the production build reaches them through `#hamur/app-modules`, `hamur dev` through the client entry (`devGlobalImports`). */
export function globalCssImports(hamur: HamurContext): string[] {
  return [...hamur.options.css, ...highlightCss(hamur)].map((file) => `import ${q(file)};`)
}

/**
 * The dev client entry's global CSS and plugins, written after the app root: Bun's dev server links CSS by walking each file's
 * imports last first (`IncrementalGraph.trace_imports` over the edge list `process_edge_attachment` prepends to), so these
 * stylesheets come before the app root's, as the global CSS does in a build.
 */
export const devGlobalImports = (hamur: HamurContext): string[] => [
  `import middleware from "#hamur/middleware";`,
  `import errorPage from "#hamur/error-page";`,
  `import plugins from "#hamur/plugins";`,
  ...globalCssImports(hamur),
]

/** The theme CSS of `markdown.highlight.theme`, written under the build directory whenever the config sets a theme. */
function highlightCss(hamur: HamurContext): string[] {
  const setting = hamur.options.markdown.highlight
  if (!setting || !setting.theme) return []
  return [writeGenerated(join(hamur.options.buildDir, "markdown", "highlight.css"), highlightThemeCss(setting.theme))]
}

/** The route rules as a JS expression: JSON, with each `RegExp` (a `cors.origin` entry) as a literal. */
export function routeRulesSource(rules: RouteRuleTable): string {
  const marker = `regexp:${crypto.randomUUID()}:`
  const patterns: RegExp[] = []
  const json = JSON.stringify(rules, (_key, value: unknown) =>
    value instanceof RegExp ? `${marker}${patterns.push(value) - 1}` : value,
  )
  return patterns.length
    ? json.replace(new RegExp(`"${marker}(\\d+)"`, "g"), (_, index: string) => String(patterns[Number(index)]))
    : json
}

const namedPackages = new Map<string, { dir: string; name: string } | null>()

/** The package of the nearest `package.json` with a `name` at or above `dir`. */
function namedPackage(dir: string): { dir: string; name: string } | null {
  const known = namedPackages.get(dir)
  if (known !== undefined) return known
  let found: { dir: string; name: string } | null = null
  try {
    const { name } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name?: unknown }
    if (typeof name === "string" && name !== "") found = { dir, name }
  } catch {}
  if (!found && dirname(dir) !== dir) found = namedPackage(dirname(dir))
  namedPackages.set(dir, found)
  return found
}

/**
 * A file as build output and its messages name it, never by the build machine's absolute path: relative to the root, or, below
 * `node_modules` or outside the root (a linked or installed package), as `<package name>/<path inside the package>`.
 */
function shownFile(rootDir: string, file: string): string {
  if (!isAbsolute(file)) return file
  const path = relative(rootDir, file)
  const inside = !path.startsWith("..") && !isAbsolute(path)
  if (inside && !path.split(sep).includes("node_modules")) return path.split(sep).join("/")
  const owner = namedPackage(dirname(file))
  if (owner) return `${owner.name}/${relative(owner.dir, file).split(sep).join("/")}`
  return isAbsolute(path) ? basename(file) : path.split(sep).join("/")
}

const STORAGE = join(import.meta.dir, "../server/storage")
const OPENAPI = join(import.meta.dir, "../server/openapi.ts")
const METRICS = join(import.meta.dir, "../server/telemetry/metrics.ts")
const LOG_OTLP = join(import.meta.dir, "../server/telemetry/otlp-logs.ts")
const CLIENT_REPORTS_SERVER = join(import.meta.dir, "../server/telemetry/client-reports.ts")
const CLIENT_REPORTS_APP = join(import.meta.dir, "../app/client-reports.ts")
const CLIENT_CHUNKS_APP = join(import.meta.dir, "../app/client-chunks.ts")
const CLIENT_TRACES_APP = join(import.meta.dir, "../app/client-traces.ts")
const GRAPHQL_HTTP = join(import.meta.dir, "../server/graphql/http.ts")
const GRAPHQL_PARSER = join(import.meta.dir, "../server/graphql/parser.ts")
const GRAPHQL_VALIDATE = join(import.meta.dir, "../server/graphql/validate.ts")
const GRAPHQL_INTROSPECTION = join(import.meta.dir, "../server/graphql/introspection.ts")
const GRAPHQL_SUBSCRIBE = join(import.meta.dir, "../server/graphql/subscribe.ts")
const APP_ROUTE_PATHS = join(import.meta.dir, "../app/route-paths.ts")
const APP_PARAMS = join(import.meta.dir, "../app/params.ts")
const APP_GRAPHQL = join(import.meta.dir, "../app/graphql.ts")

/** The entry exports of `node-middleware`; each goes through a local name so `fetch` and `handler` do not shadow the global and the app handler of the entry. */
const NODE_MIDDLEWARE_EXPORTS = [
  "const { handler: __hamurListener, fetch: __hamurFetch, close: __hamurClose, middleware: __hamurMiddleware } = __hamurEntry;",
  "export { __hamurListener as handler, __hamurFetch as fetch, __hamurClose as close, __hamurMiddleware as middleware };",
]
const HANDLER_EXPORT_PRESETS = new Set([
  "aws-lambda",
  "lambda-edge",
  "azure-swa",
  "azure-functions",
  "edgeone-pages",
  "stormkit",
])
/** The entry of `aws-lambda`, `lambda-edge`, `azure-swa` and `azure-functions` exports `handler`, which would shadow the app handler of the entry, so it goes through a local name. */
const AWS_LAMBDA_EXPORTS = ["const { handler: __hamurLambda } = __hamurEntry;", "export { __hamurLambda as handler };"]
const TELEMETRY = join(import.meta.dir, "../presets/telemetry.ts")
/** The `fromNodeHandler` bridge, imported by the entry of every preset whose server target is not `browser`. */
const NODE_HANDLER = join(import.meta.dir, "../presets/node-handler.ts")
/** Asks Node to read the server's linked maps; the first import of the entry, so a load-time error of any module is mapped. */
const SOURCE_MAPS = join(import.meta.dir, "../presets/source-maps.ts")
/** Fills `hamur/app`'s server side; imported first, so it is filled before any app module evaluates. */
const APP_SIDE = join(import.meta.dir, "../server/app-side.ts")
/** The preset entry modules that export `entryExports`, so the server entry exports `fetch`, `listen` and `renderPage`: bun, bun-compile, node and the presets that run node's entry. */
const ENTRY_EXPORT_MODULES = new Set(
  ["bun.ts", "bun-compile.ts", "node.ts"].map((file) => join(import.meta.dir, "../presets", file)),
)
/** Each export goes through a local name so `fetch` does not shadow the global in the entry. */
const ENTRY_EXPORTS = [
  "const { fetch: __hamurFetch, listen: __hamurListen, renderPage: __hamurRenderPage } = __hamurEntryExports(handler, __hamurServeOptions);",
  "export { __hamurFetch as fetch, __hamurListen as listen, __hamurRenderPage as renderPage };",
]

/** The schedules a bun or node entry starts after it listens, netlify's cron functions run and (in their Cloudflare form) the cloudflare `scheduled` matches; on cloudflare and vercel also the task queue the entry consumes. */
function scheduledOption(hamur: HamurContext): string {
  const { preset } = hamur.options
  const queue = platformQueue(hamur)
  if (preset === "vercel") return queue ? `, taskQueue: ${q({ name: queue.name })}` : ""
  const table = scheduledTaskTable(hamur).map((entry) =>
    preset === "cloudflare" ? { ...entry, schedule: parseCron(entry.cron).cloudflare } : entry,
  )
  const consumer = preset === "cloudflare" && queue ? `, taskQueue: ${q({ name: queue.name })}` : ""
  return `${table.length ? `, scheduledTasks: ${q(table)}` : ""}${consumer}`
}

/** The vercel entry's `isr` option, the build's bypass token and `app.baseURL`, with an `isr` rule only. */
function isrOption(hamur: HamurContext): string {
  const bypassToken = isrBypassToken(hamur)
  return bypassToken === undefined ? "" : `, isr: ${q({ bypassToken, baseURL: hamur.options.app.baseURL })}`
}

/** The credentials of the preset's own CDN purge; the other hosts' never reach the bundle. */
function cdnPurgeOption(hamur: HamurContext): string {
  const { preset, server } = hamur.options
  const purge = server.cdnPurge
  const host = runtimeName(preset) as keyof typeof purge
  return Object.hasOwn(purge, host) && purge[host] ? `, cdnPurge: ${q(purge[host])}` : ""
}

/** `server.https` and `server.unix`, read by the bun and node entries, and `server.http2` and `server.http3`, read by the bun entries. */
function listenOption(hamur: HamurContext): string {
  const { preset, server } = hamur.options
  if (preset !== "bun" && preset !== "bun-compile" && runtimeName(preset) !== "node") return ""
  const protocols = preset === "bun" || preset === "bun-compile"
  return `${server.https ? `, https: ${q(server.https)}` : ""}${server.unix ? `, unix: ${q(server.unix)}` : ""}${protocols && server.http2 ? ", http2: true" : ""}${protocols && server.http3 ? ", http3: true" : ""}`
}

/** The bun entry registers the shared client files as `routes`, which Bun answers before the handler runs; a build whose answers carry per-request layers (a policy, the request log, tracing, metrics, `Server-Timing`) keeps the handler's. */
function staticRoutesOption(hamur: HamurContext): string {
  const { preset, server, app } = hamur.options
  if (preset !== "bun" || server.csp || server.requestLog || server.tracing || server.metrics || server.serverTiming)
    return ""
  const rules = Object.keys(hamur.routeRules).length ? `, rules: ${routeRulesSource(hamur.routeRules)}` : ""
  return `, staticRoutes: { dir: new URL("../public/", import.meta.url), table: new URL("./public-assets.json", import.meta.url), files: ${q(sharedClientFiles(hamur.manifest, assetsPath(hamur)))}, baseURL: ${q(app.baseURL)}, assetsPath: ${q(assetsPath(hamur))}, max: ${q(server.staticRoutesMax)}, securityHeaders: ${q(server.securityHeaders)}${rules} }`
}

/** `awsLambda.streaming` for the aws-lambda entry. */
function awsLambdaOption(hamur: HamurContext): string {
  return hamur.options.preset === "aws-lambda" ? `, awsLambda: ${q(hamur.options.awsLambda)}` : ""
}

/** `server.pubsub` for the bun entry, which starts it; `checkPreset` refuses it on every other preset. */
function pubsubOption(hamur: HamurContext): string {
  const { preset, server } = hamur.options
  return preset === "bun" && server.pubsub ? `, pubsub: ${q(server.pubsub)}` : ""
}

/** The bun entry reads the checked options of the socket routes at start, after `handler.ready()`, for Bun's per-server settings. */
function bunSocketOption(hamur: HamurContext): string {
  return hamur.options.preset === "bun" && hamur.serverRoutes.some((route) => route.fn?.websocket)
    ? ", sockets: await handler.socketOptions()"
    : ""
}

/** The cloudflare entry's `cloudflare.websocket`, and in `"durable"` mode with a socket route the `HamurWebSocket` class beside the default export. */
function socketEntry(hamur: HamurContext, entry: string): { option: string; lines: string[] } {
  const { options } = hamur
  if (options.preset !== "cloudflare") return { option: "", lines: [] }
  const option = `, websocket: ${q(options.cloudflare.websocket ?? "durable")}`
  if (!usesSocketObject(hamur)) return { option, lines: [] }
  return {
    option,
    lines: [
      `import { DurableObject as __hamurDurableObject } from "cloudflare:workers";`,
      `import { socketObject as __hamurSocketObject } from ${q(entry)};`,
      `export const HamurWebSocket = __hamurSocketObject(__hamurDurableObject, handler, { maxBodySize: ${q(options.server.maxBodySize)} });`,
    ],
  }
}

/** The vercel handler answers `<baseURL>_hamur/cron` for these schedules. */
function cronEndpointOption(hamur: HamurContext): string[] {
  if (hamur.options.preset !== "vercel") return []
  const table = scheduledTaskTable(hamur)
  return table.length ? [`cronEndpoint: ${q({ schedules: table })}`] : []
}

/** The azure entry reads `x-ms-original-url` only behind Static Web Apps' gateway. */
function azureOption(hamur: HamurContext): string {
  return hamur.options.preset === "azure-swa" ? ", azure: { swa: true }" : ""
}

const TASK = join(import.meta.dir, "../server/task.ts")
const ISR_SEEDS = join(import.meta.dir, "../presets/isr-seeds.ts")
const PRERENDER = join(import.meta.dir, "../shared/prerender.ts")

/** `tasks.runOnStart` after the plugins, before a bun or node server listens, and on static before the prerender; a prerender of a bun or node build runs none, and a node cluster runs them in the primary only. */
export function runOnStartLines(hamur: HamurContext): string[] {
  const names = hamur.options.tasks.runOnStart
  const preset = findPreset(hamur.options.preset)
  if (!names.length || preset?.lifetime !== "process" || preset.startup !== "load") return []
  const run = `await runOnStart(${q(names)});`
  return [
    `import { runOnStart } from ${q(TASK)};`,
    ...(runtimeName(hamur.options.preset) === "static"
      ? [run]
      : runtimeName(hamur.options.preset) === "node"
        ? [
            `import { isPrerenderServer } from ${q(PRERENDER)};`,
            `if (!isPrerenderServer() && process.env.HAMUR_CLUSTER_WORKER !== "1") ${run}`,
          ]
        : [`import { isPrerenderServer } from ${q(PRERENDER)};`, `if (!isPrerenderServer()) ${run}`]),
  ]
}

/** `tasks.http` of a build. */
function taskEndpointOption(hamur: HamurContext): string[] {
  const { http } = hamur.options.tasks
  return http ? [`taskEndpoint: ${q({ http: { token: http.token } })}`] : []
}

/** `tasks.queue` reaches `enqueue` on cloudflare as its producer binding; on vercel the entry publishes (`scheduledOption`). */
function taskQueueOption(hamur: HamurContext): string[] {
  const queue = platformQueue(hamur)
  if (!queue || hamur.options.preset !== "cloudflare") return []
  return [`taskQueue: ${q({ binding: queueBinding(queue) })}`]
}

/** The app's `package.json` name and version, and Hamur's version, for the resource of the OTLP exporter. */
function configApp(
  { manifest: _manifest, htmlLimitedBots, spaLoader, ...app }: HamurContext["options"]["app"],
  target: string,
) {
  return target === "server"
    ? {
        ...app,
        spaLoader,
        htmlLimitedBots: htmlLimitedBots && { source: htmlLimitedBots.source, flags: htmlLimitedBots.flags },
      }
    : app
}

export function resourceInfo(rootDir: string): { name?: string; version?: string; sdkVersion: string } {
  let app: { name?: unknown; version?: unknown } = {}
  try {
    app = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8"))
  } catch {}
  return {
    ...(typeof app.name === "string" ? { name: app.name } : {}),
    ...(typeof app.version === "string" ? { version: app.version } : {}),
    sdkVersion: pkg.version,
  }
}

/** `#hamur/asset-reader`: `readAsset` on presets that keep the public files next to the server reads them from disk; the others go through the request's origin. */
function assetReaderModule(hamur: HamurContext): string {
  if (hamur.options.preset === "bun-compile") {
    return [
      `import { fileURLToPath } from "node:url";`,
      `import { join } from "node:path";`,
      `import { setAssetReader } from ${q(join(import.meta.dir, "../server/assets.ts"))};`,
      `const embedded = globalThis[Symbol.for(${q(EMBEDDED_KEY)})];`,
      `const publicDir = fileURLToPath(new URL(import.meta.url.includes("/chunks/") ? "../../public/" : "../public/", import.meta.url));`,
      `setAssetReader(${q(hamur.options.app.baseURL)}, async (path) => {`,
      `  if (embedded) return Object.hasOwn(embedded.files, path) ? new Response(Bun.file(embedded.files[path][0])) : undefined;`,
      `  const body = Bun.file(join(publicDir, path));`,
      `  return (await body.exists()) ? new Response(body) : undefined;`,
      `});`,
      "",
    ].join("\n")
  }
  const bun = hamur.options.preset === "bun"
  return [
    `import { fileURLToPath } from "node:url";`,
    `import { join } from "node:path";`,
    ...(bun
      ? []
      : [
          `import { readFile } from "node:fs/promises";`,
          `import { contentType } from ${q(join(import.meta.dir, "../shared/static.ts"))};`,
        ]),
    `import { setAssetReader } from ${q(join(import.meta.dir, "../server/assets.ts"))};`,
    `const publicDir = fileURLToPath(new URL(import.meta.url.includes("/chunks/") ? "../../public/" : "../public/", import.meta.url));`,
    `setAssetReader(${q(hamur.options.app.baseURL)}, async (path) => {`,
    `  const file = join(publicDir, path);`,
    ...(bun
      ? [`  const body = Bun.file(file);`, `  return (await body.exists()) ? new Response(body) : undefined;`]
      : [
          `  try {`,
          `    return new Response(await readFile(file), { headers: { "content-type": contentType(path) } });`,
          `  } catch (error) {`,
          `    if (["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) return undefined;`,
          `    throw error;`,
          `  }`,
        ]),
    `});`,
    "",
  ].join("\n")
}

const STATIC_READER = `import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isPrerenderServer as staticReaderPrerender } from PRERENDER_MODULE;
READER_IMPORTS
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const table = (() => {
  try {
    return JSON.parse(readFileSync(new URL("./public-assets.json", import.meta.url), "utf8")).files ?? {};
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
})();
const staticReaderPrerendering = staticReaderPrerender();
const CODINGS = { ".br": "br", ".zst": "zstd", ".gz": "gzip" };
const listed = (path) => {
  if (Object.hasOwn(table, path)) return table[path];
  const dot = path.lastIndexOf(".");
  const suffix = dot === -1 ? "" : path.slice(dot);
  const base = Object.hasOwn(CODINGS, suffix) ? path.slice(0, dot) : undefined;
  const entry = base !== undefined && Object.hasOwn(table, base) ? table[base] : undefined;
  return entry?.encodings?.includes(CODINGS[suffix]) ? {} : undefined;
};
const files = {
  assetsPath: ASSETS,
  async read(path) {
    if (table === undefined ? !staticReaderPrerendering : !listed(path)) return undefined;
    try {
      const file = publicDir + path;
      const info = statSync(file, { throwIfNoEntry: false });
      if (!info || !info.isFile()) return undefined;
      const entry = table !== undefined && Object.hasOwn(table, path) ? table[path] : undefined;
      const known = entry && entry.size === info.size ? { etag: entry.etag, encodings: entry.encodings ?? [] } : {};
      return { size: info.size, mtimeMs: info.mtimeMs, ...known, open: READER_OPEN };
    } catch {
      return undefined;
    }
  },
};`

/** The reader of `bun-compile`. In the executable the files are the ones `embedded-public.mjs` put on `globalThis` before the server loaded; in the prerender, which runs this same bundle, they are on disk. */
const COMPILED_READER = `import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isPrerenderServer as staticReaderPrerender } from PRERENDER_MODULE;
const embedded = globalThis[Symbol.for(EMBEDDED_KEY)];
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const table = embedded
  ? embedded.table
  : (() => {
      try {
        return JSON.parse(readFileSync(new URL("./public-assets.json", import.meta.url), "utf8")).files ?? {};
      } catch (error) {
        if (error.code === "ENOENT") return undefined;
        throw error;
      }
    })();
const staticReaderPrerendering = staticReaderPrerender();
const CODINGS = { ".br": "br", ".zst": "zstd", ".gz": "gzip" };
const listed = (path) => {
  if (Object.hasOwn(table, path)) return table[path];
  const dot = path.lastIndexOf(".");
  const suffix = dot === -1 ? "" : path.slice(dot);
  const base = Object.hasOwn(CODINGS, suffix) ? path.slice(0, dot) : undefined;
  const entry = base !== undefined && Object.hasOwn(table, base) ? table[base] : undefined;
  return entry?.encodings?.includes(CODINGS[suffix]) ? {} : undefined;
};
const known = (path, size) => {
  const entry = table !== undefined && Object.hasOwn(table, path) ? table[path] : undefined;
  return entry && entry.size === size ? { etag: entry.etag, encodings: entry.encodings ?? [] } : {};
};
const files = {
  assetsPath: ASSETS,
  async read(path) {
    if (table === undefined ? !staticReaderPrerendering : !listed(path)) return undefined;
    if (embedded) {
      if (!Object.hasOwn(embedded.files, path)) return undefined;
      const [source, size, mtimeMs] = embedded.files[path];
      return { size, mtimeMs, ...known(path, size), open: (range) => (range ? Bun.file(source).slice(range.start, range.end + 1) : Bun.file(source)) };
    }
    try {
      const file = publicDir + path;
      const info = statSync(file, { throwIfNoEntry: false });
      if (!info || !info.isFile()) return undefined;
      return { size: info.size, mtimeMs: info.mtimeMs, ...known(path, info.size), open: (range) => (range ? Bun.file(file).slice(range.start, range.end + 1) : Bun.file(file)) };
    } catch {
      return undefined;
    }
  },
};`

const READERS = {
  bun: {
    imports: "",
    open: "(range) => (range ? Bun.file(file).slice(range.start, range.end + 1) : Bun.file(file))",
  },
  node: {
    imports: `import { createReadStream } from "node:fs";\nimport { Readable } from "node:stream";`,
    open: "(range) => Readable.toWeb(createReadStream(file, range))",
  },
}

export function staticReader(hamur: HamurContext, target: "bun" | "node" | "browser"): string {
  if (hamur.options.preset === "bun-compile")
    return COMPILED_READER.replace("EMBEDDED_KEY", q(EMBEDDED_KEY))
      .replace("PRERENDER_MODULE", q(PRERENDER))
      .replace("ASSETS", q(assetsPath(hamur)))
  const reader = READERS[target === "bun" ? "bun" : "node"]
  return STATIC_READER.replace("READER_IMPORTS\n", reader.imports && `${reader.imports}\n`)
    .replace("READER_OPEN", reader.open)
    .replace("PRERENDER_MODULE", q(PRERENDER))
    .replace("ASSETS", q(assetsPath(hamur)))
}

class Load {
  constructor(
    readonly file: string,
    readonly via?: { entry: string; name: string },
  ) {}
}

/** One record of `#hamur/routes` as data, each `() => import(<file>)` a `Load`; `source` writes it as JS, `routeManifest` as JSON. */
function routeValue(
  hamur: HamurContext,
  route: RouteRecord,
  target: BuildTarget,
  rootDir: string,
  images: ReturnType<typeof scanMetadataImages>,
  bundles?: ServerBundles,
): Record<string, unknown> {
  const id = bundles?.branchOf.get(route)
  const branch = id === undefined ? undefined : bundles!.branches.get(id)
  const load = (file: string) => new Load(file, branch && { entry: branch.entry, name: branch.exports.get(file)! })
  const fileOnly = target === "server" && isFileOnly(hamur, route)
  const own = (file: string) => (fileOnly ? new Load(FILE_ONLY_MODULE) : load(file))
  const value: Record<string, unknown> = {
    name: route.name,
    path: route.path,
    file: target === "server" && hamur.options.dev ? route.file : shownFile(rootDir, route.file),
    component: own(pageComponentFile(hamur, route, target)),
  }
  const serverPage = wrapsServerPage(hamur, route)
  if (serverPage) value.serverOnly = true
  const islandPage = isIslandPage(hamur, route)
  if (islandPage) value.islands = true
  const browserLoads = !((serverPage || islandPage) && target === "client")
  if (target === "server" && route.loader)
    Object.assign(value, {
      loaderFile: hamur.options.dev ? route.loader : shownFile(rootDir, route.loader),
      loader: own(route.loader),
    })
  if (route.sharedLoader && route.loader && browserLoads) value.sharedLoader = own(route.loader)
  if (target === "client" && route.hasLoader && browserLoads) value.hasLoader = true
  if (hamur.options.dev && target === "client" && route.hasLoader && browserLoads)
    value.loadFile = shownFile(rootDir, route.loader ?? route.file)
  if (route.searchKeys) value.searchKeys = route.searchKeys
  if (target === "client" && route.fixedParams && !hamur.options.dev) value.fixedParams = true
  if (route.error) value.error = load(route.error)
  if (route.template)
    Object.assign(value, {
      template: load(route.template),
      templateFolder: `/${pageKeyOf(hamur, route.file)?.split("/").slice(0, -1).join("/") ?? ""}`,
    })
  if (route.folderConfig?.length)
    Object.assign(value, {
      folderConfig: route.folderConfig.map(load),
      folderConfigFiles: route.folderConfig.map((file) => shownFile(rootDir, file)),
    })
  if (route.notFound) value.notFound = load(route.notFound)
  if (route.outletNotFound) value.outletNotFound = load(route.outletNotFound)
  if (route.pending) value.pending = target === "client" ? new Load(route.pending) : load(route.pending)
  if (route.pathless) value.pathless = true
  if (route.groups) value.groups = route.groups
  if (route.parents === false) value.parents = false
  if (route.matchers) value.matchers = route.matchers
  if (route.aliases) value.aliases = route.aliases
  if (route.intercept) value.intercept = route.intercept
  if (route.slots) {
    value.slots = Object.fromEntries(
      Object.entries(route.slots).map(([name, slot]) => [
        name,
        {
          routes: routeValues(hamur, slot.routes, target, rootDir, images, bundles),
          ...(slot.default ? { default: load(slot.default) } : {}),
          ...(target === "client" && slot.intercepts.length
            ? { intercepts: routeValues(hamur, slot.intercepts, target, rootDir, images) }
            : {}),
        },
      ]),
    )
  }
  if (hamur.options.dev) {
    const { parents: _parents, ...read } = readLiterals(route)
    value.read = read
  }
  const meta = metadataImageMeta(images, pageKeyOf(hamur, route.file))
  if (meta.length) value.files = { meta }
  value.children = routeValues(hamur, route.children, target, rootDir, images, bundles)
  return value
}

function routeValues(
  hamur: HamurContext,
  routes: RouteRecord[],
  target: BuildTarget,
  rootDir: string,
  images = scanMetadataImages(hamur),
  bundles?: ServerBundles,
): Record<string, unknown>[] {
  return routes.map((route) => routeValue(hamur, route, target, rootDir, images, bundles))
}

const loads = (value: unknown): boolean =>
  value instanceof Load || (typeof value === "object" && value !== null && Object.values(value).some(loads))

/** JS source of `routeValues`: each `Load` as `() => import(<file>)`, the rest as JSON. */
function source(value: unknown, indent = ""): string {
  if (value instanceof Load)
    return value.via
      ? `() => import(${q(value.via.entry)}).then((module) => module.${value.via.name})`
      : `() => import(${q(value.file)})`
  if (!loads(value)) return q(value)
  const inner = `${indent}  `
  if (Array.isArray(value)) {
    if (value.every((item) => item instanceof Load)) return `[${value.map((item) => source(item)).join(", ")}]`
    return `[\n${value.map((item) => `${inner}${source(item, inner)}`).join(",\n")},\n${indent}]`
  }
  const entries = Object.entries(value as Record<string, unknown>).map(
    ([key, item]) => `${inner}${/^[A-Za-z_$][\w$]*$/.test(key) ? key : q(key)}: ${source(item, inner)}`,
  )
  return `{\n${entries.join(",\n")},\n${indent}}`
}

/** The records of each route manifest file by segment, each component as the chunk specifier `specifiers` gives its file. */
export function routeManifest(hamur: HamurContext, specifiers: Map<string, string>): Record<string, ManifestRoute[]> {
  const { rootDir } = hamur.options
  const images = scanMetadataImages(hamur)
  const specifier = (file: string) => {
    const found = specifiers.get(realPath(file))
    if (!found) throw new Error(`The client build produced no chunk for ${shownFile(rootDir, file)}`)
    return found
  }
  const files: Record<string, ManifestRoute[]> = {}
  for (const [segment, routes] of partitionRoutes(hamur.routes, hamur.options.app.caseSensitive).segments) {
    files[segment] = JSON.parse(
      JSON.stringify(routeValues(hamur, routes, "client", rootDir, images), (_key, value: unknown) =>
        value instanceof Load ? specifier(value.file) : value,
      ),
    ) as ManifestRoute[]
  }
  return files
}

const FOLDER_CONFIG_EXTENSIONS = [".ts", ".mts", ".js", ".mjs"]

/** The `_meta` file in the first pages folder of the app and of each layer, app first; its middleware runs on every route. */
function rootFolderConfigs(hamur: HamurContext): string[] {
  return sourceDirs(hamur.options).flatMap(({ srcDir }) => {
    const root = resolve(srcDir, hamur.options.dir.pages[0]!)
    const file = FOLDER_CONFIG_EXTENSIONS.map((extension) => join(root, `_meta${extension}`)).find((path) =>
      existsSync(path),
    )
    return file ? [file] : []
  })
}

function flattenRoutes(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [route, ...flattenRoutes(route.children)])
}

/** `#hamur/route-paths` (both targets): every route's name and pattern; importing it hands them to `resolveRoute` and `matchRoute`. */
function routePathsModule(hamur: HamurContext): string {
  const records = flattenRoutes(hamur.routes)
    .filter((route) => !route.pathless)
    .map((route) => ({ name: route.name, path: route.path, ...(route.matchers ? { matchers: route.matchers } : {}) }))
  return [
    `import { setRoutePaths } from ${q(APP_ROUTE_PATHS)};`,
    `const paths = ${q(records)};`,
    "setRoutePaths(paths);",
    "export default paths;",
    "",
  ].join("\n")
}

/** `#hamur/params` (both targets): the `app/params/<name>.ts` matchers, imported by every entry before the route table is built; `default` maps each name to its checked function. */
function paramsModule(hamur: HamurContext): string {
  const { params, options } = hamur
  const modules = params.map((entry, index) => `import * as matcher${index} from ${q(entry.file)};`)
  const table = params.map(
    (entry, index) =>
      `  ${q(entry.name)}: { file: ${q(shownFile(options.rootDir, entry.file))}, match: matcher${index}.match },`,
  )
  return [
    `import { setParamMatchers } from ${q(APP_PARAMS)};`,
    ...modules,
    `export default setParamMatchers({${table.length ? `\n${table.join("\n")}\n` : ""}});`,
    "",
  ].join("\n")
}

/** `#hamur/search-codec` (both targets): imported by every entry, it hands the default export of `app/search.ts` (the highest layer's) to the search codec of the app. */
async function searchCodecModule(hamur: HamurContext): Promise<string> {
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of SEARCH_CODEC_FILES) {
      const file = join(srcDir, name)
      if (await Bun.file(file).exists())
        return [
          `import { setSearchCodec } from ${q(APP_SEARCH_CODEC)};`,
          `import codec from ${q(file)};`,
          "setSearchCodec(codec);",
          "",
        ].join("\n")
    }
  }
  return "export {};\n"
}

/** `#hamur/reroute` (both targets): imported by every entry, it hands `input` and `output` of the highest layer's `app/reroute.ts` to `shared/reroute.ts`; `undefined` without one. */
async function rerouteModule(hamur: HamurContext): Promise<string> {
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of REROUTE_FILES) {
      const file = join(srcDir, name)
      if (!(await Bun.file(file).exists())) continue
      const shown = shownFile(hamur.options.rootDir, file)
      const names = rerouteScanner.scan(await Bun.file(file).text()).exports
      if (names.includes("load")) throw new Error(`${shown} exports load; it exports input and output only`)
      if (!names.includes("input") && !names.includes("output"))
        throw new Error(`${shown} exports neither input nor output`)
      return [
        `import { setReroute } from ${q(SHARED_REROUTE)};`,
        `import * as reroute from ${q(file)};`,
        "setReroute(reroute);",
        "export default reroute;",
        "",
      ].join("\n")
    }
  }
  return "export default undefined;\n"
}

/** `#hamur/fixed-params` (server): route name to the param sets of a `dynamicParams = false` page; the build replaces the placeholder once the prerender has run the entries. */
function fixedParamsModule(hamur: HamurContext): string {
  if (hamur.options.dev || !flattenRoutes(hamur.routes).some((route) => route.fixedParams))
    return "export default {};\n"
  return [
    `import { fixedParamsFrom } from ${q(join(import.meta.dir, "../shared/fixed-params.ts"))};`,
    `export default fixedParamsFrom(${q(FIXED_PARAMS_PLACEHOLDER)});`,
    "",
  ].join("\n")
}

/** `#hamur/shells` (server): app path to the shell of a `prerender: "shell"` page; the build replaces the placeholder once the prerender has rendered them. */
function shellsModule(hamur: HamurContext): string {
  if (hamur.options.dev || !hamur.options.experimental.islands || !hasShellRule(hamur.routeRules))
    return "export default {};\n"
  return [
    `import { shellsFrom } from ${q(join(import.meta.dir, "../shared/shells.ts"))};`,
    `export default shellsFrom(${q(SHELLS_PLACEHOLDER)});`,
    "",
  ].join("\n")
}

/** `#hamur/redirects`: the redirects file as a `Map` of `redirectKey` to `{ to, status }`, which the handler answers before every route rule; empty on the client. */
function redirectsModule({ options }: HamurContext, target: BuildTarget): string {
  const entries =
    target === "client"
      ? []
      : redirectEntries(options).map(({ from, to, status }) => [
          redirectKey(from, options.app.caseSensitive),
          { to, status },
        ])
  return `export default new Map(${q(entries)});\n`
}

/** `#hamur/router-options` (client only): the default exports of every layer's `app/router.options.ts`, merged so a higher layer's key wins. */
async function routerOptionsModule(hamur: HamurContext): Promise<string> {
  const files: string[] = []
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of ROUTER_OPTIONS_FILES) {
      const file = join(srcDir, name)
      if (!(await Bun.file(file).exists())) continue
      files.unshift(file)
      break
    }
  }
  return [
    ...files.map((file, index) => `import options${index} from ${q(file)};`),
    `export default Object.assign({}${files.map((_, index) => `, options${index}`).join("")});`,
    "",
  ].join("\n")
}

/** The client entry's imports for `app/router.options.ts` and `app.history: "hash"`. */
export const routerImports = (hamur: HamurContext): string[] => [
  `import routerOptions from "#hamur/router-options";`,
  ...(hamur.options.app.history === "hash" ? [`import { hashHistory } from ${q(APP_HISTORY)};`] : []),
]
export const routerOptionLines = (hamur: HamurContext): string[] => [
  "caseSensitive: app.caseSensitive",
  "scrollBehavior: routerOptions.scrollBehavior",
  ...(hamur.options.app.history === "hash" ? ["history: hashHistory(app.baseURL)"] : []),
]

/** `head: app.head`, with the icon links and the manifest link when `app.manifest` is an object. */
export function appHeadOption(hamur: HamurContext): string[] {
  const { options } = hamur
  const icons = iconLinks(hamur)
  if (!options.app.manifest && !icons.length) return ["head: app.head"]
  const head = { ...options.app.head, link: [...(options.app.head?.link ?? []), ...icons] }
  return [`head: ${q(options.app.manifest ? headWithManifest(head, options.app.baseURL) : head)}`]
}

/** The manifest the server entry serves, a server option only so the client bundle holds no copy. */
export function webManifestOption({ options }: HamurContext): string[] {
  return options.app.manifest ? [`webManifest: ${q(options.app.manifest)}`] : []
}

/** The import and option that give the handler the sink factory `setLogSink` named; nothing without one. */
export function logSinkEntry(hamur: HamurContext): { imports: string[]; options: string[] } {
  if (!kitState(hamur).logSink) return { imports: [], options: [] }
  return {
    imports: [`import logSink, { src as logSinkSrc } from "#hamur/log-sink";`],
    options: ["logSink: { factory: logSink, src: logSinkSrc }"],
  }
}

/** Server entry lines that resolve each `env("NAME")` of `runtimeConfig` once at start. */
export function runtimeConfigLines(): string[] {
  return [
    `import { runtimeConfig as runtimeDefaults } from "#hamur/config";`,
    `import { resolveRuntimeConfig } from ${q(join(RUNTIME, "config.ts"))};`,
    `import { env as runtimeEnv, atLoad as envAtLoad } from ${q(ENV_SOURCE)};`,
    `const runtimeConfig = resolveRuntimeConfig(runtimeDefaults);`,
  ]
}

/**
 * `createOpenAPI` is imported only when `server.openapi` is on, so a disabled build carries no OpenAPI code;
 * `createOtlpLogSink` only with `server.logOtlp` on; `createServerMetrics` only with `server.metrics` on in `hamur dev` or on a preset whose `features.metrics` is not `unsupported`.
 */
export function serverEntryOptions(hamur: HamurContext): { imports: string[]; options: string[] } {
  const { openapi, graphql, cdnPurge, ...server } = hamur.options.server
  void graphql
  void cdnPurge
  const preset = getPreset(hamur.options.preset)
  const metrics =
    server.metrics !== false &&
    (hamur.options.dev ||
      resolveFeatures(preset, hamur.options).metrics !== "unsupported" ||
      exportsMetrics(server.metrics, preset))
  const reports = server.clientReports !== false || (server.csp !== false && server.csp.report !== false)
  const { speculationRules } = hamur.options.app
  const metadata = mcpMetadataRecords(hamur)
  return {
    imports: [
      `import serverComponents from ${q(SERVER_COMPONENTS_MODULE)};`,
      `import serverIslands from "#hamur/server-islands";`,
      ...(speculationRules || hamur.options.dev ? [`import paths from "#hamur/client-paths";`] : []),
      ...(openapi === false ? [] : [`import { createOpenAPI } from ${q(OPENAPI)};`]),
      ...(metrics ? [`import { createServerMetrics } from ${q(METRICS)};`] : []),
      ...(server.logOtlp ? [`import { createOtlpLogSink } from ${q(LOG_OTLP)};`] : []),
      ...(reports ? [`import { createClientReports } from ${q(CLIENT_REPORTS_SERVER)};`] : []),
      ...(metadata.length ? [`import { createMcpMetadata } from ${q(MCP_METADATA)};`] : []),
    ],
    options: [
      "serverComponents",
      "serverIslands",
      ...islandDirectivesOption(hamur),
      `server: ${q({ ...server, csp: server.csp && withTrustedTypes(server.csp, hamur.adapter.trustedTypesPolicies, hamur.options.dev) })}`,
      ...(speculationRules ? [`speculationRules: ${q(speculationRules)}`] : []),
      ...(speculationRules || hamur.options.dev ? ["paths"] : []),
      ...(openapi === false ? [] : [`openapi: createOpenAPI(${q(openapi)})`]),
      ...(metrics ? ["createMetrics: createServerMetrics"] : []),
      ...(server.logOtlp ? ["createLogOtlp: createOtlpLogSink"] : []),
      ...(reports ? ["createClientReports"] : []),
      ...(metadata.length ? [`mcpMetadata: createMcpMetadata(${q(metadata)})`] : []),
    ],
  }
}

/** Entry lines and the `graphql` option for GraphQL: only with `server.graphql` on, so a build without it imports none of it. */
export function graphqlEntry(hamur: HamurContext): { imports: string[]; option: string[] } {
  const config = hamur.options.server.graphql
  if (config === false) return { imports: [], option: [] }
  const trusted = config.documents === "trusted" && !hamur.options.dev
  const subscriptions = hamur.options.dev || hamur.graphql?.compact?.roots.subscription !== undefined
  const imports = [
    `import { ${trusted ? "createTrustedGraphQL as createGraphQL" : "createGraphQL"} } from ${q(GRAPHQL_HTTP)};`,
    `import graphqlSchema from "#hamur/graphql-schema";`,
    `import graphqlResolvers from "#hamur/graphql-resolvers";`,
    `import graphqlDocuments from "#hamur/graphql-documents";`,
    ...(trusted
      ? []
      : [
          `import { parse as graphqlParse } from ${q(GRAPHQL_PARSER)};`,
          `import { validate as graphqlValidate } from ${q(GRAPHQL_VALIDATE)};`,
        ]),
    ...(config.introspection ? [`import * as graphqlIntrospection from ${q(GRAPHQL_INTROSPECTION)};`] : []),
    ...(subscriptions ? [`import * as graphqlSubscriptions from ${q(GRAPHQL_SUBSCRIBE)};`] : []),
  ]
  const parts = [
    `config: ${q(config)}`,
    "schema: graphqlSchema",
    "resolvers: graphqlResolvers",
    "documents: graphqlDocuments",
    ...(trusted ? [] : ["parse: graphqlParse", "validate: graphqlValidate"]),
    ...(config.introspection ? ["introspection: graphqlIntrospection"] : []),
    ...(subscriptions ? ["subscriptions: graphqlSubscriptions"] : []),
    `dev: ${hamur.options.dev ? "true" : "false"}`,
    "onError: hooks.onError",
  ]
  return { imports, option: [`graphql: (hooks) => createGraphQL({ ${parts.join(", ")} })`] }
}

/** Entry lines for `app/app.<ext>`; none without one, so such an app's entries stay as they were. */
export const appRootImport = (hamur: HamurContext): string[] =>
  hamur.appRoot ? [`import appRoot from "#hamur/app-root";`] : []
export const appRootOption = (hamur: HamurContext): string[] => (hamur.appRoot ? ["appRoot"] : [])
/** The handler's `appId` line, left out for the default so the default entry stays as it was. */
export const appIdOption = (hamur: HamurContext): string[] =>
  scopedApp(hamur.options.appId) ? [`appId: ${q(hamur.options.appId)}`] : []

/** The client entry imports `#hamur/client-reports` only with `server.clientReports` on, so a build without it carries none of that code. */
export const reportsImport = (hamur: HamurContext): string[] =>
  hamur.options.server.clientReports ? [`import reports from "#hamur/client-reports";`] : []
export const reportsOption = (hamur: HamurContext): string[] => (hamur.options.server.clientReports ? ["reports"] : [])

const FEATURE_FILES: Record<Exclude<keyof ClientFeatures, "routeRules" | "keepAliveOutlet">, string> = {
  transitions: join(import.meta.dir, "../app/transition.ts"),
  viewTransitions: join(import.meta.dir, "../app/view-transition.ts"),
  keepAlive: join(import.meta.dir, "../app/keepalive.ts"),
  offlineRetry: join(import.meta.dir, "../app/offline-retry.ts"),
  refresh: join(import.meta.dir, "../app/navigator-refresh.ts"),
  shallow: join(import.meta.dir, "../app/navigator-shallow.ts"),
  intercepts: join(import.meta.dir, "../app/navigator-intercept.ts"),
  pendingComponents: join(import.meta.dir, "../app/navigator-pending.ts"),
}

/** Every route record, with the pages and intercepting routes of each slot. */
const everyRoute = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...everyRoute(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...everyRoute(slot.routes), ...everyRoute(slot.intercepts)]),
  ])

/**
 * The features the config turns on, which the entry imports statically; route-rule app options only with a rule that
 * sets one, intercepting routes and pending components only when the route tree has one, and all three always in dev,
 * where a page's `meta.rules` or a new file can add one.
 */
function configuredFeatures(hamur: HamurContext): Array<keyof ClientFeatures> {
  const { app, experimental, dev } = hamur.options
  const routes = dev ? [] : everyRoute(hamur.routes)
  return [
    ...(asksTransition(app, {}) ? (["transitions"] as const) : []),
    ...(asksViewTransition(app.viewTransition, undefined, undefined) ? (["viewTransitions"] as const) : []),
    ...(asksKeepAlive({}, app.keepalive) ? (["keepAlive"] as const) : []),
    ...(asksKeepAlive({}, app.keepalive) && hamur.adapter.keepAliveOutlet ? (["keepAliveOutlet"] as const) : []),
    ...(experimental.offlineRetry ? (["offlineRetry"] as const) : []),
    ...(dev || Object.keys(appRules(hamur.routeRules)).length ? (["routeRules"] as const) : []),
    ...(typeof app.data.refreshOnFocus === "number" ||
    app.data.refreshOnReconnect ||
    app.data.staleReload === "background"
      ? (["refresh"] as const)
      : []),
    ...(dev || routes.some((route) => Object.values(route.slots ?? {}).some((slot) => slot.intercepts.length))
      ? (["intercepts"] as const)
      : []),
    ...(dev || routes.some((route) => route.pending) ? (["pendingComponents"] as const) : []),
  ]
}

const outletPath = (hamur: HamurContext): string =>
  Bun.resolveSync(hamur.adapter.keepAliveOutlet!, hamur.options.rootDir)

export const featureImports = (hamur: HamurContext): string[] =>
  configuredFeatures(hamur).map((name) =>
    name === "routeRules"
      ? `import { matchAppRule as routeRulesFeature } from ${q(join(import.meta.dir, "../shared/route-rules.ts"))};`
      : name === "keepAliveOutlet"
        ? `import * as keepAliveOutletFeature from ${q(outletPath(hamur))};`
        : `import * as ${name}Feature from ${q(FEATURE_FILES[name])};`,
  )

/** `features` with what the config turned on, and the loader of the adapter's keep-alive outlet for the page that asks at run time. */
export const featureOption = (hamur: HamurContext): string[] => {
  const names = configuredFeatures(hamur)
  return [
    ...(names.length
      ? [
          `features: { ${names.map((name) => (name === "routeRules" ? "routeRules: { matchAppRule: routeRulesFeature }" : `${name}: ${name}Feature`)).join(", ")} }`,
        ]
      : []),
    ...(hamur.adapter.keepAliveOutlet ? [`loadKeepAliveOutlet: () => import(${q(outletPath(hamur))})`] : []),
  ]
}

const MCP_ENDPOINT = join(import.meta.dir, "../server/mcp/endpoint.ts")

/** A door exports at least one handler with the `mcp` key. */
const servesMcp = (hamur: HamurContext): boolean =>
  hamur.options.experimental.mcp && doorFiles(hamur).some((found) => found.exports.some((entry) => entry.mcp))

const MCP_METADATA = join(import.meta.dir, "../server/mcp/metadata.ts")

/** Each MCP endpoint with `resourceMetadata`, its route and the metadata as the build read them. */
function mcpMetadataRecords(hamur: HamurContext): McpMetadataRecord[] {
  if (!servesMcp(hamur)) return []
  return doorFiles(hamur).flatMap((found) =>
    found.exports.flatMap(({ mcp, route, mcpMetadata }) =>
      mcp && route !== undefined && mcpMetadata ? [{ route, ...mcpMetadata }] : [],
    ),
  )
}

/** The server entry imports `#hamur/mcp` first, before any definition loads, and only with an `mcp` key, so any other build carries no MCP code. */
export const mcpImport = (hamur: HamurContext): string[] => (servesMcp(hamur) ? [`import "#hamur/mcp";`] : [])

/** `#hamur/mcp` (server): registers the protocol with `defineHandler`, with the app's name and version as `serverInfo`. */
function mcpModule(hamur: HamurContext, target: BuildTarget): string {
  if (target === "client" || !servesMcp(hamur)) return "export {};\n"
  const { name, version } = resourceInfo(hamur.options.rootDir)
  return [
    `import { installMcp } from ${q(MCP_ENDPOINT)};`,
    `installMcp(${q({ ...(name !== undefined ? { name } : {}), ...(version !== undefined ? { version } : {}) })});`,
    "",
  ].join("\n")
}

export const WEBMCP_APP = join(import.meta.dir, "../app/webmcp.ts")

export const usesWebmcp = (hamur: HamurContext): boolean =>
  hamur.options.experimental.webmcp && (hamur.tools.length > 0 || hamur.pageTools.length > 0)

/** The client entry imports `#hamur/webmcp` only with `experimental.webmcp` on and a tool found, so any other build carries none of it. */
export const webmcpImport = (hamur: HamurContext): string[] =>
  usesWebmcp(hamur) ? [`import webmcp from "#hamur/webmcp";`] : []
/** `offlineRetry: true` for `start` when `experimental.offlineRetry` is on. */
export const offlineRetryOption = (hamur: HamurContext): string[] =>
  hamur.options.experimental.offlineRetry ? ["offlineRetry: true"] : []

const SERVICE_WORKER_APP = join(import.meta.dir, "../app/service-worker.ts")

/** The client entry registers `<baseURL>sw.js` on `app:mounted` only when the app has a worker and `serviceWorker.register` is not `false`; under `generate: "unregister"` it unregisters instead. */
export const serviceWorkerImport = (hamur: HamurContext): string[] =>
  registersServiceWorker(hamur)
    ? [`import { registerServiceWorker } from ${q(SERVICE_WORKER_APP)};`]
    : unregistersServiceWorker(hamur)
      ? [`import { unregisterServiceWorker } from ${q(SERVICE_WORKER_APP)};`]
      : []
export const serviceWorkerOption = (hamur: HamurContext): string[] =>
  registersServiceWorker(hamur)
    ? ["serviceWorker: registerServiceWorker"]
    : unregistersServiceWorker(hamur)
      ? ["serviceWorker: unregisterServiceWorker"]
      : []

export const webmcpOption = (hamur: HamurContext): string[] => (usesWebmcp(hamur) ? ["webmcp"] : [])

/** An object literal with one option per line, so a feature that adds an option to a generated call adds one line. */
export const objectLines = (fields: readonly string[], indent = ""): string =>
  `{\n${fields.map((field) => `${indent}  ${field},\n`).join("")}${indent}}`

/** One `{ name, load }` line per scanned tool, in scan order. */
export const webmcpRecords = (hamur: HamurContext): string[] =>
  hamur.tools.map((tool) => `  { name: ${q(tool.name)}, load: () => import(${q(tool.path)}) },`)

/** One `route name: () => import(page)` line per page that exports `tools`. */
export const webmcpPageRecords = (hamur: HamurContext): string[] =>
  hamur.pageTools.map((page) => `  ${q(page.route)}: () => import(${q(page.file)}),`)

const WEBMCP_NAMES = "tools.map((tool) => tool.name)"

function webmcpModule(hamur: HamurContext, target: "client" | "server"): string {
  if (target === "server" || !usesWebmcp(hamur)) return "export default undefined;\n"
  if (!hamur.pageTools.length)
    return [
      `import { installTools } from ${q(WEBMCP_APP)};`,
      `export default (app) => installTools(app, [`,
      ...webmcpRecords(hamur),
      `]);`,
      "",
    ].join("\n")
  return [
    `import { installTools, registerPageTools } from ${q(WEBMCP_APP)};`,
    `const tools = [`,
    ...webmcpRecords(hamur),
    `];`,
    `const pages = {`,
    ...webmcpPageRecords(hamur),
    `};`,
    `export default (app) => {`,
    `  installTools(app, tools);`,
    `  registerPageTools(app, ${WEBMCP_NAMES}, pages);`,
    `};`,
    "",
  ].join("\n")
}

function clientReportsModule(hamur: HamurContext): string {
  const config = hamur.options.server.clientReports
  if (!config) return "export default undefined;\n"
  const { path, errors, vitals, maxPerPage, navigations, chunks, traces } = config
  const endpoint = path.startsWith("/") ? path : `/${path}`
  const share = vitals === true ? 1 : vitals === false ? 0 : vitals
  return [
    `import { installClientReports } from ${q(CLIENT_REPORTS_APP)};`,
    ...(chunks ? [`import { installChunkReports } from ${q(CLIENT_CHUNKS_APP)};`] : []),
    ...(traces ? [`import { installTraceReports } from ${q(CLIENT_TRACES_APP)};`] : []),
    `const options = ${q({ errors, vitals: share, maxPerPage, navigations })};`,
    `export default (app, buildId, baseURL) => installClientReports(app, { ...options, ${chunks ? "chunks: installChunkReports, " : ""}${traces ? "traces: (app, push, max) => installTraceReports(app, push, max, baseURL), " : ""}path: baseURL.replace(/\\/+$/, "") + ${q(endpoint)} }, buildId);`,
    "",
  ].join("\n")
}

/** `#hamur/graphql-operations` (both targets): one `TypedDocument` per operation, without its text, and the endpoint `$graphql` posts to. */
function operationsModule(hamur: HamurContext, path: string): string {
  const lines = [`import { setGraphQLEndpoint } from ${q(APP_GRAPHQL)};`, `setGraphQLEndpoint(${q(path)});`]
  const renamed: string[] = []
  for (const operation of hamur.graphql?.operations ?? []) {
    const binding = operationBinding(operation.name)
    const value = `{ documentId: ${q(operation.documentId)}, operationName: ${q(operation.name)}, kind: ${q(operation.kind)} }`
    if (binding === operation.name) lines.push(`export const ${binding} = ${value};`)
    else {
      lines.push(`const ${binding} = ${value};`)
      renamed.push(`${binding} as ${operation.name}`)
    }
  }
  if (renamed.length) lines.push(`export { ${renamed.join(", ")} };`)
  return `${lines.join("\n")}\n`
}

/** The compact schema, the resolver files as lazy imports with `file` relative to `rootDir`, and the operations. */
export function registerGraphQLModules(hamur: HamurContext): void {
  const { vfs, options } = hamur
  const config = options.server.graphql
  if (config === false) return
  vfs.set("#hamur/graphql-schema", (target) => {
    if (target === "client") return "export default null;\n"
    const state = hamur.graphql
    if (!state?.compact) return `export default null;\nexport const errors = ${q(state?.errors ?? [])};\n`
    return `export default ${serializeSchema(state.compact, { descriptions: config.introspection })};\n`
  })
  vfs.set("#hamur/graphql-resolvers", (target) => {
    if (target === "client") return "export default null;\n"
    const files = hamur.graphql?.files
    const resolvers = (files?.resolverFiles ?? []).map(
      (file) => `    { file: ${q(shownFile(options.rootDir, file))}, load: () => import(${q(file)}) },`,
    )
    const context = files?.contextFile ? `  context: () => import(${q(files.contextFile)}),\n` : ""
    return `export default {\n  resolvers: [${resolvers.length ? `\n${resolvers.join("\n")}\n  ` : ""}],\n${context}};\n`
  })
  vfs.set("#hamur/graphql-operations", () => operationsModule(hamur, config.path))
  vfs.set("#hamur/graphql-documents", (target) => {
    if (target === "client") return "export default null;\n"
    const entries = (hamur.graphql?.operations ?? []).map(
      ({ documentId, document, depth, aliases }) =>
        `  ${q(documentId)}: { document: ${q(document)}, depth: ${depth}, aliases: ${aliases} },`,
    )
    return entries.length ? `export default {\n${entries.join("\n")}\n};\n` : "export default {};\n"
  })
}

/** In `hamur dev`, a schema or an operation file with errors makes every request answer 500 with them, which the page overlay shows. */
function graphqlErrorMiddleware(hamur: HamurContext): string[] {
  const message = graphqlErrorReport(hamur.graphql)
  if (!hamur.options.dev || !message) return []
  return [
    `  { name: "graphql-schema", handler: () => Promise.resolve({ default: () => { throw new Error(${q(message)}); } }) },`,
  ]
}

const errorPageFile = (hamur: HamurContext): Promise<string | undefined> =>
  findLayered(hamur.options, "error", hamur.adapter.extensions)

/** `app/redirect.<ext>`, the component of every redirect page the prerender writes. */
export function redirectPageFile(hamur: HamurContext): string | undefined {
  for (const extension of hamur.adapter.extensions) {
    const file = join(hamur.options.srcDir, `redirect${extension}`)
    if (existsSync(file)) return file
  }
  return undefined
}

/** On Bun a Workers binding a mount reads fails at its first use with what it names and, in a task, where the task runs instead. */
function outsideWorkerArgument(name: string, driver: string, options: Record<string, unknown>): string {
  if (driver === "cloudflare-cache")
    return `, () => outsideWorker(${q(`storage ${q(name)} uses the cloudflare-cache driver`)})`
  if (driver !== "cloudflare-kv" && driver !== "cloudflare-r2") return ""
  return `, () => outsideWorker(${q(`storage ${q(name)} uses the ${driver} binding ${q(options.binding)}`)})`
}

/**
 * A package driver is imported through a file in `buildDir` that re-exports it, so `Bun.build` resolves the package with the
 * preset's target and conditions; a virtual module has no directory to resolve a bare specifier from.
 */
function packageDriverFile(buildDir: string, specifier: string): string {
  const dir = join(buildDir, "storage-drivers")
  const file = join(dir, `${Bun.hash(specifier).toString(36)}.mjs`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, `import * as driver from ${q(specifier)};\nexport default driver.default;\n`)
  return file
}

/** The file a driver that is not built in is bundled from: its absolute path, or a package resolved from the app root. */
function driverSourceFile(hamur: HamurContext, mount: string, label: string, driver: string): string {
  try {
    const resolved = Bun.resolveSync(driver, hamur.options.rootDir)
    return isAbsolute(driver) ? resolved : packageDriverFile(hamur.options.buildDir, driver)
  } catch {
    throw new Error(`Cannot find storage driver ${q(label)} for mount ${q(mount)}`)
  }
}

const FS_DATA_PRESETS = ["bun", "node", "static"]
const fsData = (preset: string) => FS_DATA_PRESETS.includes(preset) || runtimeName(preset) === "static"

/** A mount as the server entry writes it: `driver` is the label the bundle knows the driver by (never a path of the build machine), beside the options, and an overlay's layers alike. */
type EntryMount = { driver: string; [option: string]: unknown }

/** A driver the bundle imports: this copy's file of a built-in driver, else the mount's path or package. */
type DriverSource = { specifier: string; builtIn: boolean }

function entryMount(mount: StorageMount, rootDir: string, specifiers: Map<string, DriverSource>): EntryMount {
  const label = driverLabel(mount, rootDir)
  const name = builtInName(mount)
  const source =
    name === undefined ? { specifier: mount.driver, builtIn: false } : { specifier: driverFile(name), builtIn: true }
  const known = specifiers.get(label)
  if (known && known.builtIn !== source.builtIn)
    throw new Error(`Storage driver ${q(label)} names both the built-in driver and the package ${q(label)}`)
  specifiers.set(label, source)
  const options = isPlainObject(mount.options) ? mount.options : {}
  const layers = mountLayers(mount).map((layer) =>
    isStorageMount(layer) ? entryMount(layer, rootDir, specifiers) : layer,
  )
  return { ...options, ...(layers.length ? { layers } : {}), driver: label }
}

/** A mount's driver and, for `overlay`, the drivers of its layers at any depth. */
function driversOf(mount: EntryMount): string[] {
  const layers = mount.driver === "overlay" && Array.isArray(mount.layers) ? mount.layers : []
  return [
    mount.driver,
    ...layers.flatMap((layer: unknown) =>
      isPlainObject(layer) && typeof layer.driver === "string" ? driversOf(layer as EntryMount) : [],
    ),
  ]
}

/** `outsideWorker` for the server bundles that run on Bun whatever the preset (`hamur dev`, `hamur task run`). */
/** With `edge`, the lines hold no top-level `await`, which Vercel refuses when it bundles an Edge Function to CJS. */
export function storageEntry(
  hamur: HamurContext,
  { outsideWorker = false, edge = false }: { outsideWorker?: boolean; edge?: boolean } = {},
): string[] {
  const { dev, preset, rootDir, outputDir } = hamur.options
  const specifiers = new Map<string, DriverSource>()
  const entries = (mounts: Record<string, StorageMount>): Record<string, EntryMount> =>
    Object.fromEntries(Object.entries(mounts).map(([name, mount]) => [name, entryMount(mount, rootDir, specifiers)]))
  const devStorage = entries(hamur.options.devStorage)
  const configured = dev ? { ...entries(hamur.options.storage), ...devStorage } : entries(hamur.options.storage)
  const mounts = Object.entries(configured)
  const overridden = dev ? [] : Object.entries(devStorage)
  const assets = [`import "#hamur/server-assets";`]
  const all = [...mounts, ...overridden]
  const loadedAtPrerender = overridden.length > 0 && getPreset(preset).serverTarget === "browser"
  const imported = loadedAtPrerender ? mounts : all
  const drivers = [...new Set(imported.flatMap(([, mount]) => driversOf(mount)))]
  const devDrivers = [...new Set(overridden.flatMap(([, mount]) => driversOf(mount)))]
  const fromApp = (driver: string) => !specifiers.get(driver)!.builtIn
  const files = new Map<string, string>()
  for (const [name, mount] of all) {
    for (const driver of driversOf(mount)) {
      if (files.has(driver)) continue
      const { specifier, builtIn } = specifiers.get(driver)!
      files.set(driver, builtIn ? specifier : driverSourceFile(hamur, name, driver, specifier))
    }
  }
  const argument = (name: string, driver: string, options: Record<string, unknown>, factories: string) =>
    driver === "overlay"
      ? `, ${factories}, ${q(name)}`
      : fromApp(driver) || driver === "fs"
        ? `, ${q(name)}`
        : outsideWorker
          ? outsideWorkerArgument(name, driver, options)
          : ""
  const layerFactory = (driver: string, variable: string, factories: string) => {
    let call = `${variable}(o)`
    if (driver === "overlay") call = `${variable}(o, ${factories}, m)`
    else if (driver === "fs" || fromApp(driver)) call = `${variable}(o, m)`
    else if (outsideWorker && (driver === "cloudflare-kv" || driver === "cloudflare-r2")) {
      call = `${variable}(o, () => outsideWorker("storage " + JSON.stringify(m) + ${q(` uses the ${driver} binding `)} + JSON.stringify(o.binding)))`
    } else if (outsideWorker && driver === "cloudflare-cache")
      call = `${variable}(o, () => outsideWorker("storage " + JSON.stringify(m) + ${q(" uses the cloudflare-cache driver")}))`
    if (!fromApp(driver)) return `(o, m) => ${call}`
    const message = q(`: the driver ${q(driver)} has no default export that is a factory (options) => StorageDriver`)
    return `(o, m) => { if (typeof ${variable} !== "function") throw new TypeError("Storage mount " + JSON.stringify(m) + ${message}); return ${call}; }`
  }
  const factoryTable = (constant: string, list: string[], variableOf: (driver: string) => string) =>
    `const ${constant} = { ${list.map((driver) => `${q(driver)}: ${layerFactory(driver, variableOf(driver), constant)}`).join(", ")} };`
  const mountLines = (
    list: [string, EntryMount][],
    factoryOf = (driver: string) => `storageDriver${drivers.indexOf(driver)}`,
    factories = "storageFactories",
  ) =>
    list.flatMap(([name, { driver, ...options }]) => {
      const factory = factoryOf(driver)
      const mount = readsEnv(options)
        ? `mountConfigured(${q(name)}, ${q(options)}, (o) => ${factory}(o${argument(name, driver, options, factories)}));`
        : `mountStorage(${q(name)}, ${factory}(${q(options)}${argument(name, driver, options, factories)}));`
      if (!fromApp(driver)) return [mount]
      const message = `Storage mount ${q(name)}: the driver ${q(driver)} has no default export that is a factory (options) => StorageDriver`
      return [`if (typeof ${factory} !== "function") throw new TypeError(${q(message)});`, mount]
    })
  const overlays = (list: [string, EntryMount][]) => list.some(([, mount]) => mount.driver === "overlay")
  const replaced = new Set(overridden.map(([name]) => name))
  const prerenderMounts = loadedAtPrerender
    ? [
        `const loadDriver = (file) => import(file);`,
        ...devDrivers.map(
          (driver, index) => `const devStorageDriver${index} = (await loadDriver(${q(files.get(driver)!)})).default;`,
        ),
        ...(overlays(overridden)
          ? [
              factoryTable(
                "devStorageFactories",
                devDrivers,
                (driver) => `devStorageDriver${devDrivers.indexOf(driver)}`,
              ),
            ]
          : []),
        ...mountLines(overridden, (driver) => `devStorageDriver${devDrivers.indexOf(driver)}`, "devStorageFactories"),
      ]
    : mountLines(overridden)
  const lines = [
    ...(overlays(imported)
      ? [factoryTable("storageFactories", drivers, (driver) => `storageDriver${drivers.indexOf(driver)}`)]
      : []),
    ...mountLines(mounts.filter(([name]) => !replaced.has(name))),
    ...(overridden.length
      ? [
          `if (import.meta.prerender) {`,
          ...prerenderMounts,
          `} else {`,
          ...mountLines(mounts.filter(([name]) => replaced.has(name))),
          `}`,
        ]
      : []),
  ]
  const imports = drivers.map((driver, index) => {
    const file = q(files.get(driver)!)
    if (!fromApp(driver) || !isAbsolute(specifiers.get(driver)!.specifier))
      return `import storageDriver${index} from ${file};`
    return `import * as storageDriverModule${index} from ${file};\nconst storageDriver${index} = storageDriverModule${index}.default;`
  })
  const base = join(rootDir, ".data", "kv")
  const fromEntry = urlFrom(join(outputDir, "server"), base)
  const dataBase = dev ? q(base) : `dataFileURLToPath(new URL(${q(fromEntry)}, import.meta.url))`
  const data = Object.hasOwn(configured, "data")
    ? []
    : dev || fsData(preset)
      ? [
          `import dataStorageDriver from ${q(join(STORAGE, "drivers", "fs.ts"))};`,
          ...(dev ? [] : [`import { fileURLToPath as dataFileURLToPath } from "node:url";`]),
          `defaultStorage("data", () => dataStorageDriver({ base: ${dataBase} }));`,
        ]
      : [`defaultStorage("data", () => inMemoryDefault("data", ${q(preset)}));`]
  const session = Object.hasOwn(configured, "session") ? [] : sessionStorageDefault(hamur, edge)
  return [
    ...assets,
    `import { defaultStorage, inMemoryDefault, mountConfigured, mountStorage, noDefaultStorage } from ${q(join(STORAGE, "index.ts"))};`,
    ...imports,
    ...(lines.some((line) => line.includes("outsideWorker(")) ? [`import { outsideWorker } from ${q(TASK)};`] : []),
    ...lines,
    ...data,
    ...session,
  ]
}

const HAMUR_DIR = join(import.meta.dir, "../..")

/** `file` of this package from `from` as a relative URL reference, through the `node_modules/hamur` the app resolves when there is one, so it names no directory of the machine. */
function installedPath(rootDir: string, from: string, file: string): string {
  let reached = file
  for (let dir = rootDir; ; dir = dirname(dir)) {
    const installed = join(dir, "node_modules", "hamur")
    if (existsSync(join(installed, "package.json"))) {
      reached = join(installed, relative(HAMUR_DIR, file))
      break
    }
    if (dirname(dir) === dir) break
  }
  return urlFrom(from, reached)
}

/** `file` from the directory `from` as a relative URL reference, each name percent-encoded so `#`, `?` and `%` stay in the path. */
function urlFrom(from: string, file: string): string {
  return relative(from, file)
    .split(sep)
    .map((segment) => (segment === ".." ? segment : encodeURIComponent(segment)))
    .join("/")
}

/** How often, at most, the `fs` session store removes expired files. */
const SESSION_SWEEP_MS = 600_000

/** The driver of the `session` mount's default on the build's preset, or `undefined` where the preset has none. */
export function sessionDefaultDriver(hamur: HamurContext): "fs" | "cloudflare-kv" | undefined {
  const { dev, preset } = hamur.options
  if (dev || fsData(preset)) return "fs"
  return runtimeName(preset) === "cloudflare" && declaresKvNamespace(hamur, "SESSION") ? "cloudflare-kv" : undefined
}

/** The session store's default when the config has no `storage.session`: `fs` at `.data/sessions` under `hamur dev`, on bun, node and static and in every prerender; `cloudflare-kv` binding `SESSION` on cloudflare when the app's wrangler config declares it; none elsewhere. */
function sessionStorageDefault(hamur: HamurContext, edge = false): string[] {
  const { dev, preset, rootDir, outputDir } = hamur.options
  const fsFile = q(join(STORAGE, "drivers", "fs.ts"))
  const base = join(rootDir, ".data", "sessions")
  const driver = sessionDefaultDriver(hamur)
  if (dev)
    return [
      `import sessionStorageDriver from ${fsFile};`,
      `defaultStorage("session", () => sessionStorageDriver({ base: ${q(base)} }, "session", { private: true, sweepEveryMs: ${SESSION_SWEEP_MS} }));`,
    ]
  const fromEntry = urlFrom(join(outputDir, "server"), base)
  if (driver === "fs") {
    return [
      `import sessionStorageDriver from ${fsFile};`,
      `import { fileURLToPath as sessionFileURLToPath } from "node:url";`,
      `defaultStorage("session", () => sessionStorageDriver({ base: sessionFileURLToPath(new URL(${q(fromEntry)}, import.meta.url)) }, "session", { private: true, sweepEveryMs: ${SESSION_SWEEP_MS} }));`,
    ]
  }
  const served =
    driver === "cloudflare-kv"
      ? [
          `import sessionStorageDriver from ${q(join(STORAGE, "drivers", "cloudflare-kv.ts"))};`,
          `const sessionStorageDefault = () => defaultStorage("session", () => sessionStorageDriver({ binding: "SESSION" }));`,
        ]
      : [
          `const sessionStorageDefault = () => noDefaultStorage("session", ${q(
            runtimeName(preset) === "cloudflare"
              ? 'add a kv_namespaces entry with binding "SESSION" to the wrangler config, or set storage.session'
              : `set storage.session (the ${preset} preset has no default)`,
          )});`,
        ]
  if (edge)
    return [
      ...served,
      `if (import.meta.prerender) defaultStorage("session", () => inMemoryDefault("session", ${q(preset)})); else sessionStorageDefault();`,
    ]
  return [
    ...served,
    `if (import.meta.prerender) {`,
    `  const loadAtPrerender = (file) => import(file);`,
    `  const sessionFsDriver = (await loadAtPrerender(new URL(${q(installedPath(rootDir, join(outputDir, "server"), join(STORAGE, "drivers", "fs.ts")))}, import.meta.url).href)).default;`,
    // A worker bundle carries this branch too, so it names no node: module; the prerender reads it on the build machine.
    `  const sessionBase = decodeURIComponent(new URL(${q(fromEntry)}, import.meta.url).pathname).replace(/^\\/(?=[A-Za-z]:)/, "");`,
    `  defaultStorage("session", () => sessionFsDriver({ base: sessionBase }, "session", { private: true, sweepEveryMs: ${SESSION_SWEEP_MS} }));`,
    `} else sessionStorageDefault();`,
  ]
}

const exportScanners = { ts: new Bun.Transpiler({ loader: "ts" }), tsx: new Bun.Transpiler({ loader: "tsx" }) }

/** The adapter's client entry exports `hydrationCanBeAborted`, so the client entry holds the clicks before `start`. */
export async function holdsClicks(file: string): Promise<boolean> {
  try {
    return exportScanners[/\.[cm]?ts$/.test(file) ? "ts" : "tsx"]
      .scan(await Bun.file(file).text())
      .exports.includes("hydrationCanBeAborted")
  } catch {
    return false
  }
}

/** `Adapter.resumes` in `hamur build`; `hamur dev` loads the route's modules on load. */
export const resumes = (hamur: HamurContext): boolean => hamur.adapter.resumes === true && !hamur.options.dev

/** A resumed build whose client has nothing to run on load: no client plugin and no reports, WebMCP, service worker or server island, outside the hash history. Its entry loads on the first link event. */
export const startsOnEvent = (hamur: HamurContext): boolean =>
  resumes(hamur) &&
  hamur.options.app.history !== "hash" &&
  pluginsFor(hamur.plugins, "client").length === 0 &&
  [reportsImport, webmcpImport, serviceWorkerImport, serverIslandsImport].every((lines) => lines(hamur).length === 0)

/** The one exported function of `src/runtime/<file>` as minified function text. */
function runtimeFunctionSource(file: string): string {
  const code = new Bun.Transpiler({ loader: "ts", minifyWhitespace: true }).transformSync(
    readFileSync(join(RUNTIME, file), "utf8"),
  )
  return code
    .trim()
    .replace(/^export\s+/, "")
    .replace(/;$/, "")
}

/** `startTrigger` of `src/runtime/start-trigger.ts` as minified function text. */
export const startTriggerSource = (): string => runtimeFunctionSource("start-trigger.ts")

/** `earlyImport` of `src/runtime/early-import.ts` as minified function text. */
export const earlyImportSource = (): string => runtimeFunctionSource("early-import.ts")

export async function registerVirtualModules(hamur: HamurContext): Promise<void> {
  const { vfs, options, adapter } = hamur
  const resolveFromRoot = (specifier: string) => Bun.resolveSync(specifier, options.rootDir)

  await prepareServerOnlyPages(hamur)
  vfs.set("#hamur/server-assets", () => serverAssetsModule(hamur))
  vfs.set("#hamur/asset-reader", () => assetReaderModule(hamur))
  vfs.set("#hamur/routes", (target) => {
    const routes =
      target === "client" && discoversLazily(hamur)
        ? partitionRoutes(hamur.routes, options.app.caseSensitive).entry
        : hamur.routes
    const bundles = target === "server" ? serverBundles(hamur) : undefined
    return `export default ${source(routeValues(hamur, routes, target, options.rootDir, undefined, bundles))};\nexport const notFound = ${hamur.notFound ? `() => import(${q(hamur.notFound)})` : "undefined"};\n`
  })
  vfs.set(
    "#hamur/route-chunks",
    () => `export default ${source(routeValues(hamur, hamur.routes, "client", options.rootDir))};\n`,
  )
  vfs.set("#hamur/route-paths", () => routePathsModule(hamur))
  vfs.set("#hamur/params", () => paramsModule(hamur))
  vfs.set("#hamur/layouts", (target) => {
    const entries = hamur.layouts.map((layout) => `  ${q(layout.name)}: () => import(${q(layout.file)}),`)
    const withLoader = hamur.layouts.filter((layout) => layout.loader)
    const loaders =
      target === "client"
        ? `export const loaders = ${q(withLoader.map((layout) => layout.name))};\n`
        : `export const loaders = {${withLoader.map((layout) => `\n  ${q(layout.name)}: () => import(${q(layout.loader!)}),`).join("")}${withLoader.length ? "\n" : ""}};\n`
    const searchKeys = `export const searchKeys = ${q(Object.fromEntries(withLoader.flatMap((layout) => (layout.searchKeys ? [[layout.name, layout.searchKeys]] : []))))};\n`
    const shared = withLoader.filter((layout) => layout.sharedLoader)
    const sharedLoaders = `export const sharedLoaders = {${shared.map((layout) => `\n  ${q(layout.name)}: () => import(${q(layout.loader!)}),`).join("")}${shared.length ? "\n" : ""}};\n`
    return `${entries.length ? `export default {\n${entries.join("\n")}\n};\n` : "export default {};\n"}${loaders}${searchKeys}${sharedLoaders}`
  })
  const minifyDocuments = hamur.options.build.minifyHtml && !hamur.options.dev
  vfs.set(
    "#hamur/documents",
    () =>
      `export default ${q(Object.fromEntries(hamur.documents.map((document) => [document.name, minifyDocuments ? minifyHtml(document.source) : document.source])))};\n`,
  )
  vfs.set("#hamur/app-root", () =>
    hamur.appRoot ? `export default () => import(${q(hamur.appRoot)});\n` : "export default undefined;\n",
  )
  vfs.set("#hamur/middleware", () => {
    const entries = [
      ...hamur.middleware.map(
        (entry) => `  { name: ${q(shownFile(options.rootDir, entry.path))}, load: () => import(${q(entry.path)}) },`,
      ),
      ...rootFolderConfigs(hamur).map(
        (file) => `  { name: ${q(shownFile(options.rootDir, file))}, meta: true, load: () => import(${q(file)}) },`,
      ),
    ]
    return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
  })
  vfs.set("#hamur/plugins", (target) => {
    const here = new Set(pluginsFor(hamur.plugins, target))
    const kit = new Set(kitState(hamur).plugins)
    const entries = hamur.plugins.map((plugin) => {
      if (!here.has(plugin)) return `  { name: ${q(pluginName(plugin.src))} },`
      return `  { name: ${q(pluginName(plugin.src))}, file: ${q(shownFile(options.rootDir, plugin.src))}, ${kit.has(plugin) ? "module: true, " : ""}load: () => import(${q(plugin.src)}) },`
    })
    return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
  })
  vfs.set("#hamur/server-routes", (target) => {
    if (target === "client") return "export default [];\n"
    const entries = hamur.serverRoutes.map(({ name, path, method, file, fn }) => {
      return `  { name: ${q(name)}, path: ${q(path)}, ${method ? `method: ${q(method)}, ` : ""}file: ${q(shownFile(options.rootDir, file))}, fn: ${q({ ...fn, file: shownFile(options.rootDir, fn.file), handlerImport: undefined })}, handler: () => import(${q(file)}).then((module) => ({ default: module[${q(fn.export)}] })) },`
    })
    return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
  })
  vfs.set(SERVER_COMPONENTS_MODULE, (target) => {
    const entries = target === "server" ? (hamur.serverComponents ?? []) : []
    return entries.length
      ? `export default new Map([\n${entries.map(({ name, file }) => `  [${q(name)}, () => import(${q(file)})],`).join("\n")}\n]);\n`
      : "export default new Map();\n"
  })
  vfs.set("#hamur/server-islands", (target) => {
    const entries = target === "server" ? (hamur.serverIslands ?? []) : []
    return entries.length
      ? `export default new Map([\n${entries.map(({ name, file }) => `  [${q(name)}, () => import(${q(file)})],`).join("\n")}\n]);\n`
      : "export default new Map();\n"
  })
  vfs.set("#hamur/server-handlers", (target) =>
    target === "client" ? "export default new Map();\n" : functionTableModule(doorFiles(hamur), hamur.closedHandlers),
  )
  vfs.set("#hamur/markdown-components", () => markdownComponentsModule(hamur))
  registerGraphQLModules(hamur)
  vfs.set("#hamur/server-middleware", (target) => {
    if (target === "client") return "export default [];\n"
    const entries = graphqlErrorMiddleware(hamur)
    return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
  })

  vfs.set("#hamur/server-root", (target) => {
    if (target === "client") return "export default [];\n"
    const roots = serverRootOrder(doorTable(hamur))
    for (const [index, { root }] of roots.entries()) vfs.set(`#hamur/server-root-${index}`, () => root.text, "ts")
    return [
      ...roots.map((_, index) => `import root${index} from "#hamur/server-root-${index}";`),
      `export default [${roots.map(({ door }, index) => `{ door: ${q(shownFile(options.rootDir, door.door))}, kind: ${q(door.kind)}, server: root${index} }`).join(", ")}];`,
      "",
    ].join("\n")
  })

  vfs.set("#hamur/tasks", (target) => tasksModule(hamur, target))
  vfs.set(AUTHZ_POLICIES_MODULE, (target) => authzModule(hamur, target))

  vfs.set("#hamur/client-reports", () => clientReportsModule(hamur))

  vfs.set("#hamur/webmcp", (target) => webmcpModule(hamur, target))
  vfs.set("#hamur/mcp", (target) => mcpModule(hamur, target))

  vfs.set("#hamur/client-paths", async () => {
    const { syncedState, fallbackProxy } = options.server
    const paths = clientPaths(
      hamur.serverRoutes,
      await scanPublicFiles(publicDirs(options)),
      hamur.routeRules,
      syncedState ? (syncedState.path ?? SYNCED_PATH) : undefined,
      fallbackProxy !== undefined,
      pagePatterns(hamur.routes),
    )
    if (!readsPayloadFiles(options)) return `export default ${q(paths)};\n`
    const prerender = payloadPatterns(hamur.routeRules)
    return `export default ${q({ ...paths, ...(prerender.length ? { prerender } : {}), payloads: true })};\n`
  })

  vfs.set("#hamur/config", (target) => {
    const runtimeConfig = target === "server" ? options.runtimeConfig : options.runtimeConfig.public
    const { tenants, ...clientSite } = options.site
    const site = target === "server" ? options.site : clientSite
    return [
      `export const runtimeConfig = ${q(runtimeConfig)};`,
      `export const app = ${q(configApp(options.app, target))};`,
      `export const ssr = ${q(options.ssr)};`,
      `export const site = ${q(site)};`,
      `export default { runtimeConfig, app, ssr, site };`,
      "",
    ].join("\n")
  })

  vfs.set("#hamur/router-options", () => routerOptionsModule(hamur))

  registerEnvModules(hamur)
  vfs.set("#hamur/transport", () => transportModule(hamur))
  vfs.set("#hamur/search-codec", () => searchCodecModule(hamur))
  vfs.set("#hamur/reroute", () => rerouteModule(hamur))
  vfs.set("#hamur/redirects", (target) => redirectsModule(hamur, target))
  vfs.set("#hamur/fixed-params", () => fixedParamsModule(hamur))
  vfs.set("#hamur/shells", () => shellsModule(hamur))

  vfs.set(
    "#hamur/manifest",
    async () =>
      `export default ${q(hamur.manifest)};\nexport const buildId = ${q(hamur.buildId ?? (await buildIdOf(hamur.manifest)))};\n`,
  )

  vfs.set("#hamur/error-page", async () => {
    const file = (await errorPageFile(hamur)) ?? (adapter.errorPage && resolveFromRoot(adapter.errorPage))
    return file ? `export { default } from ${q(file)};\n` : "export default undefined;\n"
  })

  vfs.set("#hamur/redirect-page", () => {
    const file = redirectPageFile(hamur)
    return file ? `export { default } from ${q(file)};\n` : "export default undefined;\n"
  })

  vfs.set("#hamur/chunk-graph", () =>
    [
      `import { installPreload } from ${q(join(RUNTIME, "preload.ts"))};`,
      `installPreload(${q(graphSpecifier(options.appId))}, ${q(options.app.crossOrigin ?? false)}${adapter.renderImports ? ", undefined, true" : ""});`,
      "",
    ].join("\n"),
  )

  vfs.set("#hamur/app-modules", async () =>
    [
      ...globalCssImports(hamur),
      `export { default as plugins } from "#hamur/plugins";`,
      `export { default as middleware } from "#hamur/middleware";`,
      !resumes(hamur)
        ? `export { default as errorPage } from "#hamur/error-page";`
        : ((await errorPageFile(hamur)) ?? adapter.errorPage)
          ? `export const errorPage = () => import("#hamur/error-page");`
          : `export const errorPage = undefined;`,
      "",
    ].join("\n"),
  )

  const islandEntry = options.experimental.islands ? adapter.islandEntry : undefined
  if (islandEntry) vfs.set("#hamur/islands", () => islandsRuntimeModule(hamur, resolveFromRoot(islandEntry)))

  vfs.set("#hamur/client-entry", async () => {
    const clientEntry = resolveFromRoot(adapter.clientEntry)
    const onEvent = startsOnEvent(hamur)
    const holds = !onEvent && (await holdsClicks(clientEntry))
    const prerenderedData = runtimeName(options.preset) === "static" && !options.dev && options.app.history !== "hash"
    return [
      ...(options.dev || options.build.clientBundle === "single" || options.build.clientBundle === "inline"
        ? []
        : [`import "#hamur/chunk-graph";`]),
      `import routes, { notFound } from "#hamur/routes";`,
      `import layouts, { loaders as layoutLoaders, searchKeys as layoutSearchKeys, sharedLoaders as layoutSharedLoaders } from "#hamur/layouts";`,
      ...appRootImport(hamur),
      ...(options.dev ? devGlobalImports(hamur) : []),
      `import "#hamur/transport";`,
      `import "#hamur/search-codec";`,
      `import "#hamur/reroute";`,
      `import "#hamur/params";`,
      `import "#hamur/route-paths";`,
      `import paths from "#hamur/client-paths";`,
      ...reportsImport(hamur),
      ...webmcpImport(hamur),
      ...serviceWorkerImport(hamur),
      ...serverIslandsImport(hamur),
      ...featureImports(hamur),
      ...routerImports(hamur),
      `import { app } from "#hamur/config";`,
      `import * as adapter from ${q(clientEntry)};`,
      `import { ${[...(holds ? ["holdClicks"] : []), ...(options.dev ? [] : ["loadAppModules"]), "start"].join(", ")} } from ${q(join(RUNTIME, "client.ts"))};`,
      ...(discoversLazily(hamur)
        ? [`import { createRouteDiscovery } from ${q(join(import.meta.dir, "../app/route-manifest.ts"))};`]
        : []),
      `import { setChunkErrors } from ${q(join(import.meta.dir, "../app/chunk.ts"))};`,
      ...(prerenderedData ? [`import { setPrerenderedData } from ${q(join(import.meta.dir, "../app/data.ts"))};`] : []),
      ...(holds
        ? [
            `const clicks = holdClicks(app.baseURL, ${q(options.app.history === "hash")}${scopedApp(options.appId) ? ", app.rootId" : ""});`,
          ]
        : []),
      ...(onEvent ? [`const clicks = ${globalAccess(appGlobal("_start", options.appId))}?.clicks;`] : []),
      ...(prerenderedData ? [`setPrerenderedData(true);`] : []),
      `setChunkErrors(app.chunkErrors);`,
      ...(options.dev
        ? []
        : [
            `const modules = await loadAppModules(() => import("#hamur/app-modules")${holds || onEvent ? ", clicks" : ""});`,
          ]),
      `${options.dev ? "" : onEvent ? "export const started = modules && " : "if (modules) "}start(${objectLines([
        "routes",
        "layouts",
        "layoutLoaders",
        "layoutSearchKeys",
        "layoutSharedLoaders",
        "data: app.data",
        ...appRootOption(hamur),
        "notFound",
        "notFoundMode: app.notFoundMode",
        ...(options.dev
          ? ["middleware", "plugins", "errorPage"]
          : ["middleware: modules.middleware", "plugins: modules.plugins", "errorPage: modules.errorPage"]),
        "adapter",
        "rootId: app.rootId",
        "baseURL: app.baseURL",
        "buildAssetsDir: app.buildAssetsDir",
        ...(options.dev ? [] : ["cdnURL: app.cdnURL"]),
        "pendingWhenIdle: app.asyncData?.pendingWhenIdle",
        "routeAnnouncer: app.routeAnnouncer",
        "link: app.link",
        "trailingSlash: app.trailingSlash",
        ...routerOptionLines(hamur),
        "linkProtocols: app.linkProtocols",
        "cookieStore: app.cookieStore",
        "crossOrigin: app.crossOrigin",
        "prefetchPreloadTags: app.prefetchPreloadTags",
        "pageTransition: app.pageTransition",
        "layoutTransition: app.layoutTransition",
        "viewTransition: app.viewTransition",
        "keepalive: app.keepalive",
        "navigation: app.navigation",
        "update: app.update",
        "restoreState: app.restoreState",
        "paths",
        ...(holds || onEvent ? ["clicks"] : []),
        ...(resumes(hamur) ? ["resumes: true"] : []),
        ...reportsOption(hamur),
        ...webmcpOption(hamur),
        ...serviceWorkerOption(hamur),
        ...serverIslandsOption(hamur),
        ...offlineRetryOption(hamur),
        ...featureOption(hamur),
        ...appHeadOption(hamur),
        ...(discoversLazily(hamur)
          ? [
              "discoverRoutes: createRouteDiscovery",
              `routeSegments: ${q([...partitionRoutes(hamur.routes, options.app.caseSensitive).segments.keys()])}`,
            ]
          : []),
      ])}).catch((error) => ${onEvent ? "(console.error(error), Promise.reject(error))" : "console.error(error)"});`,
      "",
    ].join("\n")
  })

  /** `edge` is the second bundle a `function: { runtime: "edge" }` rule asks of a vercel build. */
  const serverEntry = (edge: boolean) => {
    const view = edge ? { ...options, vercel: { ...options.vercel, runtime: "edge" as const } } : options
    const entryExports = ENTRY_EXPORT_MODULES.has(entryOf(view))
    const preset = getPreset(options.preset)
    const onEdge =
      options.preset === "netlify-edge" ||
      options.preset === "lambda-edge" ||
      (options.preset === "vercel" && view.vercel.runtime === "edge")
    const serveFiles = preset.serveStatic
    // a process of its own writes lines to stdout and stderr; a worker, a host's function and the static build keep the console sink
    const lineSink = preset.ownsProcess && !onEdge
    const contextFactory = serverTargetOf(view) === "browser" ? "workersAsyncContext" : "asyncContext"
    const entry = serverEntryOptions(hamur)
    const graphql = graphqlEntry(hamur)
    const logSink = logSinkEntry(hamur)
    const socket = socketEntry(hamur, entryOf(view))
    const seeds = ISR_SEED_PRESETS.has(runtimeName(options.preset)) && hasIsrRule(hamur.routeRules)
    return [
      ...(!edge && nodeReadsMaps(options, "server") ? [`import ${q(SOURCE_MAPS)};`] : []),
      `import ${q(APP_SIDE)};`,
      ...mcpImport(hamur),
      ...(preset.runtimeEnv ? [`import ${q(preset.runtimeEnv)};`] : []),
      ...(serverTargetOf(view) === "browser" ? [] : [`import ${q(NODE_HANDLER)};`]),
      ...envEntryImports(hamur),
      ...(serveFiles ? [staticReader(hamur, preset.serverTarget)] : []),
      ...storageEntry(hamur, { edge: onEdge }),
      ...passwordEntry(view),
      ...(preset.serveStatic || preset.prerender ? [`import "#hamur/asset-reader";`] : []),
      `import routes, { notFound } from "#hamur/routes";`,
      `import layouts, { loaders as layoutLoaders, searchKeys as layoutSearchKeys, sharedLoaders as layoutSharedLoaders } from "#hamur/layouts";`,
      `import documents from "#hamur/documents";`,
      ...appRootImport(hamur),
      `import middleware from "#hamur/middleware";`,
      `import plugins from "#hamur/plugins";`,
      `import manifest, { buildId } from "#hamur/manifest";`,
      `import "#hamur/transport";`,
      `import "#hamur/search-codec";`,
      `import "#hamur/reroute";`,
      `import redirects from "#hamur/redirects";`,
      `import fixedParams from "#hamur/fixed-params";`,
      `import shells from "#hamur/shells";`,
      `import "#hamur/params";`,
      `import "#hamur/route-paths";`,
      `import serverRoutes from "#hamur/server-routes";`,
      `import serverFunctions from "#hamur/server-handlers";`,
      `import serverMiddleware from "#hamur/server-middleware";`,
      `import serverRoot from "#hamur/server-root";`,
      `import tasks from "#hamur/tasks";`,
      ...authzEntry(hamur),
      `const loadErrorPage = () => import("#hamur/error-page");`,
      ...(redirectPageFile(hamur) ? [`import redirectPage from "#hamur/redirect-page";`] : []),
      `import { app, ssr, site } from "#hamur/config";`,
      ...runtimeConfigLines(),
      `import * as adapter from ${q(resolveFromRoot(adapter.serverEntry))};`,
      `import { createAppHandler } from ${q(join(RUNTIME, "handler.ts"))};`,
      ...(seeds ? [`import { isrSeedReader } from ${q(ISR_SEEDS)};`] : []),
      ...entry.imports,
      ...graphql.imports,
      ...logSink.imports,
      `import { ${[...(lineSink ? ["writeLine"] : []), contextFactory].join(", ")} } from ${q(TELEMETRY)};`,
      `const handler = createAppHandler(${objectLines([
        "routes",
        "layouts",
        "layoutLoaders",
        "layoutSearchKeys",
        "layoutSharedLoaders",
        "documents",
        ...appRootOption(hamur),
        "notFound",
        "notFoundMode: app.notFoundMode",
        "middleware",
        "plugins",
        "adapter",
        "rootId: app.rootId",
        ...appIdOption(hamur),
        "baseURL: app.baseURL",
        "buildAssetsDir: app.buildAssetsDir",
        "pendingWhenIdle: app.asyncData?.pendingWhenIdle",
        "routeAnnouncer: app.routeAnnouncer",
        "link: app.link",
        "keepalive: app.keepalive",
        "trailingSlash: app.trailingSlash",
        ...(options.app.origin === undefined ? [] : ["origin: app.origin"]),
        "caseSensitive: app.caseSensitive",
        "linkProtocols: app.linkProtocols",
        "teleport: { id: app.teleportId, tag: app.teleportTag, attrs: app.teleportAttrs }",
        "root: { tag: app.rootTag, attrs: app.rootAttrs }",
        "spaLoader: app.spaLoader",
        "scripts: app.scripts",
        "crossOrigin: app.crossOrigin",
        ...(options.experimental.runtimeBaseURL ? ["runtimeBaseURL: true"] : []),
        ...(options.build.minifyHtml ? [`minifyHtml: { body: ${hamur.adapter.name === "html"} }`] : []),
        "manifest",
        "buildId",
        ...webManifestOption(hamur),
        ...appHeadOption(hamur),
        "ssr",
        ...(adapter.stream === false ? ["stream: false"] : []),
        "htmlLimitedBots: app.htmlLimitedBots && new RegExp(app.htmlLimitedBots.source, app.htmlLimitedBots.flags)",
        "streamTimeout: app.streamTimeout",
        "config: { public: runtimeConfig.public }",
        "runtimeConfig",
        "runtimeDefaults",
        "site",
        "siteEnv: runtimeEnv",
        "envAtLoad",
        ...envOption(hamur),
        `runtime: { name: ${q(preset.runtime)} }`,
        `lifetime: ${q(preset.lifetime)}`,
        `startup: ${q(preset.startup)}`,
        "loadErrorPage",
        ...(redirectPageFile(hamur) ? ["redirectPage"] : []),
        "serverRoutes",
        "serverFunctions",
        "serverMiddleware",
        "serverRoot",
        "tasks",
        ...taskEndpointOption(hamur),
        ...taskQueueOption(hamur),
        ...cronEndpointOption(hamur),
        ...graphql.option,
        ...logSink.options,
        ...entry.options,
        `routeRules: ${routeRulesSource(hamur.routeRules)}`,
        "redirects",
        "fixedParams",
        "shells",
        ...(preset.cdnCacheHeader ? [`cdnCacheHeader: ${q(preset.cdnCacheHeader)}`] : []),
        ...(preset.cdnTagHeader ? [`cdnTagHeader: ${q(preset.cdnTagHeader)}`] : []),
        ...(seeds ? [`isrSeeds: isrSeedReader(new URL("./", import.meta.url))`] : []),
        "dev: import.meta.dev",
        ...(serveFiles ? ["files"] : []),
        ...(options.preset === "cloudflare-pages" || (options.preset === "cloudflare" && usesAssetsBinding(hamur))
          ? ["assetsBinding: true"]
          : []),
        ...(lineSink ? ["writeLine"] : []),
        `asyncContext: ${contextFactory}`,
        `adapterName: ${q(adapter.name)}`,
        ...(resumes(hamur) ? ["resumes: true"] : []),
        ...(startsOnEvent(hamur) ? [`startTrigger: ${q(startTriggerSource())}`] : []),
        ...(startsOnEvent(hamur) && hamur.entryImports?.length ? [`entryImports: ${q(hamur.entryImports)}`] : []),
        ...(resumes(hamur) ? [`earlyImport: ${q(earlyImportSource())}`] : []),
        `resourceInfo: ${q(resourceInfo(options.rootDir))}`,
      ])});`,
      ...(preset.startup === "request" ? [] : ["await handler.ready();"]),
      ...runOnStartLines(hamur),
      `import serve${entryExports ? ", { entryExports as __hamurEntryExports }" : ""} from ${q(entryOf(view))};`,
      `const __hamurServeOptions = { maxBodySize: ${q(options.server.maxBodySize)}, maxRequestBodySize: ${q(options.server.maxRequestBodySize)}, compress: ${q(options.server.compress)}, node: ${q(options.node)}${scheduledOption(hamur)}${isrOption(hamur)}${cdnPurgeOption(hamur)}${pubsubOption(hamur)}${listenOption(hamur)}${staticRoutesOption(hamur)}${awsLambdaOption(hamur)}${azureOption(hamur)}${bunSocketOption(hamur)}${socket.option} };`,
      `${options.preset === "node-middleware" || HANDLER_EXPORT_PRESETS.has(options.preset) ? "const __hamurEntry =" : "export default"} serve(handler, __hamurServeOptions);`,
      ...(entryExports ? ENTRY_EXPORTS : []),
      ...(options.preset === "node-middleware" ? NODE_MIDDLEWARE_EXPORTS : []),
      ...(HANDLER_EXPORT_PRESETS.has(options.preset) ? AWS_LAMBDA_EXPORTS : []),
      ...socket.lines,
      ...serverExports(doorTable(hamur)).map(
        ({ name, file, exported }) => `export { ${exported} as ${name} } from ${q(file)};`,
      ),
      "",
    ].join("\n")
  }
  vfs.set("#hamur/server-entry", () => serverEntry(false))
  vfs.set("#hamur/server-entry-edge", () => serverEntry(true))

  const addedSink = kitState(hamur).logSink
  if (addedSink)
    vfs.set(
      "#hamur/log-sink",
      () =>
        `export { default } from ${q(addedSink.src)};\nexport const src = ${q(shownFile(options.rootDir, addedSink.src))};\n`,
    )

  for (const template of hamur.templates) {
    vfs.setTemplate(
      `#hamur/${template.filename}`,
      (_target, module) => template.getContents(hamur, module),
      templateLoader(template.filename),
    )
  }
}
