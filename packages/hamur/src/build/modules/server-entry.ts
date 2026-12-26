import type { VirtualModuleSpec } from "../vfs.ts"
import { type RouteRuleTable, hasIsrRule } from "../../shared/route-rules.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { platformQueue, scheduledTaskTable, queueBinding } from "../tasks.ts"
import { parseCron } from "../../server/cron.ts"
import { isrBypassToken } from "../../presets/vercel-isr.ts"
import { runtimeName, findPreset, getPreset, resolveFeatures, entryOf, serverTargetOf } from "../../presets/index.ts"
import { exportsMetrics, passwordEntry } from "../../presets/check.ts"
import { sharedClientFiles } from "../../presets/static-routes.ts"
import { assetsPath } from "../asset-name.ts"
import { documentPages } from "../fixed-params.ts"
import { usesSocketObject, usesAssetsBinding } from "../../presets/cloudflare-output.ts"
import { kitState } from "../../kit/context.ts"
import { ENV_SOURCE, envEntryImports, envOption } from "../env.ts"
import { SERVER_COMPONENTS_MODULE } from "../import-guard.ts"
import { islandDirectivesOption } from "../islands.ts"
import { withTrustedTypes } from "../../runtime/csp.ts"
import { scopedApp } from "../../shared/app-id.ts"
import type { McpMetadataRecord } from "../../server/mcp/metadata.ts"
import { hasShellRule } from "../../shared/shells.ts"
import { callableById, doorFiles, serverExports, doorTable, withoutAddress } from "../functions.ts"
import { readFileSync } from "node:fs"
import { ISR_SEED_PRESETS } from "../../presets/isr-seeds.ts"
import { nodeReadsMaps } from "../defines.ts"
import { authzEntry } from "../authz.ts"
import {
  TASK,
  PRERENDER,
  RUNTIME,
  servesMcp,
  appRootImport,
  redirectPageFile,
  objectLines,
  appRootOption,
  appHeadOption,
  resumes,
  startsOnEvent,
  resourceInfo,
} from "../module-parts.ts"
import { guardedReader, staticReader } from "../static-reader.ts"
import { withholdsGuardedFiles } from "../../presets/access-rules.ts"
import { storageEntry } from "../storage-entry.ts"

const q = JSON.stringify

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

const OPENAPI = join(import.meta.dir, "../../server/openapi.ts")

const METRICS = join(import.meta.dir, "../../server/telemetry/metrics.ts")

const LOG_OTLP = join(import.meta.dir, "../../server/telemetry/otlp-logs.ts")

const CLIENT_REPORTS_SERVER = join(import.meta.dir, "../../server/telemetry/client-reports.ts")

const GRAPHQL_HTTP = join(import.meta.dir, "../../server/graphql/http.ts")

const GRAPHQL_PARSER = join(import.meta.dir, "../../server/graphql/parser.ts")

const GRAPHQL_VALIDATE = join(import.meta.dir, "../../server/graphql/validate.ts")

const GRAPHQL_INTROSPECTION = join(import.meta.dir, "../../server/graphql/introspection.ts")

const GRAPHQL_SUBSCRIBE = join(import.meta.dir, "../../server/graphql/subscribe.ts")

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

const TELEMETRY = join(import.meta.dir, "../../presets/telemetry.ts")

/** Asks Node to read the server's linked maps; the first import of the entry, so a load-time error of any module is mapped. */
const SOURCE_MAPS = join(import.meta.dir, "../../presets/source-maps.ts")

/** Prints a start error of the node entry without the throw site's source line; imported before any app module, so a load-time error is covered. */
const NODE_START = join(import.meta.dir, "../../presets/node-start.ts")
const NODE_ENTRY = join(import.meta.dir, "../../presets/node.ts")

/** Fills `hamur/app`'s server side; imported first, so it is filled before any app module evaluates. */
const APP_SIDE = join(import.meta.dir, "../../server/app-side.ts")

/** The preset entry modules that export `entryExports`, so the server entry exports `fetch`, `listen` and `renderPage`: bun, bun-compile, node and the presets that run node's entry. */
const ENTRY_EXPORT_MODULES = new Set(
  ["bun.ts", "bun-compile.ts", "node.ts"].map((file) => join(import.meta.dir, "../../presets", file)),
)

/** The preset entry modules that export `platformSteps`, what the app handler runs around every answer. */
const PLATFORM_STEP_MODULES = new Set([...ENTRY_EXPORT_MODULES, join(import.meta.dir, "../../presets/vercel-bun.ts")])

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
  if (
    preset !== "bun" ||
    server.staticRoutesMax <= 0 ||
    server.csp ||
    server.requestLog ||
    server.tracing ||
    server.metrics ||
    server.serverTiming
  )
    return ""
  const rules = Object.keys(hamur.routeRules).length ? `, rules: ${routeRulesSource(hamur.routeRules)}` : ""
  const shared = sharedClientFiles(hamur.manifest, assetsPath(hamur))
  if (!shared.length) return ""
  return `{ dir: new URL("../public/", import.meta.url), table: files.table, files: ${q(shared)}, baseURL: ${q(app.baseURL)}, assetsPath: ${q(assetsPath(hamur))}, max: ${q(server.staticRoutesMax)}, securityHeaders: ${q(server.securityHeaders)}, caseSensitive: ${app.caseSensitive}${rules} }`
}

/** `awsLambda.streaming` for the aws-lambda entry. */
function awsLambdaOption(hamur: HamurContext): string {
  return hamur.options.preset === "aws-lambda" ? `, awsLambda: ${q(hamur.options.awsLambda)}` : ""
}

/** The options used after ready are factories so an imported entry starts no tasks or relay. */
function bunInstallers(hamur: HamurContext, http: boolean) {
  const {
    options: { server, preset, dev },
    serverRoutes,
  } = hamur
  const imports: string[] = []
  const options: string[] = []
  const ready: string[] = []
  const use = (file: string, names: string) =>
    imports.push(`import { ${names} } from ${q(join(import.meta.dir, "../../presets", file))};`)
  if (http) use("bun-query.ts", "queryRecord")
  const routes = staticRoutesOption(hamur)
  const compress = server.compress
  if (compress) {
    use("encode.ts", routes ? "compressionSteps, staticEncoder" : "compressionSteps")
    imports.push(`const compression = ${q(compress)};`)
  }
  if (routes) {
    use("static-routes.ts", "staticRoutes")
    options.push(
      `routes: fallback => staticRoutes(${routes}, fallback${compress ? ", staticEncoder(compression)" : ""})`,
    )
  }
  if (server.pubsub && preset === "bun") {
    use("bun-pubsub.ts", "startRelay")
    options.push(`startRelay: () => startRelay(${q(server.pubsub)})`)
  }
  const schedules = scheduledTaskTable(hamur)
  if (schedules.length) {
    use("bun-cron.ts", "startCron")
    options.push(`startCron: () => startCron(${q(schedules)})`)
  }
  const socketRoute = serverRoutes.some((route) => route.fn?.websocket)
  if (socketRoute || server.syncedState || dev) {
    const settings = socketRoute && preset === "bun"
    use("bun-sockets.ts", settings ? "bunSockets, bunSocketSettings" : "bunSockets")
    if (settings) ready.push("const socketSettings = bunSocketSettings(await handler.socketOptions());")
    options.push(
      `sockets: maxPayloadLength => bunSockets({ maxPayloadLength${settings ? ", ...socketSettings" : ""} })`,
    )
  }
  return { imports, ready, options, steps: compress ? "compressionSteps(compression)" : "" }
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

const ISR_SEEDS = join(import.meta.dir, "../../presets/isr-seeds.ts")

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
export function serverEntryOptions(hamur: HamurContext, components = true): { imports: string[]; options: string[] } {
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
  const documents = speculationRules ? documentPages(hamur) : []
  const metadata = mcpMetadataRecords(hamur)
  return {
    imports: [
      ...(components
        ? [
            `import serverComponents from ${q(SERVER_COMPONENTS_MODULE)};`,
            `import serverIslands from "#hamur/server-islands";`,
          ]
        : []),
      ...(speculationRules || hamur.options.dev ? [`import paths from "#hamur/client-paths";`] : []),
      ...(openapi === false ? [] : [`import { createOpenAPI } from ${q(OPENAPI)};`]),
      ...(metrics ? [`import { createServerMetrics } from ${q(METRICS)};`] : []),
      ...(server.logOtlp ? [`import { createOtlpLogSink } from ${q(LOG_OTLP)};`] : []),
      ...(reports ? [`import { createClientReports } from ${q(CLIENT_REPORTS_SERVER)};`] : []),
      ...(metadata.length ? [`import { createMcpMetadata } from ${q(MCP_METADATA)};`] : []),
      ...(kitState(hamur).tenantSource ? [`import tenantSource from "#hamur/tenant-source";`] : []),
    ],
    options: [
      ...(components ? ["serverComponents", "serverIslands"] : []),
      ...islandDirectivesOption(hamur),
      `server: ${q({ ...server, csp: server.csp && withTrustedTypes(server.csp, hamur.adapter.trustedTypesPolicies, hamur.options.dev) })}`,
      ...(speculationRules ? [`speculationRules: ${q(speculationRules)}`] : []),
      ...(documents.length ? [`documentPages: ${q(documents)}`] : []),
      ...(speculationRules || hamur.options.dev ? ["paths"] : []),
      ...(openapi === false ? [] : [`openapi: createOpenAPI(${q(openapi)})`]),
      ...(metrics ? ["createMetrics: createServerMetrics"] : []),
      ...(server.logOtlp ? ["createLogOtlp: createOtlpLogSink"] : []),
      ...(reports ? ["createClientReports"] : []),
      ...(metadata.length ? [`mcpMetadata: createMcpMetadata(${q(metadata)})`] : []),
      ...(kitState(hamur).tenantSource ? ["tenantSource"] : []),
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

/** The handler's `appId` line, left out for the default so the default entry stays as it was. */
export const appIdOption = (hamur: HamurContext): string[] =>
  scopedApp(hamur.options.appId) ? [`appId: ${q(hamur.options.appId)}`] : []

const MCP_METADATA = join(import.meta.dir, "../../server/mcp/metadata.ts")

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

/** The one exported function of `src/runtime/<file>` as minified function text, with `names` its local names too. */
function runtimeFunctionSource(file: string, names = false): string {
  const code = new Bun.Transpiler({
    loader: "ts",
    ...(names ? { minify: { whitespace: true, identifiers: true, syntax: true } } : { minifyWhitespace: true }),
  }).transformSync(readFileSync(join(RUNTIME, file), "utf8"))
  return code
    .trim()
    .replace(/^export\s+/, "")
    .replace(/;$/, "")
}

/** `startTrigger` of `src/runtime/start-trigger.ts` as minified function text. */
export const startTriggerSource = (): string => runtimeFunctionSource("start-trigger.ts")

/** `earlyImport` of `src/runtime/early-import.ts` as minified function text. */
export const earlyImportSource = (): string => runtimeFunctionSource("early-import.ts")

/** `earlyTaps` of `src/runtime/early-taps.ts` as minified function text. */
export const earlyTapsSource = (): string => runtimeFunctionSource("early-taps.ts", true)

/** `earlyTaps` of `src/runtime/early-taps.ts` for the server's `earlyTaps` option; an adapter whose page resumes answers a tap itself. */
export const earlyTapsOption = (hamur: HamurContext): string[] =>
  hamur.adapter.resumes ? [] : [`earlyTaps: ${q(earlyTapsSource())}`]

/** `edge` is the second bundle a `function: { runtime: "edge" }` rule asks of a vercel build. */
export function serverEntrySource(hamur: HamurContext, edge: boolean): string {
  const { options, adapter } = hamur
  const resolveFromRoot = (specifier: string) => Bun.resolveSync(specifier, options.rootDir)
  const view = edge ? { ...options, vercel: { ...options.vercel, runtime: "edge" as const } } : options
  const entryExports = ENTRY_EXPORT_MODULES.has(entryOf(view))
  const platformSteps = PLATFORM_STEP_MODULES.has(entryOf(view))
  const entryNames = [
    ...(entryExports ? ["entryExports as __hamurEntryExports"] : []),
    ...(platformSteps ? ["platformSteps as __hamurPlatformSteps"] : []),
  ]
  const preset = getPreset(options.preset)
  const onEdge =
    options.preset === "netlify-edge" ||
    options.preset === "lambda-edge" ||
    (options.preset === "vercel" && view.vercel.runtime === "edge")
  const bun = options.preset === "bun" || options.preset === "bun-compile"
  const adapterPath = q(resolveFromRoot(adapter.serverEntry))
  const components = Boolean(options.dev || hamur.serverComponents?.length || hamur.serverIslands?.length)
  const pages = Boolean(
    components ||
    hamur.routes.length ||
    hamur.layouts.length ||
    hamur.appRoot ||
    hamur.errorPage ||
    hamur.notFound ||
    redirectPageFile(hamur) ||
    hamur.islands?.length ||
    hamur.clientComponents?.length ||
    hamur.documents.length ||
    hamur.documentComponents?.length,
  )
  const http = options.dev || hamur.serverRoutes.length > 0
  const callable = callableById(withoutAddress(hamur))
  const functions = options.dev || doorFiles(hamur).some((file) => file.exports.some(callable))
  const shells = options.dev || (pages && !!options.islands && hasShellRule(hamur.routeRules))
  const endpoints = [...(functions ? ["composeEndpoint"] : []), ...(http ? ["createRoute"] : [])]
  const installers = bun ? bunInstallers(hamur, http) : undefined
  const readers = bun && http ? ["queryRecord"] : []
  const rendering = pages
    ? ["createPages", "adapter", ...(functions ? ["submitForm"] : []), ...(shells ? ["shellStep"] : [])]
    : ["loadErrorRenderer"]
  const serveFiles = preset.serveStatic
  const guarded = withholdsGuardedFiles(preset)
  // a process of its own writes lines to stdout and stderr; a worker, a host's function and the static build keep the console sink
  const lineSink = preset.ownsProcess && !onEdge
  const contextFactory = serverTargetOf(view) === "browser" ? "workersAsyncContext" : "asyncContext"
  const entry = serverEntryOptions(hamur, components)
  const graphql = graphqlEntry(hamur)
  const logSink = logSinkEntry(hamur)
  const socket = socketEntry(hamur, entryOf(view))
  const seeds = ISR_SEED_PRESETS.has(runtimeName(options.preset)) && hasIsrRule(hamur.routeRules)
  return [
    ...(!edge && nodeReadsMaps(options, "server") ? [`import ${q(SOURCE_MAPS)};`] : []),
    ...(entryOf(view) === NODE_ENTRY ? [`import ${q(NODE_START)};`] : []),
    `import ${q(APP_SIDE)};`,
    ...mcpImport(hamur),
    ...(preset.runtimeEnv ? [`import ${q(preset.runtimeEnv)};`] : []),
    ...envEntryImports(hamur),
    ...(serveFiles ? [staticReader(hamur, preset.serverTarget)] : []),
    ...(guarded ? [guardedReader(hamur, serverTargetOf(view))] : []),
    ...storageEntry(hamur, { edge: onEdge }),
    ...passwordEntry(view),
    ...(preset.serveStatic || preset.prerender ? [`import "#hamur/asset-reader";`] : []),
    ...(pages
      ? [
          `import routes, { notFound, notFoundHydrate } from "#hamur/routes";`,
          `import layouts from "#hamur/layouts";`,
          `import documents from "#hamur/documents";`,
          ...appRootImport(hamur),
          `import middleware from "#hamur/middleware";`,
        ]
      : []),
    `import plugins from "#hamur/plugins";`,
    `import manifest, { buildId } from "#hamur/manifest";`,
    `import "#hamur/transport";`,
    `import "#hamur/search-codec";`,
    `import "#hamur/reroute";`,
    `import redirects from "#hamur/redirects";`,
    ...(pages ? [`import fixedParams from "#hamur/fixed-params";`] : []),
    ...(shells
      ? [`import shells from "#hamur/shells";`, `import { shellStep } from ${q(join(RUNTIME, "handler/shell.ts"))};`]
      : []),
    `import "#hamur/params";`,
    `import "#hamur/route-paths";`,
    ...(http ? [`import serverRoutes from "#hamur/server-routes";`] : []),
    ...(functions ? [`import serverFunctions from "#hamur/server-handlers";`] : []),
    ...(components ? [`import { componentHandlers } from ${q(join(RUNTIME, "handler/server-component.ts"))};`] : []),
    ...(endpoints.length
      ? [`import { ${endpoints.join(", ")} } from ${q(join(RUNTIME, "handler/server-function.ts"))};`]
      : []),
    `import serverMiddleware from "#hamur/server-middleware";`,
    `import serverRoot from "#hamur/server-root";`,
    `import tasks from "#hamur/tasks";`,
    ...authzEntry(hamur),
    `const loadErrorPage = () => import("#hamur/error-page");`,
    ...(redirectPageFile(hamur) ? [`import redirectPage from "#hamur/redirect-page";`] : []),
    `import { app, ssr, site } from "#hamur/config";`,
    ...runtimeConfigLines(),
    `import { createHandler } from ${q(join(RUNTIME, "handler/index.ts"))};`,
    ...(pages
      ? [
          `import * as adapter from ${adapterPath};`,
          ...(functions ? [`import { submitForm } from ${q(join(RUNTIME, "handler/form.ts"))};`] : []),
          `import { createPages } from ${q(join(RUNTIME, "handler/pages.ts"))};`,
        ]
      : [
          `async function loadErrorRenderer() {`,
          `  const [{ createRendering }, adapter] = await Promise.all([import(${q(join(RUNTIME, "handler/rendering.ts"))}), import(${adapterPath})]);`,
          `  return { createRendering, adapter };`,
          `}`,
        ]),
    ...(seeds ? [`import { isrSeedReader } from ${q(ISR_SEEDS)};`] : []),
    ...entry.imports,
    ...graphql.imports,
    ...logSink.imports,
    `import { ${[...(lineSink ? ["writeLine"] : []), contextFactory].join(", ")} } from ${q(TELEMETRY)};`,
    ...(installers?.imports ?? []),
    `const handler = createHandler(${objectLines([
      ...(pages
        ? [
            "routes",
            "layouts",
            "documents",
            ...appRootOption(hamur),
            "notFound",
            "notFoundHydrate",
            "notFoundMode: app.notFoundMode",
            "middleware",
          ]
        : ["routes: []"]),
      "plugins",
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
      ...(http ? ["serverRoutes"] : []),
      ...(functions ? ["serverFunctions"] : []),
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
      ...(pages ? ["...fixedParams"] : []),
      ...(shells ? ["shells"] : []),
      ...(preset.cdnCacheHeader ? [`cdnCacheHeader: ${q(preset.cdnCacheHeader)}`] : []),
      ...(preset.cdnTagHeader ? [`cdnTagHeader: ${q(preset.cdnTagHeader)}`] : []),
      ...(platformSteps
        ? [`platformSteps: __hamurPlatformSteps(${installers?.steps ?? `{ compress: ${q(options.server.compress)} }`})`]
        : []),
      ...(seeds ? [`isrSeeds: isrSeedReader(new URL("./", import.meta.url))`] : []),
      "dev: import.meta.dev",
      ...(serveFiles ? ["files"] : []),
      ...(guarded ? ["guardedFiles"] : []),
      ...(options.preset === "cloudflare-pages" || (options.preset === "cloudflare" && usesAssetsBinding(hamur))
        ? ["assetsBinding: true"]
        : []),
      ...(lineSink ? ["writeLine"] : []),
      `asyncContext: ${contextFactory}`,
      `adapterName: ${q(adapter.name)}`,
      ...(resumes(hamur) ? ["resumes: true"] : []),
      ...(startsOnEvent(hamur) ? [`startTrigger: ${q(startTriggerSource())}`] : []),
      ...(startsOnEvent(hamur) && hamur.entryImports?.length ? [`entryImports: ${q(hamur.entryImports)}`] : []),
      ...(startsOnEvent(hamur) && adapter.renderImports ? ["renderPreload: true"] : []),
      ...(resumes(hamur) ? [`earlyImport: ${q(earlyImportSource())}`] : []),
      ...earlyTapsOption(hamur),
      `resourceInfo: ${q(resourceInfo(options.rootDir))}`,
    ])}, { ${[...rendering, ...endpoints, ...readers, ...(components ? ["componentHandlers"] : [])].join(", ")} });`,
    ...(preset.startup === "request" ? [] : ["await handler.ready();"]),
    ...runOnStartLines(hamur),
    `import { prerenderEntry as __hamurPrerenderEntry } from ${q(PRERENDER)};`,
    `import serve${entryNames.length ? `, { ${entryNames.join(", ")} }` : ""} from ${q(entryOf(view))};`,
    ...(installers?.ready ?? []),
    installers
      ? `const __hamurServeOptions = ${objectLines([
          `maxBodySize: ${q(options.server.maxBodySize)}`,
          `maxRequestBodySize: ${q(options.server.maxRequestBodySize)}`,
          ...installers.options,
          ...[listenOption(hamur), cdnPurgeOption(hamur)].filter(Boolean).map((option) => option.slice(2)),
        ])};`
      : `const __hamurServeOptions = { maxBodySize: ${q(options.server.maxBodySize)}, maxRequestBodySize: ${q(options.server.maxRequestBodySize)}, compress: ${q(options.server.compress)}, node: ${q(options.node)}${scheduledOption(hamur)}${isrOption(hamur)}${cdnPurgeOption(hamur)}${listenOption(hamur)}${awsLambdaOption(hamur)}${azureOption(hamur)}${socket.option} };`,
    `${options.preset === "node-middleware" || HANDLER_EXPORT_PRESETS.has(options.preset) ? "const __hamurEntry =" : "export default"} __hamurPrerenderEntry(handler) ?? serve(handler, __hamurServeOptions);`,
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

export default {
  id: "#hamur/server-entry",
  source: (hamur) => () => serverEntrySource(hamur, false),
} satisfies VirtualModuleSpec
