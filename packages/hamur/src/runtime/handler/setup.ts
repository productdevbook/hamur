import type { AppHandlerOptions, GraphQLEndpoint } from "./options.ts"
import type { AppConfigs } from "../../app/app.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { LazyRoute } from "../../app/routes.ts"
import type { Hooks } from "../../hooks/index.ts"
import type { HamurServer, ServerHooks } from "../../server/plugin.ts"
import type { LazyServerMiddleware, LazyServerRoute } from "../../server/routes.ts"
import type { RuntimeInfo } from "../../server/event.ts"
import type { ClientReports } from "../../server/telemetry/client-reports.ts"
import type { MetricExporter, ServerMetrics } from "../../server/telemetry/metrics.ts"
import type { createCronEndpoint } from "../../server/cron-endpoint.ts"
import type { RouteRuleTable } from "../../shared/route-rules.ts"
import type { WebAppManifest } from "../../shared/manifest.ts"
import type { StageName } from "../../pipeline/stages.ts"
import type { ServerFunctionEntry } from "../function.ts"
import type { RequestStep, ServerRootEntry } from "../server-root.ts"
import { islandScope, setIslandScope } from "../../app/island-link.ts"
import { noteNoContext, sharedRequestContext, type NoContextReason, type RequestStore } from "../../server/context.ts"
import { freezeRuntimeConfig, setServerRuntimeConfig, type ServerRuntimeConfig } from "../../server/config.ts"
import { configureAppKey, DEV_KEY_ENV } from "../../server/crypto/app-key.ts"
import { revalidateToken } from "../../server/revalidate-endpoint.ts"
import { resolveRuntimeConfig, stringEnv } from "../config.ts"
import { rereadEnv } from "../env.ts"
import { bindSite, payloadSite, resolveSite, tenantSites, type SiteBase, type SiteConfig } from "../../shared/site.ts"
import {
  createTenantResolver,
  setTenantResolver,
  type TenantResolver,
  type TenantSource,
} from "../../server/tenant-source.ts"
import { createSinkSwitch } from "../../log/sink.ts"
import {
  createConsoleSink,
  createLogger,
  createRedactor,
  formatRecord,
  readLogEnv,
  useColor,
  type LogFormat,
  type LogLevel,
  type LogSink,
  type LogSinkFactory,
} from "../../log/index.ts"
import { createRequestLog, resolveRequestLog, type RequestLog } from "../../server/telemetry/request-log.ts"
import { createOtlpExporter, OTLP_ENV } from "../../server/telemetry/otlp.ts"
import { createBatchProcessor, FLUSH_INTERVAL } from "../../server/telemetry/processor.ts"
import {
  createResource,
  enableTracing,
  tracingOptions,
  type AsyncContext,
  type ResourceInfo,
  type SpanExporter,
  type Tracer,
} from "../../server/telemetry/trace.ts"
import { resolveServerTiming } from "../../server/telemetry/server-timing.ts"
import { startOrigin } from "../public-path.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E1297 } from "../../shared/diagnostics/build/HAMUR_E1297.ts"
import { HAMUR_W2023 } from "../../shared/diagnostics/server/HAMUR_W2023.ts"
import { closeTasks } from "../../server/task.ts"
import { closeAfterTasks } from "../../server/after.ts"
import { disposeStorage } from "../../server/storage/index.ts"

export type WriteLine = (level: LogLevel, line: string) => void

type Env = Record<string, string | undefined>

const LOG_ENV = [
  "HAMUR_LOG_LEVEL",
  "HAMUR_LOG_FORMAT",
  "HAMUR_REQUEST_LOG",
  "HAMUR_TRACING",
  "HAMUR_SERVER_TIMING",
  "HAMUR_METRICS_TOKEN",
  ...OTLP_ENV,
]

function logEnvOf(source: unknown): Env {
  const env: Env = {}
  if (typeof source !== "object" || source === null) return env
  for (const name of LOG_ENV) {
    const value = (source as Record<string, unknown>)[name]
    if (typeof value === "string") env[name] = value
  }
  return env
}

type RuntimeProcess = { env?: Env; stdout?: { isTTY?: boolean }; stderr?: { isTTY?: boolean } }

/** The server logger and its default sink, configured from the env once (at start, or at the first request on cloudflare). */
export function createServerLog(
  server: NonNullable<AppHandlerOptions["server"]>,
  options: {
    dev: boolean
    runtime: string
    lifetime: "process" | "request"
    baseURL: string
    caseSensitive: boolean
    writeLine?: WriteLine
    logSink?: { factory: LogSinkFactory; src: string }
  },
) {
  const proc = (globalThis as unknown as { process?: RuntimeProcess }).process
  let format: LogFormat | false = false
  let color = { out: false, err: false }
  const consoleSinks: Partial<Record<LogFormat, LogSink>> = {}
  const toStderr = (level: LogLevel) => level === "warn" || level === "error" || level === "fatal"
  const sink: LogSink = {
    write(record) {
      if (format === false) return
      if (options.writeLine)
        return options.writeLine(
          record.level,
          formatRecord(record, format, toStderr(record.level) ? color.err : color.out),
        )
      ;(consoleSinks[format] ??= createConsoleSink(format, color, options.runtime === "cloudflare")).write(record)
    },
  }
  const route = createSinkSwitch(() => sink)
  let customMade = false
  const logger = createLogger({ level: server.logLevel ?? "info", sink: route.sink, redact: server.logRedact })
  const own = createLogger({ level: server.logLevel ?? "info", sink: route.sink, bindings: { name: "hamur" } })
  const redactor = createRedactor(server.logRedact)
  const log = {
    logger,
    hamur: logger.child({ name: "hamur" }),
    /** Writes to the default sink only, for the failures of a log sink that must not be queued again. */
    own,
    requestLog: undefined as RequestLog | undefined,
    /** The names of `LOG_ENV` as `configure` read them. */
    env: {} as Env,
    /** Set by a record on a preset that flushes after each request. */
    dirty: false,
    /** Cloudflare's vars arrive with the first request's `env`. */
    pending: options.runtime === "cloudflare",
    configure(source: unknown) {
      log.pending = false
      const env = logEnvOf(source)
      log.env = env
      const read = readLogEnv(env)
      logger.setLevel(read.level ?? server.logLevel ?? "info")
      own.setLevel(logger.level)
      format = read.format !== undefined ? read.format : (server.logFormat ?? (options.dev ? "pretty" : "json"))
      const processEnv = proc?.env ?? {}
      color = { out: useColor(proc?.stdout?.isTTY, processEnv), err: useColor(proc?.stderr?.isTTY, processEnv) }
      if (options.logSink && !customMade) {
        customMade = true
        const { factory, src } = options.logSink
        if (typeof factory !== "function")
          throw new DiagnosticError(HAMUR_E1297, {
            file: src,
            reason: "it must default-export defineLogSink(…)",
          })
        route.set(factory({ level: logger.level, format, defaultSink: format === false ? undefined : sink }))
      }
      const requestLog = resolveRequestLog(server.requestLog ?? options.dev, env.HAMUR_REQUEST_LOG)
      log.requestLog = requestLog
        ? createRequestLog(requestLog, redactor, options.baseURL, options.caseSensitive)
        : undefined
      for (const warning of read.warnings) log.hamur.warn(warning)
    },
  }
  if (options.lifetime === "request") logger.addSink({ write: () => void (log.dirty = true) })
  if (!log.pending) log.configure(proc?.env)
  return log
}

export type ServerLog = ReturnType<typeof createServerLog>

/**
 * What the server start reads, and what it sets once: the run-time config and site, the app key, the public origin,
 * the request context, the tracer, Server-Timing, the metrics, the log export and the plugins' run, read by the
 * request steps after `setup` and `ready`.
 */
export interface SetupContext {
  dev: boolean
  baseURL: string
  runtime: RuntimeInfo
  lifetime: "process" | "request"
  server: NonNullable<AppHandlerOptions["server"]>
  hooks: Hooks<ServerHooks & AppHooks>
  config: AppConfigs
  siteDefaults: SiteBase
  siteEnv: Record<string, string | undefined> | undefined
  tenantSource: TenantSource | undefined
  configOrigin: string | undefined
  runtimeDefaults: Record<string, unknown> | undefined
  asyncContext: AppHandlerOptions["asyncContext"]
  resourceInfo: ResourceInfo
  spanExporters: SpanExporter[]
  createMetrics: AppHandlerOptions["createMetrics"]
  createLogOtlp: AppHandlerOptions["createLogOtlp"]
  serverRoot: ServerRootEntry[]
  routes: LazyRoute[]
  files: AppHandlerOptions["files"]
  guardedFiles: AppHandlerOptions["guardedFiles"]
  assetsBinding: boolean
  routeRules: RouteRuleTable
  redirects: AppHandlerOptions["redirects"]
  serverMiddleware: LazyServerMiddleware[]
  serverFunctions: Map<string, ServerFunctionEntry>
  openapi: AppHandlerOptions["openapi"]
  webManifest: WebAppManifest | undefined
  graphql: GraphQLEndpoint | undefined
  cronEndpoint: ReturnType<typeof createCronEndpoint> | undefined
  synced: { path: string } | undefined
  log: ServerLog
  prerenderServer: boolean
  contextOn: boolean
  noContext: NoContextReason
  readonly appConfigs: AppConfigs
  readonly steps: RequestStep[]
  readonly appStages: ReadonlySet<StageName> | undefined
  readonly serverRoutes: LazyServerRoute[]
  readonly reports: ClientReports | undefined
  startPlugins: () => Promise<void>
  runtimeConfig: Record<string, unknown>
  resolvedConfig: ServerRuntimeConfig | undefined
  resolvedSite: SiteConfig | undefined
  /** Resolves a request's tenant; made with the site. */
  tenants: TenantResolver | undefined
  appKeyRead: boolean
  publicOrigin: string | undefined
  originRead: boolean
  requestContext: AsyncContext<RequestStore> | undefined
  tracer: Tracer | undefined
  serverTiming: boolean
  metrics: ServerMetrics | undefined
  logOtlp: boolean
  revalidateEnv: unknown
  revalidateSecret: string | undefined
  /** A failed start stays failed, so every later request gets its error. */
  startFailure: { error: unknown } | undefined
  pluginsRunning: boolean
  pluginsDone: boolean
}

/** What the server does with the env at start; on cloudflare the env arrives with the first request, in `setup`. */
export function startSetup(context: SetupContext): void {
  const { runtime, siteEnv, contextOn, noContext, log } = context
  setServerRuntimeConfig(context.resolvedConfig, runtime.name)
  if (context.resolvedConfig) resolveSiteFrom(context, stringEnv(siteEnv ?? globalThis.process?.env))
  if (runtime.name !== "cloudflare") readAppKey(context)
  if (runtime.name !== "cloudflare") readOrigin(context)
  if (contextOn) setupRequestContext(context)
  else noteNoContext(noContext)
  if (contextOn && context.asyncContext && !islandScope())
    setIslandScope(context.asyncContext() as unknown as AsyncContext<{ linked?: boolean }> | undefined)
  if (!log.pending) {
    setupTracing(context)
    setupServerTiming(context)
    setupMetrics(context)
    setupLogOtlp(context)
  }
}

/** The site resolved with the run-time env, tied to `resolvedConfig` so `useSiteConfig(event)` finds it, and the tenants `siteOfTenant` reads. */
function resolveSiteFrom(context: SetupContext, source: Record<string, string | undefined>): void {
  const { siteDefaults, runtime, tenantSource, log } = context
  const site = (context.resolvedSite = resolveSite(siteDefaults, source, runtime.name))
  const tenants = tenantSites(site, siteDefaults.tenants)
  bindSite(context.resolvedConfig!, site, tenants)
  context.tenants = createTenantResolver({
    site,
    tenants,
    ...(tenantSource ? { source: tenantSource } : {}),
    baseHosts: () => baseHosts(site.url, context.publicOrigin),
    warn: (message) => log.hamur.warn(message),
    error: (message) => log.hamur.error(message),
  })
  setTenantResolver(context.tenants)
}

/** The host names of `site.url` and the public origin, which belong to the base site whatever a tenant source answers. */
const baseHosts = (...origins: Array<string | undefined>): string[] =>
  origins.flatMap((origin) => (origin ? [new URL(origin).hostname.replace(/\.$/, "")] : []))

/** `HAMUR_KEY` is read at start; on cloudflare from the first request's env, as the runtime config is. */
function readAppKey(context: SetupContext, env?: unknown): void {
  const { runtime, dev, log } = context
  const source =
    runtime.name === "cloudflare" && typeof env === "object" && env !== null ? env : globalThis.process?.env
  const { HAMUR_KEY: value, [DEV_KEY_ENV]: devKey } = (source ?? {}) as Record<string, unknown>
  configureAppKey(typeof value === "string" ? value : undefined, {
    dev,
    devKey: typeof devKey === "string" ? devKey : undefined,
    warn: (message) => log.hamur.warn(message),
  })
  context.appKeyRead = true
}

/** The public origin, read once at start; on cloudflare from the first request's env. */
function readOrigin(context: SetupContext, env?: unknown): void {
  const { runtime, configOrigin, siteEnv } = context
  const platform = runtime.name === "cloudflare" && typeof env === "object" && env !== null
  context.publicOrigin = startOrigin(configOrigin, stringEnv(platform ? env : (siteEnv ?? globalThis.process?.env)))
  context.originRead = runtime.name !== "cloudflare" || platform
}

/** Resolved once; on cloudflare from the first request's env, on vercel and netlify from the process env. */
export function resolveConfig(context: SetupContext, env?: unknown): ServerRuntimeConfig {
  if (context.resolvedConfig) return context.resolvedConfig
  const { runtime, runtimeDefaults, config, appConfigs } = context
  const platform = runtime.name === "cloudflare" && typeof env === "object" && env !== null
  const source = stringEnv(platform ? env : globalThis.process?.env)
  if (platform && runtimeDefaults) {
    rereadEnv({ ...stringEnv(globalThis.process?.env), ...source })
    context.runtimeConfig = resolveRuntimeConfig(runtimeDefaults)
  }
  context.resolvedConfig = freezeRuntimeConfig({ public: {}, ...context.runtimeConfig }) as ServerRuntimeConfig
  config.public = appConfigs.public = context.resolvedConfig.public as Record<string, unknown>
  resolveSiteFrom(context, source)
  setPayloadSite(context, context.resolvedSite!)
  setServerRuntimeConfig(context.resolvedConfig, runtime.name)
  return context.resolvedConfig
}

export function setPayloadSite(context: SetupContext, site: SiteConfig): void {
  const { config, appConfigs } = context
  const compact = payloadSite(site)
  if (compact) config.site = appConfigs.site = compact
}

/** The module's request context, shared by every handler, made when it is first needed. */
function setupRequestContext(context: SetupContext): void {
  const { asyncContext, noContext } = context
  context.requestContext ??= asyncContext && sharedRequestContext(asyncContext)
  if (!context.requestContext) noteNoContext(noContext)
}

/** Runs `fn` outside any request, so what it starts never sees one request's event or trace. */
const detach =
  (context: SetupContext) =>
  <R>(fn: () => R): R =>
    context.requestContext ? context.requestContext.run(undefined as never, fn) : fn()

/** Set up once with the env; off, nothing of it exists, and the build-time server never traces. */
function setupTracing(context: SetupContext): void {
  const { server, log, prerenderServer, resourceInfo, lifetime, spanExporters } = context
  const options = prerenderServer ? undefined : tracingOptions(server.tracing, log.env.HAMUR_TRACING)
  if (!options) return
  const resource = createResource(options.serviceName, resourceInfo, log.env)
  const processor = createBatchProcessor({
    resource,
    log: log.hamur,
    interval: lifetime === "request" ? false : FLUSH_INTERVAL,
    detach: detach(context),
  })
  const otlp = createOtlpExporter(
    typeof server.tracing === "object" ? server.tracing.otlp : undefined,
    log.env,
    log.hamur,
  )
  if (otlp) processor.addExporter(otlp)
  for (const exporter of spanExporters) processor.addExporter(exporter)
  context.tracer = { options, processor }
  setupRequestContext(context)
  enableTracing()
}

/** Off, no `performance.now()` call is added anywhere. */
function setupServerTiming(context: SetupContext): void {
  const { server, dev, log, prerenderServer } = context
  context.serverTiming =
    !prerenderServer && resolveServerTiming(server.serverTiming ?? dev, log.env.HAMUR_SERVER_TIMING)
}

/** The registry, the request instruments and the Prometheus endpoint; set up once, never on the build-time server. */
function setupMetrics(context: SetupContext): void {
  const { createMetrics, server, prerenderServer, baseURL, log, resourceInfo, lifetime } = context
  if (context.metrics || !createMetrics || !server.metrics || prerenderServer) return
  const serviceName = typeof server.tracing === "object" ? server.tracing.serviceName : undefined
  context.metrics = createMetrics(server.metrics, {
    baseURL,
    env: log.env,
    log: log.hamur,
    detach: detach(context),
    resource: createResource(serviceName, resourceInfo, log.env),
    delta: lifetime === "request",
  })
}

/** The sink is added once with the env; records written before it are not sent. */
function setupLogOtlp(context: SetupContext): void {
  const { createLogOtlp, server, prerenderServer, log, resourceInfo, lifetime } = context
  if (context.logOtlp || !createLogOtlp || !server.logOtlp || prerenderServer) return
  context.logOtlp = true
  const serviceName = typeof server.tracing === "object" ? server.tracing.serviceName : undefined
  const sink = createLogOtlp(server.logOtlp, log.env, log.own, {
    resource: createResource(serviceName, resourceInfo, log.env),
    detach: detach(context),
    timer: lifetime !== "request",
  })
  if (sink) log.logger.addSink(sink)
}

/** Reads the env a request brings: on cloudflare the first one configures what the start could not. */
export function setup(context: SetupContext, env: unknown): void {
  const { log } = context
  if (!context.appKeyRead) readAppKey(context, env)
  if (!context.originRead) readOrigin(context, env)
  context.revalidateEnv ??= env
  resolveConfig(context, env)
  if (log.pending) {
    log.configure(env)
    setupTracing(context)
    setupServerTiming(context)
    setupMetrics(context)
    setupLogOtlp(context)
  }
}

/** Runs the `plugins` of `defineServer` once, in order; `fetch` waits for it. */
export async function startPlugins(context: SetupContext): Promise<void> {
  const { hooks, log, server, runtime, prerenderServer, serverRoot } = context
  const plugins: HamurServer = {
    hooks,
    get runtimeConfig() {
      return resolveConfig(context)
    },
    log: log.logger,
    addLogSink: (sink) => log.logger.addSink(sink),
    addSpanExporter: (exporter: SpanExporter) =>
      context.tracer ? context.tracer.processor.addExporter(exporter) : () => {},
    addMetricExporter: (exporter: MetricExporter) =>
      context.metrics ? context.metrics.addExporter(exporter) : () => {},
  }
  const run = async () => {
    resolveConfig(context)
    if (server.revalidate && !prerenderServer) {
      const source =
        runtime.name === "cloudflare" && typeof context.revalidateEnv === "object" && context.revalidateEnv !== null
          ? context.revalidateEnv
          : globalThis.process?.env
      context.revalidateSecret = revalidateToken(server.revalidate, source as Record<string, unknown> | undefined)
    }
    context.pluginsRunning = true
    try {
      for (const { server: root } of serverRoot) for (const plugin of root.plugins ?? []) await plugin(plugins)
    } finally {
      context.pluginsRunning = false
    }
    context.pluginsDone = true
    for (const [stage, ignored] of unusedStages(context)) log.hamur.warn(diagnostic(HAMUR_W2023, { stage, ignored }))
  }
  try {
    await (context.requestContext ? context.requestContext.run({ plugins: true } as RequestStore, run) : run())
  } catch (error) {
    context.startFailure = { error }
  }
}

export function ready(context: SetupContext): Promise<void> {
  return context.startPlugins().then(() => {
    if (context.startFailure) throw context.startFailure.error
  })
}

/** What a pipeline without `routeRules()` skips; cache, `swr`, `isr`, `ssr` and the other rules are still read by the stages that use them. */
const ROUTE_RULES_IGNORED =
  "redirects, rewrites, proxies, CORS, rate limits, body limits, timeouts and headers from route rules are ignored"

/** The stage and what is ignored for each configured feature whose stage the composed `fetch` lacks; a `fetch` written by hand is not read. */
function unusedStages(context: SetupContext): Array<[stage: StageName, ignored: string]> {
  const {
    appStages,
    files,
    guardedFiles,
    assetsBinding,
    routeRules,
    redirects,
    steps,
    serverMiddleware,
    serverRoutes,
    serverFunctions,
    openapi,
    graphql,
    cronEndpoint,
    reports,
    synced,
    webManifest,
    routes,
  } = context
  const held = appStages
  if (!held) return []
  const features: Array<[StageName, boolean, string]> = [
    ["staticFiles", files !== undefined || guardedFiles !== undefined || assetsBinding, "public files are ignored"],
    ["routeRules", Object.keys(routeRules).length > 0 || (redirects?.size ?? 0) > 0, ROUTE_RULES_IGNORED],
    ["middleware", steps.length > 0 || serverMiddleware.length > 0, "defineServer middleware is ignored"],
    [
      "serverRoutes",
      serverRoutes.length > 0 ||
        serverFunctions.size > 0 ||
        openapi !== undefined ||
        graphql !== undefined ||
        cronEndpoint !== undefined ||
        reports !== undefined ||
        synced !== undefined ||
        webManifest !== undefined,
      "handlers, the /_hamur/ endpoints and the web manifest are ignored",
    ],
    ["pages", routes.length > 0, "pages are ignored"],
  ]
  return features
    .filter(([name, configured]) => configured && !held.has(name))
    .map(([name, , ignored]): [StageName, string] => [name, ignored])
}

/** A plugin that awaits a task would wait for itself; a timer a plugin set inherits the mark, so the flag bounds it. */
export const inPlugin = (context: SetupContext) =>
  context.pluginsRunning && (context.requestContext ? context.requestContext.getStore()?.plugins === true : true)

/** The drain runs the `close` hook, then flushes every log sink. */
export async function closeHandler(context: SetupContext): Promise<void> {
  const { hooks, log } = context
  try {
    try {
      await closeAfterTasks()
      await closeTasks()
      await hooks.callHook("close")
    } finally {
      await disposeStorage()
    }
  } finally {
    await Promise.all([
      context.tracer?.processor.close().then(() => log.logger.flush()),
      context.metrics?.close().then(() => log.logger.flush()),
      log.logger.flush(),
    ])
  }
}
