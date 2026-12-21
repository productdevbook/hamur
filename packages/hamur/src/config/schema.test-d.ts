import type { BunPlugin } from "bun"
import type { IslandLibraryName } from "../app/island.ts"
import type { LogLevel } from "../log/logger.ts"
import type { MarkdownOptions } from "../markdown/options.ts"
import type { TaskName } from "../server/task.ts"
import type { EnvRef } from "../shared/env-ref.ts"
import type { HydrationMismatchMode } from "../shared/hydration.ts"
import type { SiteBase, SiteInput } from "../shared/site.ts"
import type { TrailingSlash } from "../shared/url.ts"
import type {
  APP_CONFIG,
  AUDIT_CONFIG,
  AWS_LAMBDA_CONFIG,
  BUILD_CONFIG,
  BUN_COMPILE_CONFIG,
  CLOUDFLARE_CONFIG,
  CLOUDFLARE_PAGES_CONFIG,
  DEBUG_CONFIG,
  DEV_SERVER_CONFIG,
  DIR_CONFIG,
  EXPERIMENTAL_CONFIG,
  FIREBASE_CONFIG,
  FUTURE_CONFIG,
  GITLAB_PAGES_CONFIG,
  MARKDOWN_CONFIG,
  NETLIFY_CONFIG,
  NODE_CONFIG,
  PRERENDER_CONFIG,
  REACT_CONFIG,
  SERVER_CONFIG,
  SERVICE_WORKER_CONFIG,
  SITE_CONFIG,
  SKEW_PROTECTION_CONFIG,
  TASKS_CONFIG,
  TOP_LEVEL_CONFIG,
  TYPESCRIPT_CONFIG,
  VERCEL_CONFIG,
} from "./schema.ts"
import type {
  DbTaskQueue,
  DevServerHttps,
  HamurConfig,
  HamurFutureFlags,
  OpenApiSource,
  PlatformTaskQueue,
  PrerenderConfig,
  RequestLogConfig,
  ResolvedConfig,
  ResolvedCsp,
  SourcemapMode,
  SourcemapSides,
  StorageMount,
  TasksConfig,
  VercelRuntime,
} from "./types.ts"
import type { CONFIG_KEYS } from "./validate.ts"
import type { ModuleDefinition } from "../kit/module.ts"
import type { getRouteRules } from "../server/route-rules.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T
type Flat<T> = Pick<T, keyof T>
type OptionalKeys<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? K : never }[keyof T]
type RequiredKeys<T> = Exclude<keyof T, OptionalKeys<T>>

export type DeclaredOnce = [
  Expect<Equal<keyof NonNullable<HamurConfig["app"]>, keyof typeof APP_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["app"], keyof typeof APP_CONFIG>>,
  Expect<Equal<keyof HamurConfig, (typeof CONFIG_KEYS)[number]>>,
  Expect<Equal<Pick<NonNullable<HamurConfig["app"]>, "trailingSlash">, { trailingSlash?: TrailingSlash }>>,
  Expect<Equal<ResolvedConfig["app"]["trailingSlash"], TrailingSlash>>,
  Expect<Equal<ResolvedConfig["app"]["origin"], string | undefined>>,
  Expect<Equal<keyof NonNullable<HamurConfig["build"]>, keyof typeof BUILD_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["build"], keyof typeof BUILD_CONFIG>>,
  Expect<
    Equal<Pick<NonNullable<HamurConfig["build"]>, "clientBundle">, { clientBundle?: "split" | "single" | "inline" }>
  >,
  Expect<Equal<Pick<NonNullable<HamurConfig["build"]>, "sourcemap">, { sourcemap?: SourcemapMode | SourcemapSides }>>,
  Expect<Equal<Pick<ResolvedConfig["build"], "bytecode">, { bytecode?: boolean | "aot" }>>,
  Expect<Equal<ResolvedConfig["build"]["sri"], "sha256" | "sha384" | "sha512" | false>>,
  Expect<Equal<ResolvedConfig["build"]["worker"], { plugins: BunPlugin[] }>>,
  Expect<Equal<keyof NonNullable<HamurConfig["server"]>, keyof typeof SERVER_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["server"], keyof typeof SERVER_CONFIG>>,
  Expect<Equal<Pick<NonNullable<HamurConfig["server"]>, "logFormat">, { logFormat?: "json" | "pretty" | false }>>,
  Expect<Equal<Pick<ResolvedConfig["server"], "unix">, { unix?: string }>>,
  Expect<Equal<ResolvedConfig["server"]["requestLog"], false | Required<RequestLogConfig>>>,
  Expect<Equal<ResolvedConfig["server"]["csp"], false | ResolvedCsp>>,
  Expect<Equal<keyof NonNullable<HamurConfig["devServer"]>, keyof typeof DEV_SERVER_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["devServer"], keyof typeof DEV_SERVER_CONFIG>>,
  Expect<Equal<NonNullable<HamurConfig["devServer"]>["open"], boolean | string | undefined>>,
  Expect<Equal<ResolvedConfig["devServer"]["open"], false | string>>,
  Expect<Equal<Pick<ResolvedConfig["devServer"], "https">, { https?: boolean | DevServerHttps }>>,
  Expect<Equal<ResolvedConfig["devServer"]["hydrationMismatch"], HydrationMismatchMode>>,
  Expect<Equal<ResolvedConfig["devServer"]["watch"], { poll: number | false }>>,
  Expect<Equal<keyof PrerenderConfig, keyof typeof PRERENDER_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["prerender"], keyof typeof PRERENDER_CONFIG>>,
  Expect<Equal<Pick<PrerenderConfig, "format">, { format?: "directory" | "file" | "preserve" }>>,
  Expect<Equal<ResolvedConfig["prerender"]["workers"], number | "auto">>,
  Expect<Equal<Pick<ResolvedConfig["prerender"], "routes">, Pick<PrerenderConfig, "routes">>>,
  Expect<
    Equal<
      Exclude<keyof NonNullable<HamurConfig["experimental"]>, "islands" | "offlineRetry">,
      keyof typeof EXPERIMENTAL_CONFIG
    >
  >,
  Expect<Equal<NonNullable<NonNullable<HamurConfig["app"]>["offlineRetry"]>, boolean>>,
  Expect<Equal<ResolvedConfig["app"]["offlineRetry"], boolean>>,
  Expect<Equal<ResolvedConfig["app"]["hydrate"], "full" | "islands">>,
  Expect<Equal<keyof ResolvedConfig["experimental"], keyof typeof EXPERIMENTAL_CONFIG>>,
  Expect<Equal<ResolvedConfig["experimental"]["islandLibraries"], IslandLibraryName[]>>,
  Expect<Equal<keyof NonNullable<HamurConfig["react"]>, keyof typeof REACT_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["react"], keyof typeof REACT_CONFIG>>,
  Expect<Equal<Pick<ResolvedConfig["react"], "identifierPrefix">, { identifierPrefix?: string }>>,
  Expect<Equal<keyof NonNullable<HamurConfig["typescript"]>, keyof typeof TYPESCRIPT_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["typescript"], keyof typeof TYPESCRIPT_CONFIG>>,
  Expect<Equal<Pick<ResolvedConfig["typescript"], "tsConfig">, { tsConfig?: Record<string, unknown> }>>,
  Expect<Equal<ResolvedConfig["typescript"]["openapi"], Record<string, OpenApiSource>>>,
  Expect<Equal<keyof NonNullable<HamurConfig["serviceWorker"]>, keyof typeof SERVICE_WORKER_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["serviceWorker"], keyof typeof SERVICE_WORKER_CONFIG>>,
  Expect<Equal<ResolvedConfig["serviceWorker"]["generate"], false | "precache" | "unregister">>,
  Expect<Equal<keyof NonNullable<HamurConfig["skewProtection"]>, keyof typeof SKEW_PROTECTION_CONFIG>>,
  Expect<Equal<ResolvedConfig["skewProtection"]["keep"], number>>,
  Expect<Equal<keyof NonNullable<HamurConfig["audit"]>, keyof typeof AUDIT_CONFIG>>,
  Expect<Equal<ResolvedConfig["audit"]["rules"], string[]>>,
  Expect<Equal<Pick<ResolvedConfig["audit"], "firstLoad">, { firstLoad?: number }>>,
  Expect<Equal<keyof Exclude<HamurConfig["debug"], boolean | undefined>, keyof typeof DEBUG_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["debug"], keyof typeof DEBUG_CONFIG>>,
  Expect<Equal<keyof NonNullable<HamurConfig["node"]>, keyof typeof NODE_CONFIG>>,
  Expect<Equal<ResolvedConfig["node"]["cluster"], number | "auto" | undefined>>,
  Expect<Equal<keyof NonNullable<HamurConfig["vercel"]>, keyof typeof VERCEL_CONFIG>>,
  Expect<Equal<ResolvedConfig["vercel"]["runtime"], VercelRuntime>>,
  Expect<Equal<keyof NonNullable<HamurConfig["netlify"]>, keyof typeof NETLIFY_CONFIG>>,
  Expect<Equal<Pick<ResolvedConfig["netlify"], "edge">, { edge?: boolean }>>,
  Expect<Equal<keyof NonNullable<HamurConfig["cloudflare"]>, keyof typeof CLOUDFLARE_CONFIG>>,
  Expect<Equal<ResolvedConfig["cloudflare"]["websocket"], "durable" | "worker" | undefined>>,
  Expect<Equal<keyof NonNullable<HamurConfig["cloudflarePages"]>, keyof typeof CLOUDFLARE_PAGES_CONFIG>>,
  Expect<Equal<keyof NonNullable<HamurConfig["bunCompile"]>, keyof typeof BUN_COMPILE_CONFIG>>,
  Expect<Equal<Pick<ResolvedConfig["bunCompile"], "target">, { target?: Bun.Build.CompileTarget }>>,
  Expect<Equal<keyof NonNullable<HamurConfig["awsLambda"]>, keyof typeof AWS_LAMBDA_CONFIG>>,
  Expect<Equal<keyof NonNullable<HamurConfig["firebase"]>, keyof typeof FIREBASE_CONFIG>>,
  Expect<Equal<keyof NonNullable<HamurConfig["gitlabPages"]>, keyof typeof GITLAB_PAGES_CONFIG>>,
  Expect<Equal<Pick<ResolvedConfig["node"], keyof ResolvedConfig["node"]>, Partial<ResolvedConfig["node"]>>>,
  Expect<
    Equal<Pick<ResolvedConfig["cloudflare"], keyof ResolvedConfig["cloudflare"]>, Partial<ResolvedConfig["cloudflare"]>>
  >,
  Expect<
    Equal<
      Pick<ResolvedConfig["cloudflarePages"], keyof ResolvedConfig["cloudflarePages"]>,
      Partial<ResolvedConfig["cloudflarePages"]>
    >
  >,
  Expect<
    Equal<Pick<ResolvedConfig["bunCompile"], keyof ResolvedConfig["bunCompile"]>, Partial<ResolvedConfig["bunCompile"]>>
  >,
  Expect<
    Equal<Pick<ResolvedConfig["awsLambda"], keyof ResolvedConfig["awsLambda"]>, Partial<ResolvedConfig["awsLambda"]>>
  >,
  Expect<
    Equal<Pick<ResolvedConfig["firebase"], keyof ResolvedConfig["firebase"]>, Partial<ResolvedConfig["firebase"]>>
  >,
  Expect<
    Equal<
      Pick<ResolvedConfig["gitlabPages"], keyof ResolvedConfig["gitlabPages"]>,
      Partial<ResolvedConfig["gitlabPages"]>
    >
  >,
  Expect<Equal<Pick<ResolvedConfig["vercel"], keyof ResolvedConfig["vercel"]>, Required<ResolvedConfig["vercel"]>>>,
  Expect<
    Equal<
      Pick<ResolvedConfig["netlify"], "functions" | "config">,
      Required<Pick<ResolvedConfig["netlify"], "functions" | "config">>
    >
  >,
  Expect<
    Equal<
      Pick<ResolvedConfig["cloudflare"], "websocket" | "devBindings" | "observability">,
      { websocket?: "durable" | "worker"; devBindings?: boolean; observability?: boolean }
    >
  >,
  Expect<Equal<Pick<ResolvedConfig["bunCompile"], "name">, { name?: string }>>,
  Expect<Equal<Pick<ResolvedConfig["awsLambda"], "streaming">, { streaming?: boolean }>>,
  Expect<Equal<Pick<ResolvedConfig["gitlabPages"], "publicDir">, { publicDir?: boolean }>>,
  Expect<Equal<OptionalKeys<ResolvedConfig>, "redirects">>,
  Expect<Equal<RequiredKeys<HamurConfig>, never>>,
  Expect<Equal<keyof NonNullable<HamurConfig["tasks"]>, keyof typeof TASKS_CONFIG>>,
  Expect<Equal<keyof ResolvedConfig["tasks"], keyof typeof TASKS_CONFIG>>,
  Expect<
    Equal<
      Flat<TasksConfig>,
      { http?: { token: EnvRef<string> }; runOnStart?: TaskName[]; queue?: PlatformTaskQueue | DbTaskQueue }
    >
  >,
  Expect<
    Equal<
      Flat<ResolvedConfig["tasks"]>,
      { http?: { token: EnvRef<string> }; runOnStart: string[]; queue?: PlatformTaskQueue | DbTaskQueue }
    >
  >,
  Expect<Equal<keyof NonNullable<HamurConfig["dir"]>, keyof typeof DIR_CONFIG>>,
  Expect<
    Equal<Flat<NonNullable<HamurConfig["dir"]>>, { pages?: string | string[]; layouts?: string; middleware?: string }>
  >,
  Expect<Equal<Flat<ResolvedConfig["dir"]>, { pages: string[]; layouts: string; middleware: string }>>,
  Expect<Equal<keyof NonNullable<HamurConfig["site"]>, keyof typeof SITE_CONFIG>>,
  Expect<Equal<Flat<NonNullable<HamurConfig["site"]>>, Flat<SiteInput>>>,
  Expect<Equal<Flat<ResolvedConfig["site"]>, Flat<SiteBase>>>,
  Expect<Equal<Exclude<keyof typeof FUTURE_CONFIG, keyof HamurFutureFlags>, never>>,
  Expect<Equal<ResolvedConfig["future"]["compatV5"], boolean>>,
  Expect<Equal<Flat<ResolvedConfig["future"]>, Flat<Required<HamurFutureFlags>>>>,
  Expect<Equal<keyof NonNullable<HamurConfig["markdown"]>, keyof typeof MARKDOWN_CONFIG>>,
  Expect<Equal<Flat<NonNullable<HamurConfig["markdown"]>>, Flat<MarkdownOptions>>>,
  Expect<Equal<Flat<ResolvedConfig["markdown"]>, Flat<MarkdownOptions>>>,
  Expect<
    Equal<
      Pick<HamurConfig, keyof typeof TOP_LEVEL_CONFIG>,
      {
        rootDir?: string
        srcDir?: string
        serverDir?: string
        publicDir?: string
        publicAssets?: Array<{ dir: string; baseURL?: string; maxAge?: number }>
        buildDir?: string
        outputDir?: string
        cacheDir?: string
        ssr?: boolean | "data-only"
        redirects?: string
        ignore?: string[]
        ignorePrefix?: string
        agentRules?: boolean
        storage?: Record<string, StorageMount>
        devStorage?: Record<string, StorageMount>
        scheduledTasks?: Record<string, TaskName | TaskName[]>
        appId?: string
        islands?: boolean
        logLevel?: LogLevel | "silent"
      }
    >
  >,
  Expect<
    Equal<
      Pick<ResolvedConfig, keyof typeof TOP_LEVEL_CONFIG>,
      {
        rootDir: string
        srcDir: string
        serverDir: string
        publicDir: string
        publicAssets: Array<{ dir: string; baseURL?: string; maxAge?: number }>
        buildDir: string
        outputDir: string
        cacheDir: string
        ssr: boolean | "data-only"
        redirects?: string
        ignore: string[]
        ignorePrefix: string
        agentRules: boolean
        storage: Record<string, StorageMount>
        devStorage: Record<string, StorageMount>
        scheduledTasks: Record<string, string | string[]>
        appId: string
        islands: boolean
        logLevel: LogLevel | "silent"
      }
    >
  >,
]

// @ts-expect-error the app section declares no such key
export const misspelled: HamurConfig = { app: { trailingSlah: "always" } }

// @ts-expect-error not a value of app.trailingSlash
export const unknownValue: HamurConfig = { app: { trailingSlash: "sometimes" } }

// @ts-expect-error the build section declares no such key
export const misspelledBuild: HamurConfig = { build: { minfy: false } }

// @ts-expect-error not a value of build.clientBundle
export const unknownBundle: HamurConfig = { build: { clientBundle: "double" } }

// @ts-expect-error the server section declares no such key
export const misspelledServer: HamurConfig = { server: { trustProxi: true } }

// @ts-expect-error not a value of server.logFormat
export const unknownFormat: HamurConfig = { server: { logFormat: "text" } }

// @ts-expect-error the devServer section declares no such key
export const misspelledDevServer: HamurConfig = { devServer: { prot: 3000 } }

// @ts-expect-error not a value of devServer.indicator.position
export const unknownPosition: HamurConfig = { devServer: { indicator: { position: "top-left" } } }

// @ts-expect-error the prerender section declares no such key
export const misspelledPrerender: HamurConfig = { prerender: { crawel: true } }

// @ts-expect-error not a value of prerender.conflict
export const unknownConflict: HamurConfig = { prerender: { conflict: "fail" } }

// @ts-expect-error the experimental section declares no such key
export const misspelledExperimental: HamurConfig = { experimental: { islnds: true } }

// @ts-expect-error the react section declares no such key
export const misspelledReact: HamurConfig = { react: { strictMod: false } }

// @ts-expect-error the typescript section declares no such key
export const misspelledTypescript: HamurConfig = { typescript: { typedPath: false } }

// @ts-expect-error not a value of serviceWorker.generate
export const unknownGenerate: HamurConfig = { serviceWorker: { generate: "workbox" } }

// @ts-expect-error the skewProtection section declares no such key
export const misspelledSkew: HamurConfig = { skewProtection: { kept: 1 } }

// @ts-expect-error the debug section declares no such key
export const misspelledDebug: HamurConfig = { debug: { hook: true } }

// @ts-expect-error not a value of cloudflare.websocket
export const unknownWebsocket: HamurConfig = { cloudflare: { websocket: "pool" } }

// @ts-expect-error the bunCompile section declares no such key
export const misspelledBunCompile: HamurConfig = { bunCompile: { nme: "app" } }

// @ts-expect-error the node section declares no such key
export const misspelledNode: HamurConfig = { node: { requestTimout: 1000 } }

// @ts-expect-error the tasks section declares no such key
export const misspelledTasks: HamurConfig = { tasks: { runOnStrat: [] } }

// @ts-expect-error the dir section declares no such key
export const misspelledDir: HamurConfig = { dir: { page: "routes" } }

// @ts-expect-error the site section declares no such key
export const misspelledSite: HamurConfig = { site: { urll: "https://example.com" } }

// @ts-expect-error not a value of markdown.headingLinks
export const unknownHeadingLinks: HamurConfig = { markdown: { headingLinks: "append" } }

// @ts-expect-error not a value of ssr
export const unknownSsr: HamurConfig = { ssr: "streaming" }

// @ts-expect-error not a value of logLevel
export const unknownLogLevel: HamurConfig = { logLevel: "verbose" }

// A duplicate declaration of an existing key merges only into an interface; a type alias fails as a duplicate identifier.
declare module "./types.ts" {
  interface BuildConfig {
    minify?: boolean
  }
  interface HamurFutureFlags {
    compatV5?: boolean
  }
  interface HamurConfig {
    ssr?: boolean | "data-only"
  }
  interface ResolvedConfig {
    appId: string
  }
}

declare module "hamur" {
  interface HamurModuleRouteRules {
    audit: boolean
  }
}

// @ts-expect-error a rule key neither Hamur nor a module declares
export const misspelledRule: HamurConfig = { routeRules: { "/x": { cach: 1 } } }

export const moduleRule: HamurConfig = { routeRules: { "/admin/**": { audit: true } } }

// @ts-expect-error not the value type the module declares
export const wrongModuleRule: HamurConfig = { routeRules: { "/x": { audit: "yes" } } }

export const ruleKeyRows: ModuleDefinition = {
  routeRuleKeys: {
    audit: {},
    // @ts-expect-error a name HamurModuleRouteRules lacks
    audti: {},
  },
}

export type ModuleRuleRead = Expect<Equal<ReturnType<typeof getRouteRules>["audit"], boolean | undefined>>
