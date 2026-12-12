import type { BunPlugin } from "bun"
import type { HeadInput } from "../app/head.ts"
import type { IslandLibraryName } from "../app/island.ts"
import type { LinkDefaults } from "../app/link.ts"
import type { GraphQLConfig, ResolvedGraphQLConfig } from "./graphql.ts"
import type { HamurContext, HamurHooks } from "../build/context.ts"
import type { HamurModule } from "../kit/module.ts"
import type { LogLevel } from "../log/logger.ts"
import type { MarkdownOptions } from "../markdown/options.ts"
import type { CacheProfile } from "../server/cache-profile.ts"
import type { CacheDefaults } from "../server/cache.ts"
import type { OpenAPIConfig } from "../server/openapi.ts"
import type { Secret } from "../server/storage/secrets.ts"
import type { EnvRef } from "../shared/env-ref.ts"
import type { TaskName } from "../server/task.ts"
import type { RouteRule, RouteRuleTable } from "../shared/route-rules.ts"
import type { PageTransition } from "../app/transition.ts"
import type { ViewTransitionOption } from "../app/view-transition-option.ts"
import type { WebAppManifest } from "../shared/manifest.ts"
import type { SiteBase, SiteInput } from "../shared/site.ts"

export type { HeadInput }
export type { GraphQLConfig, ResolvedGraphQLConfig }

export type { RouteRule }

/** How early the browser acts on a link the speculation rules select. */
export type Eagerness = "conservative" | "moderate" | "eager" | "immediate"

/** `app.speculationRules`; an action left out or `false` is not written. */
export interface SpeculationRules {
  prefetch?: Eagerness | false
  prerender?: Eagerness | false
}

/** `server.requestLog` as an object. */
export type CompressCoding = "zstd" | "br" | "gzip" | "deflate"

/** `server.compress` as the resolved config holds it. */
export interface CompressOptions {
  threshold: number
  encodings: CompressCoding[]
}

/** `server.pubsub` as the resolved config holds it; `url` is read at start, `REDIS_URL` when unset. */
export interface PubsubConfig {
  driver: "redis"
  url?: string
  channelPrefix: string
}

export interface RequestLogConfig {
  query?: boolean
  assets?: boolean
  skip?: string[]
}

/** `server.tracing.otlp`. */
export interface OtlpConfig {
  endpoint?: string
  headers?: Record<string, string>
  timeout?: number
}

/** `server.logOtlp` as an object. */
export interface LogOtlpConfig extends OtlpConfig {
  /** Records per request, default 512. */
  batch?: number
}

/** `server.tracing` as an object. */
export interface TracingConfig {
  sample?: number
  trustIncoming?: boolean
  propagate?: boolean | string[]
  serviceName?: string
  otlp?: false | OtlpConfig
  /** End the request span when a streamed body is done instead of when the answer's headers are ready. */
  bodyTiming?: boolean
}

/** `server.metrics` as an object. */
export interface MetricsConfig {
  interval?: number
  prometheus?: boolean | { path?: string; token?: string | false }
  /** The OTLP metrics exporter; unset on cloudflare, vercel and netlify keeps `server.metrics` ignored. */
  otlp?: false | OtlpConfig
}

/** `server.clientReports` as an object. */
export interface ClientReportsConfig {
  path?: string
  errors?: boolean
  vitals?: boolean | number
  maxPerPage?: number
  /** Send one `navigation` report per committed client navigation; default `true`. */
  navigations?: boolean
  /** Send the client JS files each page load and navigation fetched, which `hamur build --analyze=html --insights` reads; default `false`. */
  chunks?: boolean
  /** Send the spans of each client navigation; default `false`; needs `server.tracing`. */
  traces?: boolean
}

export type ModuleFunction = (options: any, hamur: HamurContext) => unknown
/** A dev handler of the config: `route` starts with `/`; `handler` is a file whose default export is a `DevHandler`. */
export interface DevServerHandler {
  route: string
  handler: string
}
/** TLS for `hamur dev`: each value is PEM text or a file path (relative to the root). */
export interface DevServerHttps {
  key: string
  cert: string
  ca?: string
  passphrase?: string
}

/** An imported module, or one and its inline options. */
export type ModuleEntry = ModuleFunction | HamurModule<any> | [ModuleFunction | HamurModule<any>, unknown]

type CheckedEntry<E> = E extends [HamurModule<infer O extends Record<string, any>>, unknown] ? [E[0], Partial<O>] : E

/** `modules` as `defineConfig` checks it: each `[module, options]` pair's options against the module's own options type. */
export type CheckedModules<M extends ModuleEntry[]> = { [K in keyof M]: CheckedEntry<M[K]> }

/** `app.head` is serialized to the client, so `titleTemplate` is a string here; `useHead` takes the full HeadInput. */
export type ConfigHead = Omit<HeadInput, "titleTemplate"> & { titleTemplate?: string }

/** A storage mount as a `hamur/storage` function returns it: the driver's file or package, the options it gets and the presets it runs on. */
export interface StorageMount<O = unknown> {
  driver: string
  options: O
  presets: readonly string[]
  /** The built-in driver's name, set by the `hamur/storage` functions; the build reads it, not the path, so a mount from another copy of Hamur is still built in. */
  builtIn?: string
}

/** `hooks` in the config: one function per name of `HamurHooks`. */
export type HooksInput = { [K in keyof HamurHooks]?: HamurHooks[K] }

/** The adapters that ship with Hamur; any other string is a third-party `@hamur/adapter-<id>` adapter. */
/** The future flags, one boolean per default the next major changes; each flag names the major that makes it the default. No flag has a reader yet. */
export interface HamurFutureFlags {}

export type FrameworkId = "react" | "vue" | "preact" | "svelte" | "solid" | "html" | "angular" | "qwik" | (string & {})

/** The presets that ship with Hamur; any other string is a third-party preset. */
export type PresetId =
  | "bun"
  | "node"
  | "static"
  | "cloudflare"
  | "cloudflare-pages"
  | "cloudflare-pages-static"
  | "cloudflare-static"
  | "vercel"
  | "vercel-static"
  | "netlify"
  | "netlify-static"
  | "netlify-edge"
  | "standard"
  | "node-middleware"
  | "aws-lambda"
  | "lambda-edge"
  | "aws-amplify"
  | "azure-swa"
  | "azure-functions"
  | "firebase-app-hosting"
  | "edgeone-pages"
  | "zeabur"
  | "zeabur-static"
  | "stormkit"
  | "zephyr"
  | "iis-node"
  | "iis-handler"
  | "render"
  | "koyeb"
  | "heroku"
  | "cleavr"
  | "flightcontrol"
  | "upsun"
  | "zerops"
  | "alwaysdata"
  | "digitalocean"
  | "cloud-run"
  | "github-pages"
  | "gitlab-pages"
  | "bun-compile"
  | (string & {})

/** A directory listed in `extends`, with its own app, server and public dirs. */
export interface Layer {
  /** `name` of the layer's config: its door specifier is `#server/<name>`. */
  name?: string
  rootDir: string
  srcDir: string
  serverDir: string
  publicDir: string
  /** The modules the layer's config imports and lists. */
  modules: ModuleEntry[]
}

/** `node`: limits of the server the node preset starts; read by that preset only. */
export interface NodeConfig {
  /** Ms a request may take to arrive whole; 0 = no timeout. Default 300000. */
  requestTimeout?: number
  /** Ms the request headers may take to arrive; not above `requestTimeout`. Default 66000. */
  headersTimeout?: number
  /** Open connections accepted at once. Default no cap. */
  maxConnections?: number
  /** Workers forked with `node:cluster`, sharing the port; `"auto"` is `os.availableParallelism()`. Env `HAMUR_CLUSTER_WORKERS` wins. Default unset: one process. */
  cluster?: number | "auto"
}

/** `vercel.functions`: merged into the function's `.vc-config.json`; the preset's own keys win. */
export interface VercelFunctionsConfig {
  maxDuration?: number
  memory?: number
  regions?: string[]
  [key: string]: unknown
}

/** `vercel.runtime`: the runtime of the Vercel function. */
export type VercelRuntime = "node" | "bun" | "edge"

/** `vercel.config`: keys of `.vercel/output/config.json` the app sets; Hamur's own keys win. */
export interface VercelPlatformConfig {
  images?: Record<string, unknown>
}

/** `netlify.config`: keys of `.netlify/v1/config.json` the app sets; Hamur's own keys win. */
export interface NetlifyPlatformConfig {
  images?: Record<string, unknown>
}

/** `netlify.functions`: merged into the function's `config`; `path` and `preferStatic` stay the preset's. */
export interface NetlifyFunctionsConfig {
  region?: string
  memory?: number | string
  vcpu?: number
  [key: string]: unknown
}

/** `cloudflare.env`: the wrangler environment whose `env.<name>` block the build copies into the top level of `.output/wrangler.json`. */
/** The credentials of the CDN purge, each read by its own preset only. */
export interface CdnPurgeConfig {
  cloudflare?: { zoneId: string; token: Secret }
  /** Without them, the function's own `SITE_ID` and `NETLIFY_PURGE_API_TOKEN`. */
  netlify?: { siteId?: string; token?: Secret }
  vercel?: { projectId: string; teamId?: string; token: Secret }
}

export interface CloudflareConfig {
  env?: string
  /** The id of a D1 database, R2 bucket (its name) or KV namespace a Hamur module or storage mount binds, by binding name; env `HAMUR_CF_<NAME>_ID` is the fallback. */
  bindings?: Record<string, { id?: string }>
  /** Where sockets run: `"durable"` (default) in the generated `HamurWebSocket` Durable Object, bound as `HAMUR_WS`; `"worker"` in the isolate that took the upgrade. */
  websocket?: "durable" | "worker"
  /** `hamur dev` gives events the bindings of the app's wrangler config through the app's own `wrangler`; default `true`. */
  devBindings?: boolean
  /** `assets.run_worker_first` patterns added to the computed ones, in Cloudflare's syntax (`*` matches `/`, a `!` prefix excludes); `true` sends every request to the worker. */
  runWorkerFirst?: string[] | true
  /** `true` writes `observability: { enabled: true }` into `.output/wrangler.json` (Workers Logs and traces) unless the app's wrangler config sets `observability`; default `false`. Not written for `cloudflare-pages`. */
  observability?: boolean
}

/** `cloudflarePages.routes` replaces the computed `include` or `exclude` list of `_routes.json`. */
export interface CloudflarePagesConfig {
  routes?: { include?: string[]; exclude?: string[] }
}

/** The `bun-compile` preset's `Bun.build` target (the host's when unset) and the name of the executable below `.output/` (`app`, plus `.exe` for a Windows target). */
export interface BunCompileConfig {
  target?: Bun.Build.CompileTarget
  name?: string
}

/** `publicDir: true` also copies the `gitlab-pages` output to `<rootDir>/public/`, where GitLab Pages reads its artifact. */
export interface GitlabPagesConfig {
  publicDir?: boolean
}

/** `streaming: true` exports the handler through `awslambda.streamifyResponse`. */
export interface AwsLambdaConfig {
  streaming?: boolean
}

/** `appHosting` is merged into `runConfig` of `.apphosting/bundle.yaml` after `runCommand`. */
export interface FirebaseConfig {
  appHosting?: {
    cpu?: number
    memoryMiB?: number
    concurrency?: number
    maxInstances?: number
    minInstances?: number
    [key: string]: unknown
  }
}

export interface PrerenderConfig {
  /** Paths to prerender, or a function of the page paths without params (sorted) that returns them; under `ssr: false` a listed path renders in full. */
  routes?: string[] | ((context: { staticPaths: string[] }) => string[] | Promise<string[]>)
  crawl?: boolean
  ignore?: Array<string | RegExp | ((path: string) => boolean)>
  failOnError?: boolean
  concurrency?: number
  /** Bun workers that render pages from the one queue the main thread keeps, `prerender.concurrency` each; `"auto"` is every core but one; default `1`, in process. */
  workers?: number | "auto"
  /** What the prerender does when two routes yield one path; default `"warn"`. */
  conflict?: "error" | "warn" | "ignore"
  /** Where a page's HTML is written: `"directory"` (`about/index.html`, default), `"file"` (`about.html`), or `"preserve"` (as the page file is named). */
  format?: "directory" | "file" | "preserve"
  /** Server presets seed every page without params whose chain has no `load`; default `false`. */
  staticPages?: boolean
  /** A crawled link `/page#x` to a written page with no element `id="x"` or `<a name="x">`; default `"warn"`. */
  onMissingId?: "fail" | "warn" | "ignore"
  /** Page routes marked for prerender that no written path matched; default `"warn"`. `"fail"` throws whatever `failOnError` says. */
  onUnseenRoutes?: "fail" | "warn" | "ignore"
  /** Within one prerender run, `GET` handler calls and `useFetch` `GET`s with a derived key run once; default `true`. */
  sharedData?: boolean
  /** The `<status>.html` files the static preset writes; `true` is `[404]`, `false` none; default `[404]`. */
  errorPages?: boolean | number[]
  /** Keep each written path in `.hamur/cache/prerender/` and copy it instead of rendering while its `cacheKey` and the bundle are unchanged; default `false`. */
  cache?: boolean
  /** The key of a path; `undefined` never reuses. An `entries` item's own `cacheKey` wins. */
  cacheKey?: (route: { path: string; params: Record<string, string | string[] | undefined> }) => string | undefined
}

/** `"linked"` and `"external"` write a `.map` file; only `"linked"` ends the bundle with the `sourceMappingURL` comment. */
export type SourcemapMode = "none" | "linked" | "external"

/** The source maps of the client bundle and of the server bundle, set apart. */
export interface SourcemapSides {
  /** The client bundle's maps, which carry their sources; default `"none"`. */
  client?: SourcemapMode
  /** The server bundle's maps; default per preset: `"linked"` on `bun` and `cloudflare`, `"none"` elsewhere. */
  server?: SourcemapMode
  /** Keep the server maps' `sourcesContent`; default `false`, which writes every entry as `null`. */
  serverSources?: boolean
}

export interface BuildConfig {
  minify?: boolean
  /** A mode is the shorthand for both bundles, with sources (`"external"`: client `"external"`, server `"linked"`); the object sets each side. */
  sourcemap?: SourcemapMode | SourcemapSides
  /** Write `x_google_ignoreList` into each source map, listing the `node_modules` and Hamur runtime sources; default `true`. */
  sourcemapIgnoreList?: boolean
  /** Start the entry, app root, layout and page chunks and their static imports with `//# allFunctionsCalledOnLoad`; default `false`. */
  compileHints?: boolean
  /** Remove the whitespace between block tags in the parts Hamur writes and the html adapter's body; default `false`. */
  minifyHtml?: boolean
  /** Restore an unchanged client and server build from `<cacheDir>/build/` and run only the prerender; default `false`. */
  cache?: boolean
  /** Static preset only: move an inline `useAsyncData(key, () => …)` handler into a client chunk loaded when it runs; default `false`. */
  extractAsyncDataHandlers?: boolean
  define?: Record<string, string>
  plugins?: BunPlugin[]
  external?: string[]
  /** Precompressed copies of public files (bun and node presets); `true` is all three codings. */
  compressPublic?: boolean | { gzip?: boolean; brotli?: boolean; zstd?: boolean }
  /** Bun bytecode in the `bun-compile` executable: unset is `true` there and `false` on every other preset; `true` on another preset fails, `false` builds without it. */
  bytecode?: boolean
  /** Globs, relative to `rootDir`, of extra files copied into `.output/server` beside the traced externals; node-target presets only. Default `[]`. */
  traceInclude?: string[]
  /** A CSS `url()` asset of at most this many bytes stays a `data:` URI; a larger one is a hashed file. `0` inlines none. */
  assetsInlineLimit?: number
  /** A stylesheet of a first render whose file is at most this many bytes is written into the document as `<style data-hamur-href>`; `0` is off. */
  inlineStyles?: number
  /** The keys of a `*.module.css` class map and the template of its class names. */
  cssModules?: CssModulesOptions
  /** A string mixed into the content hash of every client JS and CSS file; changing it renames them all and no asset. Default `""`. */
  hashSalt?: string
  /** A client JS chunk larger than this many KiB after minification is named in a warning after the output table; `0` is off. Default `500`. */
  chunkSizeWarningLimit?: number
  /** Bytes; Bun folds a shared client chunk smaller than this into its importers (`Bun.build` `minChunkSize`); `0` is off. Default `16384`. */
  minChunkSize?: number
  /** A third-party license file of the client build, and of the server build with `includeServer`; `true` writes `.output/.hamur-license.md`, `fileName` writes `.output/public/<fileName>` (`.json` is `[{ name, version, identifier, text }]`, any other extension Markdown). Default `false`. */
  license?: boolean | { fileName?: string; includeServer?: boolean }
  /** `"split"` chunks and an import map; `"single"` one client JS and one CSS file; `"inline"` (`ssr: false`, static preset) one `index.html` holding both. Default `"split"`. */
  clientBundle?: "split" | "single" | "inline"
  /** Extensions, lower case and without a dot, that a script import turns into an asset URL in both bundles, besides the built-in list. Default `[]`. */
  assetsInclude?: string[]
  /** Package `exports` conditions appended after Hamur's own; the client list also reaches worker builds and the dev client. Default `{}`. */
  conditions?: { client?: string[]; server?: string[] }
  /** Packages that resolve once, from the app root, in every build and both dev bundlers. Default `[]`. */
  dedupe?: string[]
  /** Flags that `feature("X")` of `bun:bundle` folds to `true`; every other flag is `false`. Default `[]`. */
  features?: string[]
  /** `"debugger"`, names or member paths (`"console"`, `"console.log"`) that Bun's `drop` removes from the production client and worker builds (`client`) or server build (`server`); `hamur dev` keeps every call. Default `{}`. */
  drop?: { client?: string[]; server?: string[] }
  /** Packages whose barrel files Bun parses lazily, joined with the built-in list, in every `Bun.build`; the dev client bundler has no such option. Default `[]`. */
  optimizeImports?: string[]
  /** Specifiers the client or the server build refuses; a string matches the whole specifier or a `<string>/…` subpath, a `RegExp` is tested against the specifier. */
  importProtection?: ImportProtectionConfig
  /** `plugins` join each worker build after the client plugins. */
  worker?: { plugins?: BunPlugin[] }
  /** Run `hamur typecheck` before bundling and stop the build on type errors; default `false`. */
  typecheck?: boolean
  /**
   * Subresource Integrity on the entry script, `modulepreload` and stylesheet links and in the import map;
   * default `false`, `"sha384"` under `server.csp` in `hash` or `auto` mode with `strictDynamic` on.
   */
  sri?: SriAlgorithm | false
  /** Server bundle branches, branch id to the route-rule patterns of its pages; a page no pattern names stays in the main bundle. */
  serverBundles?: Record<string, string[]>
}

export type SriAlgorithm = "sha256" | "sha384" | "sha512"

export interface CssModulesOptions {
  /** `"camelCase"` adds `myClass` beside `"my-class"`, `"camelCaseOnly"` keeps only `myClass`; default `"asIs"`. */
  localsConvention?: "asIs" | "camelCase" | "camelCaseOnly"
  /** `[name]` (the file name before `.module.`), `[local]` (the class) and `[hash]` (8 hex of the SHA-256 of the root-relative path and the class); default `"[name]_[local]_[hash]"`. */
  generateScopedName?: string
}

export type CssModulesConfig = Required<CssModulesOptions>

export interface ImportProtectionConfig {
  client?: { deny?: Array<string | RegExp> }
  server?: { deny?: Array<string | RegExp> }
}

/** A module adds its options under its `configKey`: `declare module "hamur" { interface HamurModuleOptions { sitemap?: { hostname?: string } } }`. */
export interface HamurModuleOptions {}

type ModuleOptionsConfig = { [K in keyof HamurModuleOptions]?: HamurModuleOptions[K] }

/** An env override block: config keys for one command or mode; no `rootDir`, `extends` or `dev`, and no block inside. */
export type HamurConfigBlock = Omit<
  HamurConfig,
  "rootDir" | "extends" | "dev" | "$development" | "$production" | "$test" | "$env"
>

export interface TasksConfig {
  /** Off by default; the token is never a literal in the config file. */
  http?: { token: EnvRef<string> }
  /** Run once, in order, after the server plugins (default `[]`). */
  runOnStart?: TaskName[]
  /** The task queue of `enqueue` on cloudflare (`binding` the producer, default `TASKS_QUEUE`) and vercel (`name` the topic); `{ driver: "db" }` on bun and node. */
  queue?: PlatformTaskQueue | DbTaskQueue
}

/** Cloudflare Queues or Vercel Queues. */
export interface PlatformTaskQueue {
  name: string
  binding?: string
}

/** The durable queue of bun and node, a table of `@hamur/db`. */
export interface DbTaskQueue {
  driver: "db"
  /** A connection of `db.connections` (default `"default"`). */
  connection?: string
  /** Default `"_hamur_queue"`. */
  table?: string
  /** Runs at once in each server process (default 4). */
  concurrency?: number
  /** Runs of a message before its row is kept as failed (default 3). */
  maxAttempts?: number
}

/** An OpenAPI document (a file below the root or an `https:` URL) and the URL its operations are served under. */
export interface OpenApiSource {
  source: string
  baseURL: string
}

export interface HamurConfig extends ModuleOptionsConfig {
  /** Applied under `hamur dev`. */
  $development?: HamurConfigBlock
  /** Applied under every command but `dev`. */
  $production?: HamurConfigBlock
  /** Applied when `NODE_ENV=test`. */
  $test?: HamurConfigBlock
  /** Applied by mode: `$env.staging` with `--mode staging`. */
  $env?: Record<string, HamurConfigBlock>
  rootDir?: string
  srcDir?: string
  /** The pages and layouts folders the scan reads, relative to `srcDir`; `pages` may list several. `middleware` is the folder `hamur add middleware` writes into; nothing scans it. */
  dir?: { pages?: string | string[]; layouts?: string; middleware?: string }
  serverDir?: string
  publicDir?: string
  /** More public directories, each an `addPublicAssets` call made for the app; `dir` is from `rootDir`, `maxAge` seconds make the files immutable. */
  publicAssets?: Array<{ dir: string; baseURL?: string; maxAge?: number }>
  buildDir?: string
  outputDir?: string
  /** The cache directory, `<cacheDir>/build/` for the build cache and `<cacheDir>/<name>/` for a module; default `node_modules/.cache/hamur`. */
  cacheDir?: string
  framework?: FrameworkId
  /** `false` makes the app a SPA; `"data-only"` renders layouts and runs the loads on the server, the pages in the browser. */
  ssr?: boolean | "data-only"
  dev?: boolean
  app?: {
    baseURL?: string
    buildAssetsDir?: string
    /** The origin and path every URL under `buildAssetsDir` starts with in a build; `HAMUR_APP_CDN_URL` replaces it at server start. */
    cdnURL?: string
    /** The public origin, scheme, host and optional port; `HAMUR_ORIGIN` replaces it at server start. */
    origin?: string
    head?: ConfigHead
    /** The id of the app root element; default `__<appId>`. */
    rootId?: string
    /** The tag of the app root element. */
    rootTag?: string
    /** More attributes of the root element, written after `id` and escaped. */
    rootAttrs?: Record<string, string>
    /** A file path from `rootDir` for the SPA loading template, or `false` to ignore `app/spa-loading-template.html`. */
    spaLoadingTemplate?: string | false
    /** The element that wraps the template and where it goes. */
    spaLoader?: { tag?: string; attrs?: Record<string, string>; location?: "body" | "within" }
    /** Specifier to URL for modules hosted elsewhere; merged into every document's import map, and `import()` of a key stays external in every build. */
    importMap?: Record<string, string>
    /** `"strict"` makes the slash significant: `/about/` is a 404 where `/about` is a page. */
    trailingSlash?: "ignore" | "redirect" | "always" | "strict"
    /** `false` matches the static text of page paths in any case and answers 301 to the lower-case path; default `true`. */
    caseSensitive?: boolean
    /** `"hash"` keeps the app path in `location.hash` (`#/about`) and needs `ssr: false`; default `"browser"`. */
    history?: "browser" | "hash"
    /** `"lazy"` ships only the root and the pages under a dynamic first segment in the client entry, the rest as route manifest files per first segment; default `"initial"`. */
    routeDiscovery?: "initial" | "lazy"
    /** What answers a URL no page matches: `app/pages/_not-found.<ext>` (`"root"`), or first the not-found component of the deepest parent page whose path is a prefix (`"fuzzy"`). */
    notFoundMode?: "root" | "fuzzy"
    /** The URL schemes, without `:`, a `Link`, `navigate()` or `redirect()` target may carry. */
    linkProtocols?: string[]
    /** Id of the element the document writes after the app root for server-rendered teleports. */
    teleportId?: string
    /** Tag of that element. */
    teleportTag?: string
    /** Extra attributes of that element. */
    teleportAttrs?: Record<string, string>
    /** `false` makes every page of an html app script-free and skips the client build. */
    scripts?: boolean
    /** `crossorigin` on the tags that load Hamur's own scripts and stylesheets; default `false`, `"anonymous"` with `build.sri`. */
    crossOrigin?: "anonymous" | "use-credentials" | false
    /** A prefetch that ran the target's loads adds the `link rel="preload"` of their `head` exports as `rel="prefetch"`; default `false`. */
    prefetchPreloadTags?: boolean
    /** The web app manifest served at `<baseURL>manifest.webmanifest`; unset or `false` serves none. */
    manifest?: WebAppManifest | false
    /** The client cookie jar follows the browser's `cookieStore` `change` event where it exists. */
    cookieStore?: boolean
    /** The client loader-data cache. */
    data?: {
      staleTime?: number
      gcTime?: number
      staleReload?: "blocking" | "background"
      /** `refresh()` when the tab becomes visible, at most once per that many ms. */
      refreshOnFocus?: false | number
      /** `refresh()` on the `online` event. */
      refreshOnReconnect?: boolean
    }
    /** `pending` of `useAsyncData` and `useFetch` is also true for an `idle` entry with no data. */
    asyncData?: { pendingWhenIdle?: boolean }
    /** The class transition of every page swap; `meta.pageTransition` overrides. */
    pageTransition?: false | PageTransition
    /** The class transition of a layout swap. */
    layoutTransition?: false | PageTransition
    /** Every client navigation runs inside `document.startViewTransition`; `"always"` ignores `prefers-reduced-motion`. */
    viewTransition?: ViewTransitionOption
    /** Pages keep their component instances when a navigation leaves them; `true` is `{ max: 10 }`, `max` the kept pages of the app; `meta.keepalive` overrides per page. */
    keepalive?: boolean | { max?: number }
    /** Ms a client navigation loads before `pending` turns true, and ms its commit waits after that while the pending state is shown (a pending component on screen, or `pending` read through `useNavigation()`; a Qwik app always counts); `meta.pendingMs` and `meta.pendingMinMs` of the target override. `focus` says where the keyboard goes after a navigation. `scrollKey` keys saved scroll positions by history entry or by pathname. `repaint` waits one frame before a click navigation starts. */
    navigation?: {
      pendingMs?: number
      pendingMinMs?: number
      focus?: "heading" | "root" | "none"
      scrollKey?: "entry" | "path"
      repaint?: boolean
    }
    /** How a production client finds an app update: ms between two fetches of the version file (`false` turns the interval and the visibility check off), and whether the next navigation after one is a full load. */
    update?: { pollInterval?: number | false; reloadOnNavigate?: boolean }
    /** The default of `reloadApp`'s `persistState`, so Hamur's own reloads carry the app state over in `sessionStorage`; reading it back needs no key. */
    restoreState?: boolean
    /** What Hamur does after a chunk error: `"reload"` retries a navigation or start and then reloads, and checks for an app update after a lazy one; `"reload-immediate"` also reloads for a lazy one; `"manual"` reloads nothing and only calls `app:chunkError`. */
    chunkErrors?: "reload" | "reload-immediate" | "manual"
    /** The route announcer region `#__hamur_announcer`; `false` creates none and announces nothing. */
    routeAnnouncer?: false | { politeness?: "polite" | "assertive" | "off" }
    /** The defaults of every `Link` and `defineLink`; a prop wins. */
    link?: LinkDefaults
    /** One `<script type="speculationrules">` in every page document for the links the browser loads as documents; default `false`. */
    speculationRules?: false | SpeculationRules
    /** A request whose `user-agent` matches gets its page buffered, so late head tags land in `<head>`; default `HTML_LIMITED_BOTS` from `hamur/server`, `false` streams to every client. */
    htmlLimitedBots?: RegExp | false
    /** ms after which a deferred value of a page still pending is rejected with a 504 `Deferred value timed out`; it also caps a buffered render's wait; default `10000`. */
    streamTimeout?: number
  }
  /** The site's URL, name, description and deploy environment. */
  site?: SiteInput
  runtimeConfig?: { public?: Record<string, unknown>; [key: string]: unknown }
  routeRules?: RouteRuleTable
  /** A `.json` or `.csv` file of exact-path redirects, a path from `rootDir`, answered before every route rule. */
  redirects?: string
  modules?: ModuleEntry[]
  /** Globs from `rootDir` (`**`, `*`, `?`, `{a,b}`, `!` negation) that the scans and the dev watcher skip. */
  ignore?: string[]
  /** The file-name prefix the scans skip; the reserved `_error`, `_not-found`, `_pending`, `_template` and `_meta` stay read. */
  ignorePrefix?: string
  /** `false` makes `hamur agents` and the `hamur upgrade` step leave `AGENTS.md` as it is; default `true`. */
  agentRules?: boolean
  storage?: Record<string, StorageMount>
  /** Mounts that replace the named `storage` mounts under `hamur dev` and in the prerender. */
  devStorage?: Record<string, StorageMount>
  server?: {
    trustProxy?: boolean
    /** How `getRequestIP(event)` without options finds the client address; unset, the preset's address. `trustedHops` from 1 to 10. */
    requestIP?: { xForwardedFor?: boolean; trustedHops?: number }
    /** The hosts whose `x-forwarded-host` `getRequestURL` takes under `trustProxy`; `true` takes any. */
    allowedHosts?: string[] | true
    maxBodySize?: number
    /** Bytes of a request body the bun and node presets accept before the handler runs. Default 134217728. */
    maxRequestBodySize?: number
    /** The most bytes of the shared client files (the client entry and what every page loads) the bun preset registers as `Bun.serve` `routes`; every other file is served by the handler, and `0` registers none. Default 52428800. */
    staticRoutesMax?: number
    /** The bun and node presets serve HTTPS; each value is PEM text, or a path when it does not start with `-----BEGIN`. Env `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` win. */
    https?: { key: string; cert: string; ca?: string; passphrase?: string }
    /** The bun and node presets listen on this Unix socket instead of `PORT`. Env `HAMUR_UNIX_SOCKET` wins. */
    unix?: string
    /** The `bun` preset also serves HTTP/2 on the port: over TLS by ALPN, without TLS by prior knowledge (h2c). Env `HAMUR_HTTP2` wins. Experimental in Bun. Default `false`. */
    http2?: boolean
    /** The `bun` preset also listens for HTTP/3 (QUIC) on the same port number over UDP; needs TLS and no Unix socket. Env `HAMUR_HTTP3` wins. Experimental in Bun. Default `false`. */
    http3?: boolean
    /** An absolute `http:` or `https:` URL; a request no public file, server route or page answers is proxied there instead of the 404. Unset by default. */
    fallbackProxy?: string
    openapi?: boolean | OpenAPIConfig
    graphql?: boolean | GraphQLConfig
    /** `false` sends none of the three security headers; an object is merged over them, `false` removing one.  */
    securityHeaders?:
      | boolean
      | {
          /** `Strict-Transport-Security` on every answer except under `hamur dev`; `true` is `{ maxAge: 63072000 }`. Default off. */
          hsts?: boolean | { maxAge?: number; includeSubDomains?: boolean; preload?: boolean }
          /** Feature name to allowlist of `"self"`, `"*"` or origins; `{ camera: [] }` sends `camera=()`. */
          permissionsPolicy?: Record<string, string[]>
          crossOriginOpenerPolicy?:
            "same-origin" | "same-origin-allow-popups" | "noopener-allow-popups" | "unsafe-none" | false
          crossOriginEmbedderPolicy?: "require-corp" | "credentialless" | "unsafe-none" | false
          /** A header name: a string replaces or adds it and wins over a typed key for the same header; `false` removes it. */
          [header: string]:
            | string
            | boolean
            | { maxAge?: number; includeSubDomains?: boolean; preload?: boolean }
            | Record<string, string[]>
            | undefined
        }
    /** `false` turns the origin check off; `allow` lists the origins whose cross-origin posts pass. */
    originCheck?: boolean | { allow?: string[] }
    /** An ETag for a `GET` or `HEAD` `200` answer with a string, bytes or JSON body of at most 1 MiB; `true` is `"weak"`. Default `false`. */
    etag?: boolean | "weak" | "strong"
    /** A `103 Early Hints` on node and a `Link` header on every preset for a page's stylesheets and module preloads. Default `false`. */
    earlyHints?: boolean
    /** Compresses dynamic answers on the bun and node presets; `true` is `{ threshold: 1024, encodings: ["zstd", "br", "gzip"] }`. Other presets: the host compresses. */
    compress?: boolean | { threshold?: number; encodings?: CompressCoding[] }
    /** The Content-Security-Policy Hamur writes on every HTML document; `false` (default) writes none. */
    csp?:
      | false
      | {
          /** `nonce` per request, `hash` of each inline script, `auto` (default) hash for prerendered and `swr`/`cache` pages, nonce for the rest. */
          mode?: "auto" | "nonce" | "hash"
          /** Merged over the base policy, a directive's list replaced; `false` removes a directive. */
          directives?: Record<string, string[] | false>
          /** `'strict-dynamic'` on nonce pages; default `true`. */
          strictDynamic?: boolean
          /** Sends `Content-Security-Policy-Report-Only`; `hamur dev` always does. */
          reportOnly?: boolean
          /** `report-uri` and `report-to hamur` toward the reports endpoint, and `Reporting-Endpoints`; mounts the endpoint even with `clientReports` off. */
          report?: boolean
          /** `require-trusted-types-for 'script'` and `trusted-types hamur`, the adapter's policies, then `policies`. */
          trustedTypes?: boolean | { policies: string[] }
        }
    /** Run every request inside the request context, so `useEvent()` works; `false` leaves it to tracing alone. Default `true`. */
    asyncContext?: boolean
    /** Level of the server logger; env `HAMUR_LOG_LEVEL` overrides at run time. */
    logLevel?: LogLevel | "silent"
    /** Format of the default log sink, `false` for none; env `HAMUR_LOG_FORMAT` overrides. */
    logFormat?: "json" | "pretty" | false
    /** Key names added to the built-in redact list. */
    logRedact?: string[]
    /** A log sink posting OTLP logs; `true` is `{}`. */
    logOtlp?: boolean | LogOtlpConfig
    requestLog?: boolean | RequestLogConfig
    requestIdHeader?: string
    tracing?: boolean | TracingConfig
    metrics?: boolean | MetricsConfig
    serverTiming?: boolean
    clientReports?: boolean | ClientReportsConfig
    /** `true` is `{ path: "/_hamur/health" }`, below `app.baseURL`. */
    health?: boolean | { path?: string }
    /** The server answers 503 while the key `hamur:maintenance` of the mount is set by `hamur down`; `true` is `{ storage: "data" }`. */
    maintenance?: boolean | { storage?: string }
    /** What `hashPassword` writes; `iterations` (pbkdf2-sha256 only) from 600000 to 10000000; `argon2id` on the bun preset only. */
    passwordHash?: { algorithm?: "pbkdf2-sha256" | "argon2id"; iterations?: number }
    /** `profiles` adds named lifetimes to the built-in ones, `defaults` is merged under every cached function, handler and rule, `statusHeader` sends the cache status as `x-hamur-cache` or the header it names; default on in `hamur dev`, off in a build. */
    cache?: { profiles?: Record<string, CacheProfile>; defaults?: CacheDefaults; statusHeader?: boolean | string }
    /** `POST <baseURL>_hamur/revalidate` (or `path` under the base) with `Authorization: Bearer <token>`; the token defaults to `HAMUR_REVALIDATE_TOKEN`, at least 32 characters. Default `false`. */
    revalidate?: false | { token?: Secret; path?: string }
    /** Credentials with which `revalidateTag` and `revalidatePath` purge the host's CDN by tag; each is read by its own preset only. */
    cdnPurge?: CdnPurgeConfig
    /** Carries `publish`, `peer.publish` and the cache invalidations between instances through Redis (`Bun.redis`, the bun preset only); `url` defaults to `REDIS_URL`, `channelPrefix` to `"hamur:"`. Default `false`. */
    pubsub?: false | { driver: "redis"; url?: string; channelPrefix?: string }
    /** A socket route at `<baseURL>_hamur/synced` (or `path` under the base) that keeps one JSON value per room and key, at most `maxKeys` (10000) of them and `maxSubscriptions` (1000) per socket; bun, node and cloudflare `"durable"`. Default `false`. */
    syncedState?: boolean | { path?: string; maxKeys?: number; maxSubscriptions?: number }
  }
  prerender?: PrerenderConfig
  build?: BuildConfig
  /** Layer folders, relative to this config, or installed packages; a layer from git or a tarball is a dependency named here by its package name. */
  extends?: string[]
  /** In a layer's config: what the app's door calls it, `#server/<name>`; default the basename of its `rootDir`. */
  name?: string
  preset?: PresetId
  node?: NodeConfig
  vercel?: { functions?: VercelFunctionsConfig; config?: VercelPlatformConfig; runtime?: VercelRuntime }
  netlify?: { functions?: NetlifyFunctionsConfig; config?: NetlifyPlatformConfig; edge?: boolean }
  cloudflare?: CloudflareConfig
  cloudflarePages?: CloudflarePagesConfig
  bunCompile?: BunCompileConfig
  awsLambda?: AwsLambdaConfig
  firebase?: FirebaseConfig
  gitlabPages?: GitlabPagesConfig
  /** A cron expression (UTC) to a task name or a list of them, run in list order. */
  scheduledTasks?: Record<string, TaskName | TaskName[]>
  /** `http` serves `POST <baseURL>_hamur/tasks/<name>` in a build behind a bearer token read from runtime config; `runOnStart` runs tasks once at server start. */
  tasks?: TasksConfig
  /** `tasks` (default `false`): `hamur dev` runs `scheduledTasks`. `handlers`: dev handlers, `handler` a file from the app root whose default export is the function. */
  devServer?: {
    port?: number
    host?: string
    open?: boolean | string
    https?: boolean | DevServerHttps
    allowedHosts?: string[] | true
    prefetch?: boolean
    tasks?: boolean
    hmr?: boolean
    timing?: boolean
    console?: boolean | "warn" | "error"
    ssrLogs?: boolean
    logFetches?: boolean | { fullUrl: boolean }
    indicator?: false | { position: "bottom-left" | "bottom-right" }
    hydrationMismatch?: "overlay" | "console" | false
    chromeWorkspace?: boolean
    updateCheck?: boolean
    slowWarning?: number | false
    inspect?: boolean
    mcp?: boolean
    handlers?: DevServerHandler[]
    warmup?: string[]
    watch?: { poll?: number | false }
  }
  hooks?: HooksInput
  /** `runtimeBaseURL`: `HAMUR_APP_BASE_URL` replaces `app.baseURL` at server start, on a preset that serves its own files. `mcp`: the `mcp` key of `defineHandler` serves an MCP endpoint. */
  experimental?: {
    webmcp?: boolean
    offlineRetry?: boolean
    svelteAsync?: boolean
    reactCompiler?: boolean
    islands?: boolean
    islandLibraries?: IslandLibraryName[]
    runtimeBaseURL?: boolean
    mcp?: boolean
  }
  future?: HamurFutureFlags
  /** The app id, default `"hamur"`: the prefix of the payload script, the default `app.rootId`, the `window` globals, the `sessionStorage` keys, the history key fields and the chunk specifiers, so several apps share one page. */
  appId?: string
  /** `@hamur/adapter-react` only: `strictMode` (default `true`) wraps the app root in `StrictMode` in `hamur dev` and does nothing in a build; `identifierPrefix` is the `useId()` prefix of the server render and of the app root. */
  react?: { strictMode?: boolean; identifierPrefix?: string }
  /** The Markdown AST options read by every caller of `parseMarkdown`; each key's default applies at parse. */
  markdown?: MarkdownOptions
  /** `register` (default `true`) makes the client register `app/sw.ts` after hydration; `dev` (default `false`) builds and registers it under `hamur dev`; `generate` (default `false`) makes Hamur write `sw.js` without `app/sw.ts`: `"precache"` is `precache()` of `#hamur/service-worker`, `"unregister"` removes an installed worker. */
  serviceWorker?: { register?: boolean; dev?: boolean; generate?: false | "precache" | "unregister" }
  /** `keep` (default `0`, an integer from 0 to 10) copies the client files of the last `keep` earlier builds, saved in `<cacheDir>/skew/`, into the output, so a tab of such a build still loads its lazy chunks after a deploy. */
  skewProtection?: { keep?: number }
  /** `strict` (default `true`) and `tsConfig` go into the `compilerOptions` of every generated tsconfig; `typedPaths: false` keeps `Link to`, `navigate()` and `redirect()` targets typed `string`. `openapi` types `$fetch` calls to an external API from its OpenAPI document, which `hamur typegen` alone fetches. */
  typescript?: {
    strict?: boolean
    tsConfig?: Record<string, unknown>
    typedPaths?: boolean
    openapi?: Record<string, OpenApiSource>
  }
  /** The level of the build logger; `--log-level` and `HAMUR_LOG_LEVEL` win over it. The app's logger is `server.logLevel`. */
  logLevel?: LogLevel | "silent"
  /** `[hamur]` lines about the build at `info`: each hook call with its time, each written template, the option keys each module's `setup` changed; `true` is all three, as `--debug` is. */
  debug?: boolean | { hooks?: boolean; templates?: boolean; modules?: boolean }
}

/** `server.csp` as the resolved config holds it. */
export interface ResolvedCsp {
  mode: "auto" | "nonce" | "hash"
  directives: Record<string, string[]>
  strictDynamic: boolean
  reportOnly: boolean
  /** The reports endpoint's URL path (`<baseURL>_hamur/reports`, or `clientReports.path` under the base), `false` when off. */
  report: false | string
  /** The app's own policy names, `[]` for `true`; the build adds `hamur` and the adapter's before them. */
  trustedTypes: false | string[]
}

export interface ResolvedConfig {
  rootDir: string
  srcDir: string
  /** `pages` always a list. */
  dir: { pages: string[]; layouts: string; middleware: string }
  serverDir: string
  publicDir: string
  publicAssets: Array<{ dir: string; baseURL?: string; maxAge?: number }>
  buildDir: string
  outputDir: string
  cacheDir: string
  framework: string
  ssr: boolean | "data-only"
  dev: boolean
  /** `--mode`, else `development` for `hamur dev` and `production`. */
  mode: string
  app: {
    baseURL: string
    buildAssetsDir: string
    /** Ends in `/`; `""` without a CDN. */
    cdnURL: string
    /** As the config writes it; the server normalises it at start. */
    origin?: string
    head: ConfigHead
    rootId: string
    rootTag: string
    rootAttrs: Record<string, string>
    spaLoadingTemplate?: string | false
    /** `html` is the whole loader element, `""` without a template. */
    spaLoader: { tag: string; attrs: Record<string, string>; location: "body" | "within"; html: string }
    importMap: Record<string, string>
    trailingSlash: "ignore" | "redirect" | "always" | "strict"
    caseSensitive: boolean
    history: "browser" | "hash"
    routeDiscovery: "initial" | "lazy"
    notFoundMode: "root" | "fuzzy"
    linkProtocols: string[]
    teleportId: string
    teleportTag: string
    teleportAttrs: Record<string, string>
    scripts: boolean
    crossOrigin: "anonymous" | "use-credentials" | false
    prefetchPreloadTags: boolean
    manifest?: WebAppManifest | false
    cookieStore: boolean
    data: {
      staleTime: number
      gcTime: number
      staleReload: "blocking" | "background"
      refreshOnFocus: false | number
      refreshOnReconnect: boolean
    }
    asyncData: { pendingWhenIdle: boolean }
    pageTransition: false | PageTransition
    layoutTransition: false | PageTransition
    viewTransition: ViewTransitionOption
    keepalive: boolean | { max?: number }
    navigation: {
      pendingMs: number
      pendingMinMs: number
      focus: "heading" | "root" | "none"
      scrollKey: "entry" | "path"
      repaint: boolean
    }
    update: { pollInterval: number | false; reloadOnNavigate: boolean }
    restoreState: boolean
    chunkErrors: "reload" | "reload-immediate" | "manual"
    routeAnnouncer: false | { politeness: "polite" | "assertive" | "off" }
    link: LinkDefaults & {
      activeClass: string
      exactActiveClass: string
      pendingClass: string
      externalRelAttribute: string | false
      prefetch: boolean
      prefetchDelay: number
    }
    speculationRules: false | SpeculationRules
    htmlLimitedBots: RegExp | false
    streamTimeout: number
  }
  site: SiteBase
  runtimeConfig: { public: Record<string, unknown>; [key: string]: unknown }
  routeRules: RouteRuleTable
  redirects?: string
  modules: ModuleEntry[]
  ignore: string[]
  ignorePrefix: string
  agentRules: boolean
  /** Absolute stylesheet files a module adds to `#hamur/app-modules`, so they are global CSS. */
  css: string[]
  storage: Record<string, StorageMount>
  devStorage: Record<string, StorageMount>
  server: {
    trustProxy: boolean
    requestIP?: { xForwardedFor?: boolean; trustedHops?: number }
    allowedHosts: string[] | true
    maxBodySize: number
    maxRequestBodySize: number
    staticRoutesMax: number
    https?: { key: string; cert: string; ca?: string; passphrase?: string }
    unix?: string
    http2?: boolean
    http3?: boolean
    fallbackProxy?: string
    openapi:
      | false
      | (OpenAPIConfig & {
          path: string
          ui: false | { provider: "scalar" | "swagger"; path: string }
          prerender: boolean
        })
    graphql: false | ResolvedGraphQLConfig
    /** The headers sent by default, names in lower case; `{}` for `false`. */
    securityHeaders: Record<string, string>
    originCheck: false | { allow: string[] }
    etag: false | "weak" | "strong"
    earlyHints: boolean
    compress: false | CompressOptions
    /** The base policy with `directives` merged over it, a removed directive left out. */
    csp: false | ResolvedCsp
    asyncContext: boolean
    logLevel: LogLevel | "silent"
    logFormat: "json" | "pretty" | false
    logRedact: string[]
    logOtlp: false | LogOtlpConfig
    requestLog: false | Required<RequestLogConfig>
    requestIdHeader: string
    tracing: false | (Required<Omit<TracingConfig, "serviceName">> & { serviceName?: string })
    metrics:
      | false
      | { interval: number; prometheus: false | { path: string; token?: string | false }; otlp?: false | OtlpConfig }
    serverTiming: boolean
    clientReports: false | Required<ClientReportsConfig>
    health: false | { path: string }
    maintenance: false | { storage: string }
    passwordHash: { algorithm: "pbkdf2-sha256" | "argon2id"; iterations: number }
    cache: { profiles: Record<string, CacheProfile>; defaults: CacheDefaults; statusHeader: boolean | string }
    revalidate: false | { token?: Secret; path?: string }
    cdnPurge: CdnPurgeConfig
    pubsub: false | PubsubConfig
    /** `true` is `{}`; the handler fills `path` and `maxKeys`. */
    syncedState: false | { path?: string; maxKeys?: number; maxSubscriptions?: number }
  }
  prerender: PrerenderConfig & {
    crawl: boolean
    ignore: NonNullable<PrerenderConfig["ignore"]>
    failOnError: boolean
    concurrency: number
    workers: number | "auto"
    conflict: NonNullable<PrerenderConfig["conflict"]>
    format: NonNullable<PrerenderConfig["format"]>
    staticPages: boolean
    onMissingId: NonNullable<PrerenderConfig["onMissingId"]>
    onUnseenRoutes: NonNullable<PrerenderConfig["onUnseenRoutes"]>
    sharedData: boolean
    errorPages: boolean | number[]
    cache: boolean
  }
  build: BuildConfig & {
    minify: boolean
    sourcemap: SourcemapMode | SourcemapSides
    sourcemapIgnoreList: boolean
    compileHints: boolean
    minifyHtml: boolean
    cache: boolean
    extractAsyncDataHandlers: boolean
    define: Record<string, string>
    plugins: BunPlugin[]
    external: string[]
    compressPublic: boolean | { gzip?: boolean; brotli?: boolean; zstd?: boolean }
    bytecode?: boolean
    traceInclude: string[]
    assetsInlineLimit: number
    inlineStyles: number
    cssModules: CssModulesConfig
    hashSalt: string
    chunkSizeWarningLimit: number
    minChunkSize: number
    clientBundle: "split" | "single" | "inline"
    license: boolean | { fileName?: string; includeServer?: boolean }
    assetsInclude: string[]
    conditions: { client?: string[]; server?: string[] }
    dedupe: string[]
    features: string[]
    drop: { client?: string[]; server?: string[] }
    optimizeImports: string[]
    importProtection: ImportProtectionConfig
    worker: { plugins: BunPlugin[] }
    typecheck: boolean
    sri: SriAlgorithm | false
    serverBundles: Record<string, string[]>
  }
  /** The entries of `extends`. */
  extends: string[]
  /** The layers of `extends`, highest priority first; derived, not a config key. */
  layers: Layer[]
  preset: string
  node: NodeConfig
  vercel: { functions: VercelFunctionsConfig; config: VercelPlatformConfig; runtime: VercelRuntime }
  netlify: { functions: NetlifyFunctionsConfig; config: NetlifyPlatformConfig; edge?: boolean }
  cloudflare: CloudflareConfig
  cloudflarePages: CloudflarePagesConfig
  bunCompile: BunCompileConfig
  awsLambda: AwsLambdaConfig
  firebase: FirebaseConfig
  gitlabPages: GitlabPagesConfig
  scheduledTasks: Record<string, string | string[]>
  tasks: { http?: TasksConfig["http"]; runOnStart: string[]; queue?: TasksConfig["queue"] }
  devServer: {
    port: number
    host: string
    open: false | string
    https?: boolean | DevServerHttps
    allowedHosts: string[] | true
    prefetch: boolean
    tasks: boolean
    hmr: boolean
    timing: boolean
    console: boolean | "warn" | "error"
    ssrLogs: boolean
    logFetches: boolean | { fullUrl: boolean }
    indicator: false | { position: "bottom-left" | "bottom-right" }
    hydrationMismatch: "overlay" | "console" | false
    chromeWorkspace: boolean
    updateCheck: boolean
    slowWarning: number | false
    inspect: boolean
    mcp: boolean
    handlers: DevServerHandler[]
    warmup: string[]
    watch: { poll: number | false }
  }
  hooks: HooksInput
  experimental: {
    webmcp: boolean
    offlineRetry: boolean
    svelteAsync: boolean
    reactCompiler: boolean
    islands: boolean
    islandLibraries: IslandLibraryName[]
    runtimeBaseURL: boolean
    mcp: boolean
  }
  future: Required<HamurFutureFlags>
  appId: string
  react: { strictMode: boolean; identifierPrefix?: string }
  markdown: MarkdownOptions
  serviceWorker: { register: boolean; dev: boolean; generate: false | "precache" | "unregister" }
  skewProtection: { keep: number }
  typescript: {
    strict: boolean
    tsConfig?: Record<string, unknown>
    typedPaths: boolean
    openapi: Record<string, OpenApiSource>
  }
  logLevel: LogLevel | "silent"
  debug: { hooks: boolean; templates: boolean; modules: boolean }
  /** The rc files read, project rc first, for `hamur info`. */
  rcFiles: string[]
  /** The app's config file that was loaded (`--config` or the first `hamur.config.*`), `null` without one. */
  configFile: string | null
}
