import type { HamurContext } from "../build/context.ts"
import type { PrerenderedPage } from "../build/prerender.ts"
import type { ResolvedConfig } from "../config/types.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import type { StorageTraits } from "./check.ts"
import type { PresetInput } from "./define.ts"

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

/** A marker of the build's environment that selects a preset; `env` ending in `*` is a prefix, `value` must equal the variable, `also` names a second variable that must be non-empty. */
export interface DetectionMarker {
  env: string
  value?: string
  also?: string
  /** The preset whose marker this one is tried before, where the table order differs from the rows' order. */
  before?: string
}

/** A built-in driver of `hamur/storage` a preset runs, and the names besides the preset that share its row (`vercel-edge` runs where `vercel` does). */
export interface StorageFact {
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

/** The checks of one preset that are functions, in the modules that build for it; every member is optional. */
export interface PresetBuildChecks {
  /** The names the storage rule runs for, where it is more than the preset itself (`vercel` with Edge Functions). */
  storageTargets?: (hamur: HamurContext, preset: Preset) => StorageTarget[]
  /** The target the server is built for where an option moves it (`vercel.runtime`). */
  serverTarget?: (hamur: HamurContext) => Preset["serverTarget"]
  /** Build errors of this preset, after those of the features. */
  problems?: (hamur: HamurContext, preset: Preset) => string[]
  /** Build errors of this preset, after the one for `scheduledTasks`. */
  lateProblems?: (hamur: HamurContext, preset: Preset) => string[]
  /** Build errors of this preset, after those of `build.external`. */
  buildProblems?: (hamur: HamurContext, preset: Preset) => string[]
}

/** What `checkPreset`, the password entry and `hamur preview` ask of one preset; every member is optional. */
export interface PresetChecks {
  /** Loads the checks that are functions, for `checkPreset` only. */
  build?: () => Promise<PresetBuildChecks>
  /** The build error for `scheduledTasks` where the preset runs none, instead of the general one. */
  scheduledTasks?: string
  /** The build error for `tasks.runOnStart`, instead of the general one. */
  runOnStart?: string
  /** True where `build.bytecode` takes `true` and `"aot"`. */
  bytecode?: true
  /** The password backend: `bun` is `Bun.password`, `none` where there is no server; unset follows the server target. */
  password?: "bun" | "none"
  /** How `hamur preview` runs the build in process: the default export of the server entry, its module, or the compiled executable; unset runs `server/index.mjs` as a process. */
  previewRun?: "default" | "namespace" | "executable"
  reads?: PresetReads
}

/** Why `checkPreset` refuses to build for a platform (`HAMUR_E2489`). */
export interface PlatformRefusal {
  platform: string
  /** The major of the newest stable Node the platform offers; unset where it states none. */
  newest?: number
  /** The platform's page that lists its Node versions. */
  source: string
  /** What to do instead, the last sentence of the error. */
  instead: string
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
  /** Set while the platform chooses the Node that runs the server and offers no stable one Hamur runs on; removing it opens the preset again. */
  refused?: PlatformRefusal
}

export type BuiltInRow = PresetInput & PresetFacts
