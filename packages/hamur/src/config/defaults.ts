import type {
  BuildConfig,
  CompressCoding,
  CompressOptions,
  PubsubConfig,
  ClientReportsConfig,
  MetricsConfig,
  LogOtlpConfig,
  RequestLogConfig,
  ResolvedConfig,
  ResolvedCsp,
  HamurConfig,
  SriAlgorithm,
  TracingConfig,
} from "./types.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"

/** The security headers every answer of the handler gets unless it already has that header. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
}

/** `server.securityHeaders` as the resolved config holds it: the defaults, then the typed keys, then the header names, all in lower case. */
export function resolveSecurityHeaders(
  value: NonNullable<HamurConfig["server"]>["securityHeaders"],
  dev = false,
): Record<string, string> {
  if (value === false) return {}
  const headers: Record<string, string> = { ...SECURITY_HEADERS }
  if (value === true || value === undefined) return headers
  const { hsts, permissionsPolicy, crossOriginOpenerPolicy, crossOriginEmbedderPolicy, ...named } = value
  if (hsts && !dev) headers["strict-transport-security"] = hstsValue(hsts === true ? {} : hsts)
  if (permissionsPolicy && Object.keys(permissionsPolicy).length)
    headers["permissions-policy"] = permissionsPolicyValue(permissionsPolicy)
  if (crossOriginOpenerPolicy === false) delete headers["cross-origin-opener-policy"]
  else if (crossOriginOpenerPolicy) headers["cross-origin-opener-policy"] = crossOriginOpenerPolicy
  if (crossOriginEmbedderPolicy === false) delete headers["cross-origin-embedder-policy"]
  else if (crossOriginEmbedderPolicy) headers["cross-origin-embedder-policy"] = crossOriginEmbedderPolicy
  for (const [name, entry] of Object.entries(named)) {
    if (entry === false) delete headers[name.toLowerCase()]
    else if (typeof entry === "string") headers[name.toLowerCase()] = entry
  }
  return headers
}

function hstsValue({
  maxAge = 63072000,
  includeSubDomains = false,
  preload = false,
}: {
  maxAge?: number
  includeSubDomains?: boolean
  preload?: boolean
}): string {
  return `max-age=${maxAge}${includeSubDomains ? "; includeSubDomains" : ""}${preload ? "; preload" : ""}`
}

function permissionsPolicyValue(policy: Record<string, string[]>): string {
  const item = (entry: string) => (entry === "self" || entry === "*" ? entry : JSON.stringify(entry))
  return Object.entries(policy)
    .map(([feature, allow]) => `${feature}=(${allow.map(item).join(" ")})`)
    .join(", ")
}

/** The policy `server.csp` starts from; the nonce or hashes join `script-src` per document. */
export const CSP_BASE_POLICY: Readonly<Record<string, readonly string[]>> = {
  "default-src": ["'self'"],
  "script-src": ["'self'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "frame-ancestors": ["'self'"],
}

/** The `report-to` group name, the key of `Reporting-Endpoints`. */
export const CSP_REPORT_GROUP = "hamur"

/** `server.csp` as the resolved config holds it: `false`, or the base policy with `directives` merged over it. */
export function resolveCsp(
  value: NonNullable<HamurConfig["server"]>["csp"],
  reportURL = "/_hamur/reports",
): false | ResolvedCsp {
  if (!value) return false
  const directives: Record<string, string[]> = {}
  for (const [name, list] of Object.entries(CSP_BASE_POLICY)) directives[name] = [...list]
  for (const [name, list] of Object.entries(value.directives ?? {})) {
    if (list === false) delete directives[name]
    else directives[name] = [...list]
  }
  if (value.report) {
    directives["report-uri"] = [reportURL]
    directives["report-to"] = [CSP_REPORT_GROUP]
  }
  return {
    mode: value.mode ?? "auto",
    directives,
    strictDynamic: value.strictDynamic ?? true,
    reportOnly: value.reportOnly ?? false,
    report: value.report ? reportURL : false,
    trustedTypes: value.trustedTypes ? (value.trustedTypes === true ? [] : [...value.trustedTypes.policies]) : false,
  }
}

export const INLINE_STYLES_CSP_ERROR =
  "build.inlineStyles needs 'unsafe-inline' in style-src or server.csp.mode \"nonce\": the hash of an inline style is not written"

/** Whether `csp` lets an inline `<style>` through: its `style-src` (else `default-src`) holds `'unsafe-inline'`, or every document carries a nonce. */
export function allowsInlineStyles(csp: false | ResolvedCsp): boolean {
  if (csp === false || csp.mode === "nonce") return true
  const sources = csp.directives["style-src"] ?? csp.directives["default-src"]
  return sources === undefined || sources.includes("'unsafe-inline'")
}

/** Hash pages get `'strict-dynamic'`, which needs the `integrity` of the entry and every `modulepreload`. */
export const hashPagesNeedSri = (csp: false | ResolvedCsp): boolean =>
  csp !== false && csp.mode !== "nonce" && csp.strictDynamic

export const SRI_REQUIRED_ERROR =
  "server.csp.strictDynamic on hash pages needs build.sri; set build.sri or server.csp.strictDynamic: false"

/** `build.sri` and `app.crossOrigin` as the resolved config holds them; `build.sri: false` where hash pages need it is `SRI_REQUIRED_ERROR` at load. */
export function resolveSri(
  sri: BuildConfig["sri"],
  crossOrigin: NonNullable<HamurConfig["app"]>["crossOrigin"],
  csp: false | ResolvedCsp,
): { sri: SriAlgorithm | false; crossOrigin: "anonymous" | "use-credentials" | false } {
  const resolved = sri ?? (hashPagesNeedSri(csp) ? "sha384" : false)
  return { sri: resolved, crossOrigin: crossOrigin ?? (resolved ? "anonymous" : false) }
}

/** `server.originCheck` as the resolved config holds it; `true` is `{ allow: [] }`. */
export function resolveOriginCheck(value: boolean | { allow?: string[] } | undefined): false | { allow: string[] } {
  if (value === false) return false
  return { allow: value === true || value === undefined ? [] : [...(value.allow ?? [])] }
}

/** `server.etag` as the resolved config holds it; `true` is `"weak"`. */
export function resolveETag(value: boolean | "weak" | "strong" | undefined): false | "weak" | "strong" {
  return value === true ? "weak" : value || false
}

/** `server.pubsub` as the resolved config holds it: `channelPrefix` defaults to `"hamur:"`. */
export function resolvePubsub(
  value: false | { driver: "redis"; url?: string; channelPrefix?: string } | undefined,
): false | PubsubConfig {
  if (!value) return false
  return {
    driver: value.driver,
    ...(value.url !== undefined ? { url: value.url } : {}),
    channelPrefix: value.channelPrefix ?? "hamur:",
  }
}

/** `server.syncedState` as the resolved config holds it: `true` is `{}`. */
export function resolveSyncedState(
  value: boolean | { path?: string; maxKeys?: number; maxSubscriptions?: number } | undefined,
): false | { path?: string; maxKeys?: number; maxSubscriptions?: number } {
  if (!value) return false
  return value === true ? {} : { ...value }
}

/** `server.compress` as the resolved config holds it; `true` is `{ threshold: 1024, encodings: ["zstd", "br", "gzip"] }`. */
export function resolveCompress(
  value: boolean | { threshold?: number; encodings?: CompressCoding[] } | undefined,
): false | CompressOptions {
  if (value === false) return false
  const set = value === true || value === undefined ? {} : value
  return { threshold: set.threshold ?? 1024, encodings: [...(set.encodings ?? ["zstd", "br", "gzip"])] }
}

type Server = ResolvedConfig["server"]

/** `server.requestLog` as the resolved config holds it; `true` is every option at its default. */
export function resolveRequestLog(value: boolean | RequestLogConfig | undefined): Server["requestLog"] {
  if (!value) return false
  const config = value === true ? {} : value
  return { query: config.query ?? false, assets: config.assets ?? false, skip: [...(config.skip ?? [])] }
}

/** `server.tracing` as the resolved config holds it; `otlp` stays as given, the endpoint may come from the env at run time. */
export function resolveTracing(value: boolean | TracingConfig | undefined): Server["tracing"] {
  if (!value) return false
  const config = value === true ? {} : value
  const propagate = config.propagate ?? true
  return {
    sample: config.sample ?? 1,
    trustIncoming: config.trustIncoming ?? true,
    propagate: Array.isArray(propagate) ? [...propagate] : propagate,
    ...(config.serviceName === undefined ? {} : { serviceName: config.serviceName }),
    otlp: config.otlp === false ? false : { ...config.otlp },
    bodyTiming: config.bodyTiming ?? false,
  }
}

/** `server.logOtlp` as the resolved config holds it; `true` is `{}`. */
export function resolveLogOtlp(value: boolean | LogOtlpConfig | undefined): Server["logOtlp"] {
  if (!value) return false
  return value === true ? {} : { ...value }
}

/** `server.metrics` as the resolved config holds it. */
export function resolveMetrics(value: boolean | MetricsConfig | undefined): Server["metrics"] {
  if (!value) return false
  const config = value === true ? {} : value
  const prometheus = config.prometheus
  return {
    interval: config.interval ?? 60000,
    prometheus: prometheus ? { path: "/_hamur/metrics", ...(prometheus === true ? {} : prometheus) } : false,
    ...(config.otlp === undefined ? {} : { otlp: config.otlp === false ? false : { ...config.otlp } }),
  }
}

/** `server.clientReports` as the resolved config holds it; `true` is `{ errors: true, vitals: true }`. */
export function resolveClientReports(value: boolean | ClientReportsConfig | undefined): Server["clientReports"] {
  if (!value) return false
  const config = value === true ? {} : value
  return {
    path: config.path ?? "/_hamur/reports",
    errors: config.errors ?? true,
    vitals: config.vitals ?? true,
    maxPerPage: config.maxPerPage ?? 10,
    navigations: config.navigations ?? true,
    chunks: config.chunks ?? false,
    traces: config.traces ?? false,
  }
}

/** `server.health` as the resolved config holds it; `true` is `{ path: "/_hamur/health" }`. */
export function resolveHealth(value: boolean | { path?: string } | undefined): false | { path: string } {
  if (!value) return false
  return { path: (value === true ? undefined : value.path) ?? "/_hamur/health" }
}

/** `server.maintenance` as the resolved config holds it; `true` is `{ storage: "data" }`. */
export function resolveMaintenance(value: boolean | { storage?: string } | undefined): false | { storage: string } {
  if (!value) return false
  return { storage: (value === true ? undefined : value.storage) ?? "data" }
}

export function createDefaults(dev: boolean): HamurConfig {
  return {
    ssr: true,
    dev,
    ignore: [],
    ignorePrefix: "_",
    agentRules: true,
    dir: { pages: "pages", layouts: "layouts", middleware: "middleware" },
    app: {
      baseURL: "/",
      buildAssetsDir: "/_hamur/",
      cdnURL: "",
      head: {
        meta: [{ charset: "utf-8" }, { name: "viewport", content: "width=device-width, initial-scale=1" }],
      },
      rootId: "__hamur",
      rootTag: "div",
      rootAttrs: {},
      spaLoader: { tag: "div", attrs: {}, location: "body" },
      importMap: {},
      trailingSlash: "ignore",
      caseSensitive: true,
      history: "browser",
      routeDiscovery: "initial",
      notFoundMode: "root",
      linkProtocols: ["http", "https", "mailto", "tel", "sms"],
      teleportId: "teleports",
      teleportTag: "div",
      teleportAttrs: {},
      scripts: true,
      cookieStore: true,
      prefetchPreloadTags: false,
      data: { staleTime: 0, gcTime: 300000, staleReload: "blocking", refreshOnFocus: false, refreshOnReconnect: false },
      asyncData: { pendingWhenIdle: false },
      pageTransition: false,
      layoutTransition: false,
      viewTransition: false,
      keepalive: false,
      navigation: { pendingMs: 1000, pendingMinMs: 500, focus: "heading", scrollKey: "entry", repaint: true },
      update: { pollInterval: 3600000, reloadOnNavigate: true },
      restoreState: false,
      chunkErrors: "reload",
      routeAnnouncer: { politeness: "polite" },
      link: {
        activeClass: "router-link-active",
        exactActiveClass: "router-link-exact-active",
        pendingClass: "router-link-pending",
        externalRelAttribute: "noopener noreferrer",
        prefetch: true,
        prefetchOn: "interaction",
        prefetchDelay: 0,
      },
      speculationRules: false,
      htmlLimitedBots: HTML_LIMITED_BOTS,
      streamTimeout: 10000,
    },
    runtimeConfig: { public: {} },
    routeRules: {},
    publicAssets: [],
    modules: [],
    storage: {},
    devStorage: {},
    server: {
      trustProxy: false,
      allowedHosts: true,
      maxBodySize: 1048576,
      maxRequestBodySize: 134217728,
      staticRoutesMax: 52428800,
      openapi: false,
      graphql: false,
      securityHeaders: true,
      originCheck: true,
      etag: false,
      earlyHints: false,
      compress: true,
      csp: false,
      asyncContext: true,
      logLevel: "info",
      logFormat: dev ? "pretty" : "json",
      logRedact: [],
      logOtlp: false,
      requestLog: dev,
      requestIdHeader: "x-request-id",
      tracing: false,
      metrics: false,
      serverTiming: dev,
      clientReports: false,
      health: false,
      maintenance: false,
      passwordHash: { algorithm: "pbkdf2-sha256" },
      cache: { profiles: {}, defaults: {}, statusHeader: dev },
      revalidate: false,
      cdnPurge: {},
      pubsub: false,
      syncedState: false,
    },
    prerender: {
      crawl: false,
      ignore: [],
      failOnError: true,
      concurrency: 8,
      workers: 1,
      conflict: "warn",
      format: "directory",
      staticPages: false,
      onMissingId: "warn",
      onUnseenRoutes: "warn",
      sharedData: true,
      errorPages: [404],
      cache: false,
    },
    build: {
      compressPublic: false,
      bytecode: false,
      traceInclude: [],
      assetsInlineLimit: 4096,
      inlineStyles: 0,
      cssModules: { localsConvention: "asIs", generateScopedName: "[name]_[local]_[hash]" },
      hashSalt: "",
      chunkSizeWarningLimit: 500,
      minChunkSize: 16384,
      clientBundle: "split",
      license: false,
      assetsInclude: [],
      conditions: {},
      dedupe: [],
      features: [],
      drop: {},
      optimizeImports: [],
      minify: !dev,
      sourcemap: dev ? "linked" : "none",
      sourcemapIgnoreList: true,
      compileHints: false,
      minifyHtml: false,
      cache: false,
      extractAsyncDataHandlers: false,
      define: {},
      plugins: [],
      external: [],
      importProtection: {},
      worker: { plugins: [] },
      typecheck: false,
      serverBundles: {},
    },
    extends: [],
    node: {},
    vercel: { functions: {}, config: {}, runtime: "node" },
    netlify: { functions: {}, config: {} },
    cloudflare: { websocket: "durable", devBindings: true, observability: false },
    cloudflarePages: {},
    bunCompile: { name: "app" },
    awsLambda: { streaming: false },
    firebase: {},
    gitlabPages: { publicDir: false },
    scheduledTasks: {},
    tasks: { runOnStart: [] },
    devServer: {
      port: 3000,
      host: "localhost",
      open: false,
      allowedHosts: [],
      prefetch: false,
      tasks: false,
      hmr: true,
      timing: true,
      console: true,
      ssrLogs: true,
      logFetches: true,
      indicator: { position: "bottom-left" },
      hydrationMismatch: "overlay",
      chromeWorkspace: true,
      updateCheck: false,
      slowWarning: 4000,
      inspect: false,
      mcp: true,
      handlers: [],
      warmup: [],
      watch: { poll: false },
    },
    hooks: {},
    experimental: {
      webmcp: false,
      offlineRetry: false,
      svelteAsync: false,
      reactCompiler: false,
      islands: false,
      runtimeBaseURL: false,
      mcp: false,
    },
    future: {},
    appId: "hamur",
    react: { strictMode: true },
    markdown: {},
    serviceWorker: { register: true, dev: false, generate: false },
    skewProtection: { keep: 0 },
    typescript: { strict: true, typedPaths: true, openapi: {} },
    logLevel: "info",
    debug: false,
  }
}
