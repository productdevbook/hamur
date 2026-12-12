import { readdir } from "node:fs/promises"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"
import { buildLogger } from "../log/index.ts"
import type { HamurContext } from "../build/context.ts"
import type { PrerenderedPage } from "../build/prerender.ts"
import { ConfigError } from "../config/errors.ts"
import {
  definePreset,
  FEATURES,
  featuresProblem,
  isPresetError,
  PresetError,
  presetProblem,
  serverSourcemapProblem,
  type PresetInput,
} from "./define.ts"
import { doorTable, serverExports } from "../build/functions.ts"
import type { ResolvedConfig, StorageMount } from "../config/types.ts"
import { finalizeAzureFunctions, finalizeAzureSwa } from "./azure-output.ts"
import { bunCompileProblems, finalizeBunCompile } from "./bun-compile-output.ts"
import { finalizeEdgeOnePages } from "./edgeone-output.ts"
import { finalizeStormkit } from "./stormkit-output.ts"
import { finalizeZeabur, finalizeZeaburStatic } from "./zeabur-output.ts"
import { finalizeGithubPages, finalizeGitlabPages } from "./pages-output.ts"
import { finalizeIisHandler, finalizeIisNode } from "./iis-output.ts"
import { finalizeAwsAmplify } from "./aws-amplify-output.ts"
import { finalizeAwsLambda } from "./aws-lambda-output.ts"
import { finalizeCloudRun } from "./cloud-run-output.ts"
import { finalizeHost } from "./host-output.ts"
import { finalizeFirebaseAppHosting } from "./firebase-output.ts"
import { finalizeLambdaEdge } from "./lambda-edge-output.ts"
import {
  cloudflarePagesProblems,
  cloudflareProblems,
  finalizeCloudflare,
  finalizeCloudflarePages,
} from "./cloudflare-output.ts"
import { finalizeNetlify } from "./netlify-output.ts"
import { finalizeNetlifyEdge } from "./netlify-edge-output.ts"
import {
  finalizeVercel,
  functionRules,
  ruleProxyTarget,
  ruleRedirectTarget,
  vercelProblems,
  vercelServerTarget,
  vercelStorageTargets,
} from "./vercel-output.ts"
import { edgeFunctionProblems } from "./edge-checks.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { finalizeStatic } from "./static.ts"
import {
  finalizeCloudflarePagesStatic,
  finalizeCloudflareStatic,
  finalizeNetlifyStatic,
  finalizeVercelStatic,
} from "./static-output.ts"
import { isrBypassToken } from "./vercel-isr.ts"
import { type RouteRuleTable } from "../shared/route-rules.ts"
import { basicAuthProblems, functionRuleIgnored, ipRestrictionProblems, rateLimitIgnored } from "./access-rules.ts"
import { rewriteTarget } from "../shared/url.ts"
import { nodeHandlerProblems } from "./node-handler-routes.ts"
import { logIgnoredSocketOptions, logUnreadSockets, socketRoutes, type SocketRoute } from "./socket-routes.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { dbQueue, platformQueue } from "../build/tasks.ts"
import { moduleInstalled } from "../kit/module.ts"
import { builtInName, driverLabel, isStorageMount, mountLayers } from "../storage/built-in.ts"

const MIB = 1024 * 1024

/** Whether the preset runs a feature. */
export type PresetFeatureLevel = "stable" | "experimental" | "unsupported"

/** A preset field an option can move, given as its value or as a function of the resolved config. */
export type FromConfig<T> = T | ((options: ResolvedConfig) => T)

/** Whether the preset runs each feature; `checkPreset` compares it with what the app uses. */
export interface PresetFeatures {
  /** A server door with `websocket`, and `server.syncedState`. */
  websockets: PresetFeatureLevel
  /** `server.pubsub`. */
  pubsub: PresetFeatureLevel
  /** A streamed answer reaches the client as it is written; buffered where `unsupported`. */
  streaming: PresetFeatureLevel
  /** `server.metrics`. */
  metrics: PresetFeatureLevel
  /** The `hamur` image provider transforms at run time where this is `stable` or `experimental`, at build elsewhere. */
  imageTransforms: PresetFeatureLevel
  /** Private `app/env.ts` entries read from the environment at run time. */
  envSecrets: PresetFeatureLevel
  /** Durable Object classes in `defineServer` `exports`, and sockets held in one. */
  durableObjects: PresetFeatureLevel
  /** The platform image service `provider: "auto"` picks on this preset; absent where there is none. */
  imageService?: "vercel" | "netlify"
}

/** What `hamur deploy` runs in the app root with the user's installed `cli`; `production` and `preview` are its arguments. */
export interface PresetDeploy {
  cli: string
  production: string[]
  preview: string[]
}

/** The server's source maps on a preset: what `build.sourcemap` writes for them when unset, and whether the deployed output can hold them. */
export interface ServerSourcemap {
  default: "none" | "linked"
  ships: boolean
}

/** What the platform takes of the server output; the build warns above `serverBytes`. */
export interface PresetLimits {
  /** The most the platform deploys, in bytes. */
  serverBytes: number
  /** "raw" sums the file sizes, "gzip" the gzip size of each file. */
  measure: "raw" | "gzip"
  /** `true` (the default) counts the `.map` files in the size; `false` where the platform keeps them out of the limit (Cloudflare uploads them apart from the Worker). */
  mapsCounted?: boolean
  /** The platform's page that states the limit. */
  source: string
}

export interface Preset {
  name: string
  /** A host alias: `name` is "node" and `alias` the host; absent on every other preset. */
  alias?: string
  /** What `event.runtime.name` and the runtime tests read; `name` unless the preset runs as another (`cloudflare-pages` runs as `cloudflare`). */
  runtime: string
  serverTarget: "bun" | "node" | "browser"
  /** "process" when timers, caches and logs outlive an answer; "request" for a function that may freeze after it, so logs and spans flush after each request. */
  lifetime: "process" | "request"
  /** "load" runs the plugins at module load (`await handler.ready()`); "request" at the first request. */
  startup: "load" | "request"
  /** True when the entry may end the process: a bad env at start exits 1. */
  ownsProcess: boolean
  /** Module that wraps the app handler for the platform; becomes the server entry's tail. */
  entry: string
  /** Module imported before the app's own, which registers the platform's env for `useRuntimeEnv()`; unset where `process.env` is it. */
  runtimeEnv?: string
  /** Where client assets and public/ go, relative to outputDir. */
  publicDir: string
  /** true: the server serves public files itself. */
  serveStatic: boolean
  prerender?: { crawl: boolean }
  /** A function where an option moves a value (`vercel.runtime`, `awsLambda.streaming`), read through `resolveFeatures`. */
  features: FromConfig<PresetFeatures>
  /** The server's source maps; unset is `{ default: "none", ships: true }`. A function where an option moves it (`vercel.runtime`), read through `resolveServerSourcemap`. */
  serverSourcemap?: FromConfig<ServerSourcemap>
  /** The size the platform takes of `.output/server/` (and of `.output/public/` where `serveStatic` is true); unset where the platform documents none. */
  limits?: PresetLimits
  /** Writes platform files (config JSON, wrangler.json, …) after the build. */
  finalize?(ctx: PresetContext): Promise<void>
  /** Command printed or run by `hamur preview`. */
  preview?: string
  /** The platform command `hamur deploy` runs; unset where the preset has none. */
  deploy?: PresetDeploy
  /** Header that repeats the CDN `Cache-Control` value of cached answers (`netlify-cdn-cache-control` on Netlify). */
  cdnCacheHeader?: string
  /** The header that carries a cached answer's tags to the CDN; unset where no CDN reads one. */
  cdnTagHeader?: string
}

/** What `finalize` receives, the build's `HamurContext` itself with what the build wrote. */
export interface PresetContext extends HamurContext {
  /** Absolute path of `.output/server/index.mjs`. */
  serverEntry: string
  /** Every file below `.output/public/`, relative to it, `/`-separated and sorted. */
  publicFiles: string[]
  /** The pages the prerender wrote, as `prerender:done` lists them. */
  prerendered: PrerenderedPage[]
  /** One entry per distinct `function` route rule setting, its patterns most specific first. */
  functions: PresetFunction[]
}

/** A function a `function` route rule asks for; `hash` is the first 8 hex characters of SHA-256 of the setting's JSON. */
export interface PresetFunction {
  hash: string
  setting: NonNullable<RouteRule["function"]>
  patterns: string[]
}

const DIR = import.meta.dir
/** `{ port, fetch }`: the static preset runs its server only in process, for prerender. */
const FETCH_ENTRY = join(DIR, "fetch.ts")

const WRANGLER_WORKER: PresetDeploy = {
  cli: "wrangler",
  production: ["deploy", "--config", ".output/wrangler.json"],
  preview: ["versions", "upload", "--config", ".output/wrangler.json"],
}
const WRANGLER_PAGES: PresetDeploy = {
  cli: "wrangler",
  production: ["pages", "deploy", ".output/public"],
  preview: ["pages", "deploy", ".output/public", "--branch", "preview"],
}
const VERCEL_DEPLOY: PresetDeploy = {
  cli: "vercel",
  production: ["deploy", "--prebuilt", "--prod"],
  preview: ["deploy", "--prebuilt"],
}
const NETLIFY_DEPLOY: PresetDeploy = {
  cli: "netlify",
  production: ["deploy", "--no-build", "--dir", "dist", "--prod"],
  preview: ["deploy", "--no-build", "--dir", "dist"],
}
const SWA_DEPLOY: PresetDeploy = {
  cli: "swa",
  production: ["deploy", ".output/public", "--api-location", ".output/server", "--env", "production"],
  preview: ["deploy", ".output/public", "--api-location", ".output/server", "--env", "preview"],
}

const LEVEL = { S: "stable", E: "experimental", "-": "unsupported" } as const

/** A row of the features matrix, one of S, E or - per feature in `FEATURES` order. */
function row(cells: string, imageService?: PresetFeatures["imageService"]): PresetFeatures {
  const levels = cells.split(" ") as Array<keyof typeof LEVEL>
  return {
    ...(Object.fromEntries(FEATURES.map((feature, index) => [feature, LEVEL[levels[index]!]])) as Omit<
      PresetFeatures,
      "imageService"
    >),
    ...(imageService ? { imageService } : {}),
  }
}

const BUN = row("S S S S S S -")
// node and cloudflare keep the WebSockets they ran before the matrix, which lists them "-"
const NODE = row("S - S S - S -")
const NODE_HOST = row("- - S S - S -")
// one instance's /metrics counts only its own requests on an autoscaled host
const AUTOSCALED = row("- - S - - S -")
const EMBEDDED = row("- - S - - E -")
const UNVERIFIED = row("- - E - - E -")
const STATIC = row("- - - - - - -")
const VERCEL = (options: ResolvedConfig) =>
  row(options.vercel?.runtime === "edge" ? "- - S - - E -" : "- - S - - S -", "vercel")
const AWS_LAMBDA = (options: ResolvedConfig) => row(options.awsLambda?.streaming ? "- - S - - S -" : "- - - - - S -")

/** What `build.sourcemap` writes for the server where it is unset: maps without sources where something reads them, none where nothing does. */
const SERVER_MAPS_ON: ServerSourcemap = { default: "linked", ships: true }
const SERVER_MAPS_OFF: ServerSourcemap = { default: "none", ships: true }
/** A preset whose deployed output holds no server maps: the platform's copy leaves them out, or no server is deployed. */
const SERVER_MAPS_NONE: ServerSourcemap = { default: "none", ships: false }
/** The Edge Function bundle writes no map; the Node and Bun functions are copied with the maps the build wrote. */
const VERCEL_MAPS = (options: ResolvedConfig): ServerSourcemap =>
  options.vercel?.runtime === "edge" ? SERVER_MAPS_NONE : SERVER_MAPS_OFF

/** A marker of the build's environment that selects a preset; `env` ending in `*` is a prefix, `value` must equal the variable, `also` names a second variable that must be non-empty. */
interface DetectionMarker {
  env: string
  value?: string
  also?: string
  /** The preset whose marker this one is tried before, where the table order differs from the rows' order. */
  before?: string
}

/** A built-in driver of `hamur/storage` a preset runs, and the names besides the preset that share its row (`vercel-edge` runs where `vercel` does). */
interface StorageFact {
  driver: string
  also?: string[]
}

/** One name `checkPreset` runs the storage rule for, with the traits the rule reads. */
export interface StorageTarget {
  name: string
  traits: StorageTraits
}

/** The build options a preset reads, which `checkPreset` warns about on a preset that does not. */
interface PresetReads {
  /** `tasks.queue`. */
  queue?: true
  /** `tasks.queue.binding`. */
  queueBinding?: true
  /** `server.https` and `server.unix`. */
  tls?: true
  /** `server.http2` and `server.http3`. */
  protocols?: true
  /** `node.cluster`. */
  cluster?: true
  /** The WebSocket route options `logIgnoredSocketOptions` names. */
  ignoredSockets?: true
}

/** What `checkPreset`, the password entry and `hamur preview` ask of one preset; every member is optional. */
export interface PresetChecks {
  /** The names the storage rule runs for, where it is more than the preset itself (`vercel` with Edge Functions). */
  storageTargets?: (hamur: HamurContext, preset: Preset) => StorageTarget[]
  /** The target the server is built for where an option moves it (`vercel.runtime`). */
  serverTarget?: (hamur: HamurContext) => Preset["serverTarget"]
  /** Build errors of this preset, after those of the features. */
  problems?: (hamur: HamurContext, preset: Preset) => string[]
  /** The build error for `scheduledTasks` where the preset runs none, instead of the general one. */
  scheduledTasks?: string
  /** Build errors of this preset, after the one for `scheduledTasks`. */
  lateProblems?: (hamur: HamurContext, preset: Preset) => string[]
  /** The build error for `tasks.runOnStart`, instead of the general one. */
  runOnStart?: string
  /** True where `build.bytecode` runs. */
  bytecode?: true
  /** Build errors of this preset, after those of `build.external`. */
  buildProblems?: (hamur: HamurContext, preset: Preset) => string[]
  /** The password backend: `bun` is `Bun.password`, `none` where there is no server; unset follows the server target. */
  password?: "bun" | "none"
  /** How `hamur preview` runs the build in process: the default export of the server entry, its module, or the compiled executable; unset runs `server/index.mjs` as a process. */
  previewRun?: "default" | "namespace" | "executable"
  reads?: PresetReads
}

/** What a built-in preset states of itself beside its `Preset` fields. */
interface PresetFacts {
  /** The markers that select the preset; none where only `preset` or `--preset` chooses it. */
  detect: DetectionMarker[]
  /** The drivers that do not run everywhere and run on this preset. */
  storage: StorageFact[]
  /** Whether the preset runs `scheduledTasks`. */
  schedule: boolean
  checks: PresetChecks
}

export type BuiltInRow = PresetInput & PresetFacts

/** The name a `vercel` build with Edge Functions goes by in the storage lists below; it is no preset. */
export const VERCEL_EDGE = "vercel-edge"

const NO_CHECKS: PresetChecks = {}

const drivers = (...names: string[]): StorageFact[] => names.map((driver) => ({ driver }))

export const BUILT_IN: BuiltInRow[] = [
  {
    name: "bun",
    detect: [],
    storage: drivers("fs", "redis", "sqlite"),
    schedule: true,
    checks: { password: "bun", reads: { tls: true, protocols: true } },
    runtime: "bun",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "bun",
    entry: join(DIR, "bun.ts"),
    publicDir: "public",
    serveStatic: true,
    features: BUN,
    serverSourcemap: SERVER_MAPS_ON,
    preview: "bun .output/server/index.mjs",
  },
  {
    name: "node",
    detect: [],
    storage: drivers("fs", "redis"),
    schedule: true,
    checks: { reads: { tls: true, cluster: true } },
    runtime: "node",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "node.ts"),
    publicDir: "public",
    serveStatic: true,
    features: NODE,
    serverSourcemap: SERVER_MAPS_OFF,
    preview: "node .output/server/index.mjs",
  },
  {
    name: "static",
    detect: [],
    storage: drivers("fs", "redis", "sqlite"),
    schedule: false,
    checks: { password: "none" },
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeStatic,
  },
  {
    name: "vercel",
    detect: [{ env: "VERCEL" }],
    storage: [...drivers("vercel-runtime-cache"), { driver: "vercel-blob", also: [VERCEL_EDGE] }],
    schedule: true,
    checks: {
      storageTargets: vercelStorageTargets,
      serverTarget: vercelServerTarget,
      problems: vercelProblems,
      reads: { queue: true },
    },
    runtime: "vercel",
    lifetime: "request",
    startup: "request",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "vercel.ts"),
    publicDir: "public",
    serveStatic: false,
    features: VERCEL,
    serverSourcemap: VERCEL_MAPS,
    cdnTagHeader: "vercel-cache-tag",
    limits: {
      serverBytes: 250 * MIB,
      measure: "raw",
      mapsCounted: true,
      source: "https://vercel.com/docs/functions/limitations",
    },
    finalize: finalizeVercel,
    deploy: VERCEL_DEPLOY,
    preview: "vercel deploy --prebuilt",
  },
  {
    name: "vercel-static",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeVercelStatic,
    deploy: VERCEL_DEPLOY,
    preview: "vercel deploy --prebuilt",
  },
  {
    name: "netlify",
    detect: [{ env: "NETLIFY" }],
    storage: drivers("netlify-blobs"),
    schedule: true,
    checks: NO_CHECKS,
    runtime: "netlify",
    lifetime: "request",
    startup: "request",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "netlify.ts"),
    runtimeEnv: join(DIR, "netlify-env.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("- - S - - S -", "netlify"),
    serverSourcemap: SERVER_MAPS_OFF,
    cdnCacheHeader: "netlify-cdn-cache-control",
    cdnTagHeader: "netlify-cache-tag",
    finalize: finalizeNetlify,
    deploy: NETLIFY_DEPLOY,
    preview: "netlify dev --dir dist",
  },
  {
    name: "netlify-static",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeNetlifyStatic,
    deploy: NETLIFY_DEPLOY,
    preview: "netlify dev --dir dist",
  },
  {
    name: "netlify-edge",
    detect: [],
    storage: [],
    schedule: false,
    checks: { problems: edgeFunctionProblems },
    runtime: "netlify-edge",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "browser",
    entry: join(DIR, "netlify-edge.ts"),
    runtimeEnv: join(DIR, "netlify-env.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("- - S - - E -", "netlify"),
    serverSourcemap: SERVER_MAPS_NONE,
    limits: {
      serverBytes: 20 * MIB,
      measure: "gzip",
      mapsCounted: true,
      source: "https://docs.netlify.com/build/edge-functions/limits/",
    },
    finalize: finalizeNetlifyEdge,
    deploy: NETLIFY_DEPLOY,
    preview: "netlify dev --dir dist",
  },
  {
    name: "cloudflare",
    detect: [{ env: "WORKERS_CI" }],
    storage: drivers("redis", "cloudflare-kv", "cloudflare-r2", "cloudflare-cache"),
    schedule: true,
    checks: { problems: cloudflareProblems, reads: { queue: true, queueBinding: true, ignoredSockets: true } },
    runtime: "cloudflare",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "browser",
    entry: join(DIR, "cloudflare.ts"),
    runtimeEnv: join(DIR, "cloudflare-env.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("S - S - - S S"),
    serverSourcemap: SERVER_MAPS_ON,
    limits: {
      serverBytes: 64 * MIB,
      measure: "raw",
      mapsCounted: false,
      source: "https://developers.cloudflare.com/workers/platform/limits/",
    },
    finalize: finalizeCloudflare,
    deploy: WRANGLER_WORKER,
    preview: "bunx wrangler dev --config .output/wrangler.json",
  },
  {
    name: "cloudflare-pages",
    detect: [{ env: "CF_PAGES" }],
    storage: drivers("redis", "cloudflare-kv", "cloudflare-r2", "cloudflare-cache"),
    schedule: false,
    checks: {
      scheduledTasks:
        'scheduledTasks is not supported on the "cloudflare-pages" preset: Pages has no cron triggers; use the cloudflare preset',
      lateProblems: cloudflarePagesProblems,
    },
    runtime: "cloudflare",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "browser",
    entry: join(DIR, "cloudflare-pages.ts"),
    runtimeEnv: join(DIR, "cloudflare-env.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("- - S - - S -"),
    serverSourcemap: SERVER_MAPS_OFF,
    finalize: finalizeCloudflarePages,
    deploy: WRANGLER_PAGES,
    preview: "bunx wrangler pages dev .output/public",
  },
  {
    name: "cloudflare-pages-static",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeCloudflarePagesStatic,
    deploy: WRANGLER_PAGES,
    preview: "bunx wrangler pages dev .output/public",
  },
  {
    name: "cloudflare-static",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeCloudflareStatic,
    deploy: WRANGLER_WORKER,
    preview: "bunx wrangler dev --config .output/wrangler.json",
  },
  {
    name: "standard",
    detect: [],
    storage: [],
    schedule: false,
    checks: { previewRun: "default" },
    runtime: "standard",
    lifetime: "process",
    startup: "request",
    ownsProcess: false,
    serverTarget: "browser",
    entry: join(DIR, "standard.ts"),
    publicDir: "public",
    serveStatic: false,
    features: EMBEDDED,
    serverSourcemap: SERVER_MAPS_OFF,
    preview: "hamur preview",
  },
  {
    name: "node-middleware",
    detect: [],
    storage: [],
    schedule: false,
    checks: {
      previewRun: "namespace",
      runOnStart:
        'tasks.runOnStart is not supported on the "node-middleware" preset: the host starts the process; call the task from the host',
    },
    runtime: "node-middleware",
    lifetime: "process",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "node-middleware.ts"),
    publicDir: "public",
    serveStatic: false,
    features: EMBEDDED,
    serverSourcemap: SERVER_MAPS_OFF,
    preview: "hamur preview",
  },
  {
    name: "aws-lambda",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "aws-lambda",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "aws-lambda.ts"),
    publicDir: "public",
    serveStatic: false,
    features: AWS_LAMBDA,
    serverSourcemap: SERVER_MAPS_OFF,
    limits: {
      serverBytes: 250 * MIB,
      measure: "raw",
      mapsCounted: true,
      source: "https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html",
    },
    finalize: finalizeAwsLambda,
  },
  {
    name: "lambda-edge",
    detect: [],
    storage: [],
    schedule: false,
    checks: { problems: edgeFunctionProblems },
    runtime: "lambda-edge",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "browser",
    entry: join(DIR, "lambda-edge.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("- - - - - - -"),
    serverSourcemap: SERVER_MAPS_OFF,
    limits: {
      serverBytes: 50 * MIB,
      measure: "gzip",
      mapsCounted: true,
      source: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cloudfront-limits.html",
    },
    finalize: finalizeLambdaEdge,
  },
  {
    name: "aws-amplify",
    detect: [{ env: "AWS_APP_ID" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "aws-amplify",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "node.ts"),
    publicDir: "public",
    serveStatic: true,
    features: AUTOSCALED,
    serverSourcemap: SERVER_MAPS_OFF,
    limits: {
      serverBytes: 220 * MIB,
      measure: "raw",
      mapsCounted: true,
      source: "https://docs.aws.amazon.com/amplify/hosting/userguide/ssr-deployment-specification.html",
    },
    finalize: finalizeAwsAmplify,
  },
  {
    name: "azure-swa",
    detect: [{ env: "INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "azure",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "azure.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("- - - - - S -"),
    serverSourcemap: SERVER_MAPS_OFF,
    finalize: finalizeAzureSwa,
    deploy: SWA_DEPLOY,
    preview: "npx @azure/static-web-apps-cli start .output/public --api-location .output/server",
  },
  {
    name: "azure-functions",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "azure",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "azure.ts"),
    publicDir: "public",
    serveStatic: false,
    features: row("- - E - - S -"),
    serverSourcemap: SERVER_MAPS_OFF,
    finalize: finalizeAzureFunctions,
    preview: "cd .output/server && func start",
  },
  {
    name: "edgeone-pages",
    detect: [{ env: "EO_PAGES_CI" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "edgeone-pages",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "edgeone.ts"),
    publicDir: "public",
    serveStatic: false,
    features: UNVERIFIED,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeEdgeOnePages,
  },
  {
    name: "zeabur",
    detect: [{ env: "ZEABUR" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "zeabur",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "zeabur.ts"),
    publicDir: "public",
    serveStatic: false,
    features: UNVERIFIED,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeZeabur,
  },
  {
    name: "zeabur-static",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeZeaburStatic,
    preview: "npx serve .zeabur/output/static",
  },
  {
    name: "stormkit",
    detect: [{ env: "STORMKIT" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "stormkit",
    lifetime: "request",
    startup: "request",
    ownsProcess: false,
    serverTarget: "node",
    entry: join(DIR, "stormkit.ts"),
    publicDir: "public",
    serveStatic: false,
    features: UNVERIFIED,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeStormkit,
  },
  {
    name: "zephyr",
    detect: [{ env: "ZEPHYR_*" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "zephyr",
    lifetime: "process",
    startup: "request",
    ownsProcess: false,
    serverTarget: "browser",
    entry: join(DIR, "standard.ts"),
    publicDir: "public",
    serveStatic: false,
    features: UNVERIFIED,
    serverSourcemap: SERVER_MAPS_OFF,
  },
  {
    name: "firebase-app-hosting",
    detect: [{ env: "FIREBASE_APP_HOSTING", before: "edgeone-pages" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "node",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "node.ts"),
    publicDir: "public",
    serveStatic: true,
    features: AUTOSCALED,
    serverSourcemap: SERVER_MAPS_OFF,
    finalize: finalizeFirebaseAppHosting,
    preview: "hamur preview",
  },
  {
    name: "iis-node",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "node",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "node.ts"),
    publicDir: "public",
    serveStatic: true,
    features: NODE_HOST,
    serverSourcemap: SERVER_MAPS_OFF,
    finalize: finalizeIisNode,
    preview: "hamur preview",
  },
  {
    name: "iis-handler",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "node",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "node",
    entry: join(DIR, "node.ts"),
    publicDir: "public",
    serveStatic: true,
    features: NODE_HOST,
    serverSourcemap: SERVER_MAPS_OFF,
    finalize: finalizeIisHandler,
    preview: "hamur preview",
  },
  {
    name: "github-pages",
    detect: [{ env: "GITHUB_PAGES", also: "GITHUB_ACTIONS" }],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeGithubPages,
  },
  {
    name: "gitlab-pages",
    detect: [],
    storage: [],
    schedule: false,
    checks: NO_CHECKS,
    runtime: "static",
    lifetime: "process",
    startup: "load",
    ownsProcess: false,
    serverTarget: "bun",
    entry: FETCH_ENTRY,
    publicDir: "public",
    serveStatic: false,
    prerender: { crawl: true },
    features: STATIC,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeGitlabPages,
  },
  {
    name: "bun-compile",
    detect: [],
    storage: [],
    schedule: false,
    checks: {
      password: "bun",
      reads: { tls: true, protocols: true },
      bytecode: true,
      buildProblems: bunCompileProblems,
      previewRun: "executable",
    },
    runtime: "bun",
    lifetime: "process",
    startup: "load",
    ownsProcess: true,
    serverTarget: "bun",
    entry: join(DIR, "bun-compile.ts"),
    publicDir: "public",
    serveStatic: true,
    features: BUN,
    serverSourcemap: SERVER_MAPS_NONE,
    finalize: finalizeBunCompile,
    preview: ".output/app",
  },
]

/** The built-in presets, each checked by `definePreset` as a third-party one is. */
/** What a built-in preset states for `checkPreset`, the password entry and `hamur preview`; empty for a name no row has. */
export const checksOf = (name: string): PresetChecks => BUILT_IN.find((row) => row.name === name)?.checks ?? NO_CHECKS

export const PRESETS: Preset[] = BUILT_IN.map(({ detect, storage, schedule, checks, ...preset }) =>
  definePreset(preset),
)

/** A marker with the preset it selects. */
interface DetectionRow extends DetectionMarker {
  preset: string
}

/** The host aliases of `node` and what the build logs for each. */
const ALIASES: Record<
  string,
  Pick<Preset, "finalize"> & Partial<Pick<Preset, "features">> & { detect: DetectionMarker[] }
> = {
  render: { detect: [{ env: "RENDER" }], finalize: finalizeHost("render") },
  koyeb: { detect: [{ env: "KOYEB_APP_NAME" }], finalize: finalizeHost("koyeb") },
  heroku: {
    detect: [{ env: "DYNO" }],
    finalize: finalizeHost("heroku", "Add to Procfile: web: node .output/server/index.mjs"),
  },
  cleavr: { detect: [{ env: "CLEAVR" }], finalize: finalizeHost("cleavr") },
  flightcontrol: { detect: [{ env: "FLIGHTCONTROL" }], finalize: finalizeHost("flightcontrol") },
  upsun: { detect: [{ env: "PLATFORM_APPLICATION_NAME" }], finalize: finalizeHost("upsun") },
  zerops: { detect: [{ env: "ZEROPS_PROJECT_ID" }], finalize: finalizeHost("zerops") },
  alwaysdata: { detect: [{ env: "ALWAYSDATA_HTTPD_PORT" }], finalize: finalizeHost("alwaysdata") },
  digitalocean: { detect: [{ env: "APP_PLATFORM" }], finalize: finalizeHost("digitalocean") },
  "cloud-run": { detect: [{ env: "K_SERVICE" }], finalize: finalizeCloudRun, features: row("S - S - - S -") },
}

/** The one table that picks a preset from the build's environment; the first row that matches wins, platform presets before host aliases. */
export const DETECTION: DetectionRow[] = [
  ...BUILT_IN.flatMap((preset) => preset.detect.map((marker) => ({ ...marker, preset: preset.name }))),
  ...Object.entries(ALIASES).flatMap(([name, alias]) => alias.detect.map((marker) => ({ ...marker, preset: name }))),
].flatMap((row, _, rows) => {
  if (row.before) return []
  return [...rows.filter(({ before }) => before === row.preset).map(({ before, ...moved }) => moved), row]
})

function matches(row: DetectionRow, env: Record<string, string | undefined>): boolean {
  if (row.also && !env[row.also]) return false
  if (row.env.endsWith("*")) {
    const prefix = row.env.slice(0, -1)
    return Object.entries(env).some(([key, value]) => key.startsWith(prefix) && !!value)
  }
  return row.value === undefined ? !!env[row.env] : env[row.env] === row.value
}

/** The names of the host aliases of `node`. */
export const HOST_ALIASES: string[] = Object.keys(ALIASES)

/** The target the server is built for; `vercel.runtime: "bun"` builds the vercel preset for `bun`, `"edge"` for `browser`. */
export function serverTargetOf(options: Pick<ResolvedConfig, "preset" | "vercel">): Preset["serverTarget"] {
  if (options.preset !== "vercel") return getPreset(options.preset).serverTarget
  return options.vercel?.runtime === "bun"
    ? "bun"
    : options.vercel?.runtime === "edge"
      ? "browser"
      : getPreset(options.preset).serverTarget
}

const VERCEL_EDGE_LIMITS = {
  name: "vercel (Edge Function, Hobby plan)",
  limits: {
    serverBytes: 1 * MIB,
    measure: "gzip",
    mapsCounted: true,
    source: "https://vercel.com/docs/functions/runtimes/edge",
  },
} as const satisfies Pick<Preset, "name" | "limits">

/** The name and size limit the build measures the server output against; `vercel.runtime: "edge"` is an Edge Function, which takes far less than the Node and Bun function the preset states. */
export function outputLimitOf(options: Pick<ResolvedConfig, "preset" | "vercel">): Pick<Preset, "name" | "limits"> {
  const preset = getPreset(options.preset)
  if (options.preset === "vercel" && options.vercel?.runtime === "edge") return VERCEL_EDGE_LIMITS
  return { name: preset.name, limits: preset.limits }
}

/** The module that wraps the app handler; `vercel.runtime: "bun"` calls `Bun.serve` at load, `"edge"` exports an Edge Function. */
export function entryOf(options: Pick<ResolvedConfig, "preset" | "vercel">): string {
  if (options.preset !== "vercel") return getPreset(options.preset).entry
  return options.vercel?.runtime === "bun"
    ? join(DIR, "vercel-bun.ts")
    : options.vercel?.runtime === "edge"
      ? join(DIR, "vercel-edge.ts")
      : getPreset(options.preset).entry
}

/** Whether some route rule runs its paths in an Edge Function (`function: { runtime: "edge" }`). */
export function hasEdgeRule(routeRules: RouteRuleTable | undefined): boolean {
  return Object.values(routeRules ?? {}).some((value) =>
    (Array.isArray(value) ? value : [value]).some((rule) => rule.function?.runtime === "edge"),
  )
}

/** `event.runtime.name` of a preset: its `runtime`; a name no preset has is its own. */
export const runtimeName = (preset: string): string => findPreset(preset)?.runtime ?? preset

/** Whether a list of preset names covers `preset`: a variant whose `runtime` is `static` or `bun` runs where that base preset does. */
export function runsOn(presets: string[], preset: string): boolean {
  const runtime = runtimeName(preset)
  return presets.includes(preset) || ((runtime === "static" || runtime === "bun") && presets.includes(runtime))
}

/** The presets `loadPreset` loaded from a path or a package, by `name`. */
const LOADED = new Map<string, { preset: Preset; spec: string }>()

/** The path or package a loaded preset `name` came from, as the config or `--preset` gave it; `undefined` for a built-in one. */
export const presetSource = (name: string): string | undefined => LOADED.get(name)?.spec

/** The preset or host alias `name`, a built-in one or one `loadPreset` loaded; `undefined` for any other name. */
export function findPreset(name: string): Preset | undefined {
  if (Object.hasOwn(ALIASES, name)) {
    const { finalize, features } = ALIASES[name]!
    return { ...findPreset("node")!, alias: name, ...(finalize ? { finalize } : {}), ...(features ? { features } : {}) }
  }
  return PRESETS.find((candidate) => candidate.name === name) ?? LOADED.get(name)?.preset
}

export function getPreset(name: string): Preset {
  const preset = findPreset(name)
  if (!preset)
    throw new Error(
      `Unknown preset "${name}". Known: ${[...PRESETS.map((candidate) => candidate.name), ...Object.keys(ALIASES)].join(", ")}`,
    )
  return preset
}

const NO_CONFIG = {} as ResolvedConfig

/** `preset.features` evaluated for `options`; a function's result is checked as `definePreset` checks an object. */
export function resolveFeatures(preset: Preset, options: ResolvedConfig = NO_CONFIG): PresetFeatures {
  if (typeof preset.features !== "function") return preset.features
  const features = preset.features(options)
  const problem = featuresProblem(features)
  if (problem) throw new PresetError("HAMUR_E2001", problem, preset.name)
  return features
}

/** `preset.serverSourcemap` evaluated for `options`. */
export function resolveServerSourcemap(preset: Preset, options: ResolvedConfig = NO_CONFIG): ServerSourcemap {
  const value = preset.serverSourcemap ?? SERVER_MAPS_OFF
  if (typeof value !== "function") return value
  const resolved = value(options)
  const problem = serverSourcemapProblem(resolved)
  if (problem) throw new PresetError("HAMUR_E2001", problem, preset.name)
  return resolved
}

/** The built-in presets that run `feature`, without a variant whose `runtime` is another of them (`bun-compile` beside `bun`). */
function featureHosts(feature: (typeof FEATURES)[number]): string {
  const hosts = PRESETS.filter((preset) => resolveFeatures(preset)[feature] !== "unsupported")
  return hosts
    .filter((preset) => preset.runtime === preset.name || !hosts.some((other) => other.name === preset.runtime))
    .map((preset) => preset.name)
    .join(", ")
}

const isBuiltIn = (name: string) => Object.hasOwn(ALIASES, name) || PRESETS.some((candidate) => candidate.name === name)
const PACKAGE_NAME = /^(?:@[a-z0-9][\w.~-]*\/)?[a-z0-9][\w.~-]*(?:\/[\w.~/-]+)?$/i

/**
 * `preset` as the config or `--preset` gives it. A built-in name is returned as is; a relative or absolute path
 * (from `rootDir`) or a package that resolves from `rootDir` is imported, its default export checked and kept, and its
 * `name` returned. Any other name is returned as is, for the build's `Unknown preset` error.
 */
export async function loadPreset(spec: string, rootDir: string): Promise<string> {
  if (typeof spec !== "string" || isBuiltIn(spec)) return spec
  const path = spec.startsWith("./") || spec.startsWith("../") || isAbsolute(spec)
  let file: string
  if (path) file = resolve(rootDir, spec)
  else {
    if (!PACKAGE_NAME.test(spec)) return spec
    try {
      file = Bun.resolveSync(spec, rootDir)
    } catch {
      return spec
    }
  }
  let mod: { default?: unknown }
  try {
    mod = await import(pathToFileURL(file).href)
  } catch (error) {
    if (isPresetError(error)) throw new ConfigError("HAMUR_E2001", `Preset ${JSON.stringify(spec)} ${error.problem}`)
    throw new ConfigError(
      "HAMUR_E2002",
      `Preset ${JSON.stringify(spec)} failed to load: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
  const problem = presetProblem(mod.default)
  if (problem) throw new ConfigError("HAMUR_E2001", `Preset ${JSON.stringify(spec)} ${problem}`)
  const preset = definePreset(mod.default as PresetInput)
  if (isBuiltIn(preset.name))
    throw new ConfigError(
      "HAMUR_E2003",
      `Preset ${JSON.stringify(spec)} is named ${JSON.stringify(preset.name)}, which a built-in preset has; give it another name`,
    )
  LOADED.set(preset.name, { preset, spec })
  return preset.name
}

/** `hamur` with what the build wrote, for `finalize`; the same object, so the kit state and hooks keyed on it still find it. */
export async function presetContext(hamur: HamurContext, prerendered: PrerenderedPage[]): Promise<PresetContext> {
  const publicDir = join(hamur.options.outputDir, "public")
  const entries = await readdir(publicDir, { recursive: true, withFileTypes: true })
  const publicFiles = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort()
  return Object.assign(hamur, {
    serverEntry: join(hamur.options.outputDir, "server", "index.mjs"),
    publicFiles,
    prerendered,
    functions: functionRules(hamur).groups,
  })
}

/** After `--preset` and the config: `HAMUR_PRESET`, then the first row of `DETECTION` that matches, else `bun`. */
export function selectPreset(env: Record<string, string | undefined>): string {
  if (env.HAMUR_PRESET) return env.HAMUR_PRESET
  return DETECTION.find((row) => matches(row, env))?.preset ?? "bun"
}

/** What `hamur generate` builds for a selected preset: its `<name>-static` variant, else the preset itself when it prerenders, else `static`. */
export function generatePreset(selected: string): string {
  const variant = PRESETS.find((candidate) => candidate.name === `${selected}-static`)
  if (variant) return variant.name
  return findPreset(selected)?.prerender ? selected : "static"
}

const EVERYWHERE = [...PRESETS.map((preset) => preset.name), VERCEL_EDGE]

/** The built-in storage drivers that run on every preset. */
const EVERYWHERE_DRIVERS = ["memory", "s3", "azure-blob", "planetscale", "overlay", "null", "github", "http"]

/** The names whose row lists `driver`; `static`, which has no server, comes last. */
function storageHosts(driver: string): string[] {
  return BUILT_IN.flatMap((preset) =>
    preset.storage.filter((fact) => fact.driver === driver).flatMap((fact) => [preset.name, ...(fact.also ?? [])]),
  ).sort((a, b) => Number(a === "static") - Number(b === "static"))
}

/** The built-in storage drivers and the presets their `hamur/storage` functions list; where each runs is `STORAGE_TRAITS`. */
export const STORAGE_PRESETS: Record<string, string[]> = {
  ...Object.fromEntries(EVERYWHERE_DRIVERS.map((driver) => [driver, EVERYWHERE])),
  ...Object.fromEntries(
    [...new Set(BUILT_IN.flatMap((preset) => preset.storage.map((fact) => fact.driver)))].map((driver) => [
      driver,
      storageHosts(driver),
    ]),
  ),
}

/** What the storage rule reads of the preset, with `serverTarget` as the build resolves it. */
type StorageTraits = Pick<Preset, "lifetime" | "serverTarget" | "runtime">

const onCloudflare = (preset: StorageTraits) => preset.runtime === "cloudflare"

/**
 * Where each driver of `STORAGE_PRESETS` that does not run everywhere runs.
 * `redis` needs a socket, which a browser-target bundle has only on Cloudflare (`standard` and `zephyr` have lifetime "process").
 */
const STORAGE_TRAITS: Record<string, (preset: StorageTraits) => boolean> = {
  fs: (preset) => preset.lifetime === "process" && (preset.serverTarget === "bun" || preset.serverTarget === "node"),
  sqlite: (preset) => preset.serverTarget === "bun",
  redis: (preset) =>
    (preset.lifetime === "process" && preset.serverTarget !== "browser") ||
    preset.serverTarget === "bun" ||
    onCloudflare(preset),
  "cloudflare-kv": onCloudflare,
  "cloudflare-r2": onCloudflare,
  "cloudflare-cache": onCloudflare,
  "netlify-blobs": (preset) => preset.runtime === "netlify",
  "vercel-blob": (preset) => preset.runtime === "vercel",
  "vercel-runtime-cache": (preset) => preset.runtime === "vercel" && preset.serverTarget !== "browser",
}

/** Whether `mount` runs on a preset with `traits` named `target`; a built-in driver runs where its trait says, any other where its `presets` say. */
function storageRuns(mount: StorageMount, traits: StorageTraits, target: string): boolean {
  const name = builtInName(mount)
  if (name !== undefined && STORAGE_PRESETS[name] === EVERYWHERE) return true
  if (name !== undefined && Object.hasOwn(STORAGE_TRAITS, name)) return STORAGE_TRAITS[name]!(traits)
  return runsOn([...mount.presets], target)
}

/** The layers of an `overlay` mount at any depth, each with the label the build errors name it by (`layer 2`, then `layer 2.1` below it); a layer that is not a mount is left to the config check. */
export function overlayLayers(mount: StorageMount, label = ""): Array<StorageMount & { label: string }> {
  return mountLayers(mount).flatMap((layer, index) => {
    if (!isStorageMount(layer)) return []
    const named = { ...layer, label: label ? `${label}.${index + 1}` : `layer ${index + 1}` }
    return [named, ...overlayLayers(named, named.label)]
  })
}

/** The presets that run `scheduledTasks`. */
export const SCHEDULE_PRESETS = BUILT_IN.filter((preset) => preset.schedule).map((preset) => preset.name)

const PASSWORD = join(DIR, "../server/password")

/** The build error for `argon2id` on a preset other than bun. */
export function passwordHashProblem(algorithm: string, preset: string): string | undefined {
  if (algorithm !== "argon2id" || checksOf(preset).password === "bun") return undefined
  return `server.passwordHash.algorithm "argon2id" runs on the bun preset only (Bun.password); this build is for ${JSON.stringify(preset)}`
}

/**
 * Server entry lines that hand `server.passwordHash` and the preset's module to the password helpers: Bun.password
 * beside `deriveBits` on bun, the Hamur-written PBKDF2 on browser targets (workerd refuses more than 100 000 iterations),
 * `deriveBits` elsewhere, and none on `static`, which has no server.
 */
export function passwordEntry(options: Pick<ResolvedConfig, "preset" | "server" | "vercel">): string[] {
  const { algorithm, iterations } = options.server.passwordHash
  const problem = passwordHashProblem(algorithm, options.preset)
  if (problem) throw new Error(problem)
  const preset = getPreset(options.preset)
  const { password } = checksOf(preset.name)
  const module =
    password === "none"
      ? undefined
      : password === "bun"
        ? "bun.ts"
        : serverTargetOf(options) === "browser"
          ? "pbkdf2.ts"
          : "subtle.ts"
  const configure = `configurePasswordHash(${JSON.stringify({ algorithm, iterations })}, ${module ? "passwordBackend" : "undefined"});`
  return [
    `import { configurePasswordHash } from ${JSON.stringify(join(PASSWORD, "index.ts"))};`,
    ...(module ? [`import passwordBackend from ${JSON.stringify(join(PASSWORD, module))};`] : []),
    configure,
  ]
}

/** A preset whose process lives for one request keeps `server.metrics` when `otlp` is set, to export each request's delta. */
export function exportsMetrics(metrics: ResolvedConfig["server"]["metrics"], preset: Preset): boolean {
  return metrics !== false && typeof metrics.otlp === "object" && preset.lifetime === "request"
}

/** The features an error stops the build for when the preset does not run them; the others only warn. */
const REQUIRED_FEATURES = new Set<keyof PresetFeatures>(["websockets", "pubsub", "durableObjects", "imageTransforms"])

/**
 * One line per feature the app uses that the preset runs as `unsupported` or `experimental`. `streaming` and
 * `imageTransforms` are not read: the build learns of `createEventStream` only while it bundles, and `@hamur/image`
 * transforms at run time only where the trait allows it.
 */
function featureLines(
  hamur: HamurContext,
  preset: Preset,
  sockets: SocketRoute[],
): { errors: string[]; warnings: string[] } {
  const features = resolveFeatures(preset, hamur.options)
  const errors: string[] = []
  const warnings: string[] = []
  const name = preset.name
  const report = (feature: keyof PresetFeatures, unsupported: string, experimental?: string) => {
    const level = features[feature]
    if (level === "unsupported") (REQUIRED_FEATURES.has(feature) ? errors : warnings).push(unsupported)
    else if (level === "experimental" && experimental) warnings.push(experimental)
  }
  const { server, serverDir } = hamur.options
  for (const { label } of sockets)
    report(
      "websockets",
      `WebSockets are not supported by the ${name} preset (${label})`,
      `WebSockets are experimental on the ${name} preset (${label})`,
    )
  if (server?.syncedState)
    report(
      "websockets",
      `server.syncedState needs WebSockets, which the "${name}" preset cannot run (it runs on: ${featureHosts("websockets")})`,
      `server.syncedState needs WebSockets, which are experimental on the ${name} preset`,
    )
  if (serverDir !== undefined && server?.pubsub)
    report(
      "pubsub",
      `server.pubsub needs Bun.redis, which the "${name}" preset cannot run (it runs on: ${featureHosts("pubsub")})`,
      `server.pubsub is experimental on the ${name} preset`,
    )
  if (serverDir !== undefined) {
    for (const entry of serverExports(doorTable(hamur))) {
      if (!entry.durable) continue
      const shown = JSON.stringify(entry.name)
      report(
        "durableObjects",
        `defineServer exports ${shown} is a Durable Object, which the "${name}" preset cannot run (it runs on: ${featureHosts("durableObjects")})`,
        `defineServer exports ${shown} is a Durable Object, which is experimental on the ${name} preset`,
      )
    }
  }
  const heldSockets =
    preset.runtime === "cloudflare" &&
    hamur.options.cloudflare?.websocket !== "worker" &&
    features.websockets !== "unsupported" &&
    (sockets.length > 0 || Boolean(server?.syncedState))
  if (heldSockets)
    report(
      "durableObjects",
      `cloudflare.websocket "durable" needs Durable Objects, which the "${name}" preset cannot run; set cloudflare.websocket: "worker"`,
      `cloudflare.websocket "durable" needs Durable Objects, which are experimental on the ${name} preset`,
    )
  if (server?.metrics && !exportsMetrics(server.metrics, preset))
    report(
      "metrics",
      `server.metrics is ignored on the ${name} preset: each request may run in another instance; use the platform's analytics`,
      `server.metrics is experimental on the ${name} preset`,
    )
  if (hamur.env?.declarations.some((declaration) => !declaration.public && !declaration.static))
    report("envSecrets", `private env variables need a run-time environment; the ${name} preset has none`)
  return { errors, warnings }
}

/** The presets whose instances share no memory. */
const SHARED_STORAGE_RUNTIMES = ["vercel", "netlify", "cloudflare"]

/** `tasks.queue: { driver: "db" }` needs a server process of bun or node and `@hamur/db`. */
function dbQueueProblems(hamur: HamurContext, preset: Preset): string[] {
  if (!dbQueue(hamur)) return []
  const problems: string[] = []
  if (!(preset.lifetime === "process" && (preset.runtime === "bun" || preset.runtime === "node")))
    problems.push(
      `tasks.queue.driver "db" runs on the bun and node presets (got ${JSON.stringify(preset.name)}); use tasks.queue: { name } there`,
    )
  if (!moduleInstalled(hamur, "db")) problems.push('tasks.queue.driver "db" needs @hamur/db in modules')
  return problems
}

/** Every storage mount and WebSocket route the preset cannot run, and every refused redirect or proxy rule, as one build error naming them. */
export async function checkPreset(hamur: HamurContext, preset: Preset): Promise<void> {
  const problems: string[] = []
  const checks = checksOf(preset.name)
  const serverTarget = checks.serverTarget?.(hamur) ?? preset.serverTarget
  const targets = checks.storageTargets?.(hamur, preset) ?? [
    {
      name: preset.name,
      traits: { lifetime: preset.lifetime, runtime: preset.runtime, serverTarget: preset.serverTarget },
    },
  ]
  for (const [name, mount] of Object.entries(hamur.options.storage)) {
    for (const part of [{ ...mount, label: "" }, ...overlayLayers(mount)]) {
      for (const { name: target, traits } of targets) {
        if (!storageRuns(part, traits, target)) {
          problems.push(
            `Storage mount "${name}"${part.label ? ` ${part.label}` : ""} uses the "${driverLabel(part, hamur.options.rootDir)}" driver, which the "${target}" preset cannot run (it runs on: ${part.presets.join(", ")})`,
          )
        }
      }
    }
  }
  for (const [pattern, rule] of Object.entries(hamur.routeRules ?? {}).flatMap(([key, value]) =>
    (Array.isArray(value) ? value : [value]).map((one): [string, RouteRule] => [key, one]),
  )) {
    const to = typeof rule.redirect === "string" ? rule.redirect : rule.redirect ? rule.redirect.to : undefined
    if (to !== undefined) {
      try {
        ruleRedirectTarget(String(to))
      } catch (error) {
        problems.push(`Route rule "${pattern}" redirect: ${(error as Error).message}`)
      }
    }
    if (typeof rule.rewrite === "string") {
      try {
        rewriteTarget(rule.rewrite)
      } catch (error) {
        problems.push(`Route rule "${pattern}" rewrite: ${(error as Error).message}`)
      }
    }
    if (rule.proxy === undefined) continue
    try {
      ruleProxyTarget(String(rule.proxy))
    } catch (error) {
      problems.push(`Route rule "${pattern}" proxy: ${(error as Error).message}`)
    }
  }
  problems.push(...ipRestrictionProblems(hamur, preset.name))
  problems.push(...basicAuthProblems(hamur, preset.name))
  problems.push(...nodeHandlerProblems(hamur, preset.name, serverTarget))
  const sockets = socketRoutes(hamur)
  const features = featureLines(hamur, preset, sockets)
  problems.push(...features.errors)
  problems.push(...(checks.problems?.(hamur, preset) ?? []))
  if (Object.keys(hamur.options.scheduledTasks).length && !runsOn(SCHEDULE_PRESETS, preset.name)) {
    problems.push(
      checks.scheduledTasks ??
        `scheduledTasks is not supported on the "${preset.name}" preset (it runs on: ${SCHEDULE_PRESETS.join(", ")})`,
    )
  }
  problems.push(...(checks.lateProblems?.(hamur, preset) ?? []))
  // the same test as runOnStartLines, which writes the tasks into the server entry only for such a preset
  if (hamur.options.tasks.runOnStart.length && !(preset.lifetime === "process" && preset.startup === "load")) {
    if (checks.runOnStart) {
      problems.push(checks.runOnStart)
    } else if (preset.runtime === "cloudflare") {
      problems.push(
        `tasks.runOnStart is not supported on the "${preset.name}" preset: a worker has no server start; after deploy, run the task through tasks.http (POST /_hamur/tasks/<name>)`,
      )
    } else if (isBuiltIn(preset.name)) {
      problems.push(
        `tasks.runOnStart is not supported on the "${preset.name}" preset: a function has no server start; run the task from the deploy step with hamur task run --prod`,
      )
    } else {
      problems.push(
        `tasks.runOnStart is not supported on the "${preset.name}" preset: it runs only with lifetime "process" and startup "load" (this preset has lifetime ${JSON.stringify(preset.lifetime)}, startup ${JSON.stringify(preset.startup)}); run the task from the deploy step with hamur task run --prod`,
      )
    }
  }
  if (hamur.options.build?.bytecode && !checks.bytecode)
    problems.push(
      "build.bytecode needs the bun-compile preset: Bun writes ESM bytecode only into a compiled executable",
    )
  if (serverTarget === "browser") {
    for (const name of hamur.options.build?.external ?? []) {
      if (!/^(node|cloudflare):/.test(name))
        problems.push(
          `build.external ${JSON.stringify(name)} cannot run on the ${preset.name} preset: it has no node_modules`,
        )
    }
  }
  problems.push(...(checks.buildProblems?.(hamur, preset) ?? []))
  const maintenance = hamur.options.server?.maintenance
  if (maintenance && preset.runtime === "static")
    problems.push("server.maintenance needs a server; the static preset serves files only")
  else if (maintenance && SHARED_STORAGE_RUNTIMES.includes(preset.runtime)) {
    const mount = hamur.options.storage[maintenance.storage]
    if (!mount || builtInName(mount) === "memory")
      problems.push(
        `server.maintenance needs a shared storage mount on the ${preset.name} preset; storage ${JSON.stringify(maintenance.storage)} is in memory there; set storage.${maintenance.storage} or server.maintenance.storage`,
      )
  }

  problems.push(...dbQueueProblems(hamur, preset))
  const password = passwordHashProblem(hamur.options.server?.passwordHash?.algorithm ?? "pbkdf2-sha256", preset.name)
  if (password) problems.push(password)
  if (problems.length) throw new Error(problems.join("\n"))
  isrBypassToken(hamur)
  rateLimitIgnored(hamur, preset.name)
  functionRuleIgnored(hamur, preset.name)
  const queue = platformQueue(hamur)
  if (queue && !checks.reads?.queue)
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2076", "tasks.queue is used on the cloudflare and vercel presets only"),
    )
  if (queue?.binding !== undefined && checks.reads?.queue && !checks.reads.queueBinding)
    buildLogger("hamur").warn(diagnostic("HAMUR_W2076", "tasks.queue.binding is read on the cloudflare preset only"))
  for (const [host, credentials] of Object.entries(hamur.options.server?.cdnPurge ?? {})) {
    if (credentials === undefined) continue
    if (host !== runtimeName(preset.name))
      buildLogger("hamur").warn(diagnostic("HAMUR_W2077", `server.cdnPurge.${host} is read by the ${host} preset only`))
    else if (typeof (credentials as { token?: unknown }).token === "string") {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2078",
          `server.cdnPurge.${host}.token is a literal string, which the build writes into the server output; use env("NAME") to read it at server start`,
        ),
      )
    }
  }
  if (hamur.options.serverDir !== undefined) {
    logUnreadSockets(sockets)
    if (checks.reads?.ignoredSockets) logIgnoredSocketOptions(sockets)
  }
  for (const warning of features.warnings) buildLogger("hamur").warn(diagnostic("HAMUR_W2079", warning))
  for (const key of ["https", "unix"] as const) {
    if (hamur.options.server?.[key] !== undefined && !checks.reads?.tls)
      buildLogger("hamur").warn(diagnostic("HAMUR_W2080", `server.${key} is read by the bun and node presets only`))
  }
  const server = hamur.options.server
  const readsProtocols = checks.reads?.protocols === true
  for (const key of ["http2", "http3"] as const) {
    if (server?.[key] !== undefined && !readsProtocols)
      buildLogger("hamur").warn(diagnostic("HAMUR_W2080", `server.${key} is read by the bun preset only`))
  }
  if (
    readsProtocols &&
    server?.http3 === true &&
    server.https === undefined &&
    !(process.env.HAMUR_SSL_KEY && process.env.HAMUR_SSL_CERT)
  )
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W2083",
        "server.http3 needs TLS and server.https is not set; the server starts only with HAMUR_SSL_KEY and HAMUR_SSL_CERT set",
      ),
    )
  if (hamur.options.node?.cluster !== undefined) {
    if (checks.reads?.cluster)
      buildLogger("hamur").info("node.cluster: memory storage and in-process caches are per worker")
    else buildLogger("hamur").warn(diagnostic("HAMUR_W2080", "node.cluster is read by the node preset only"))
  }
}
