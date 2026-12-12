import { readdir } from "node:fs/promises"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"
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
import type { ResolvedConfig } from "../config/types.ts"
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
import { type RouteRuleTable } from "../shared/route-rules.ts"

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
export function featureHosts(feature: (typeof FEATURES)[number]): string {
  const hosts = PRESETS.filter((preset) => resolveFeatures(preset)[feature] !== "unsupported")
  return hosts
    .filter((preset) => preset.runtime === preset.name || !hosts.some((other) => other.name === preset.runtime))
    .map((preset) => preset.name)
    .join(", ")
}

export const isBuiltIn = (name: string) =>
  Object.hasOwn(ALIASES, name) || PRESETS.some((candidate) => candidate.name === name)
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

export const EVERYWHERE = [...PRESETS.map((preset) => preset.name), VERCEL_EDGE]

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

/** The presets that run `scheduledTasks`. */
export const SCHEDULE_PRESETS = BUILT_IN.filter((preset) => preset.schedule).map((preset) => preset.name)

import type { StorageTraits } from "./check.ts"
export { checkPreset, exportsMetrics, overlayLayers, passwordEntry, passwordHashProblem } from "./check.ts"
