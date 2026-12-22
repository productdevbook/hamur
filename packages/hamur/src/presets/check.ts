import { join } from "node:path"
import { buildLogger } from "../log/index.ts"
import type { HamurContext } from "../build/context.ts"
import { doorTable, serverExports } from "../build/functions.ts"
import type { ResolvedConfig, StorageMount } from "../config/types.ts"
import { ruleProxyTarget, ruleRedirectTarget } from "./vercel-output.ts"
import { buildTarget } from "./cdn-rules.ts"
import { envTargetName } from "../shared/env-ref.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import { isrBypassToken } from "./vercel-isr.ts"
import { basicAuthProblems, functionRuleIgnored, ipRestrictionProblems, rateLimitIgnored } from "./access-rules.ts"
import { rewriteTarget } from "../shared/url.ts"
import { nodeHandlerProblems } from "./node-handler-routes.ts"
import { logIgnoredSocketOptions, logUnreadSockets, socketRoutes, type SocketRoute } from "./socket-routes.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { dbQueue, platformQueue } from "../build/tasks.ts"
import { MIN_NODE_MAJOR } from "../shared/runtimes.ts"
import { kitState } from "../kit/context.ts"
import { moduleInstalled } from "../kit/module.ts"
import { builtInName, driverLabel, isStorageMount, mountLayers } from "../storage/built-in.ts"
import {
  checksOf,
  EVERYWHERE,
  featureHosts,
  getPreset,
  isBuiltIn,
  platformRefusal,
  resolveFeatures,
  runsOn,
  runtimeName,
  SCHEDULE_PRESETS,
  serverTargetOf,
  STORAGE_PRESETS,
  type Preset,
  type PresetFeatures,
} from "./index.ts"

/** A target whose leading `env()` value the build does not know, with an origin in its place for the checks of its form. */
const placeholderTarget = (to: string) => {
  const name = envTargetName(to)
  return name === undefined ? to : `https://env.invalid${to.slice(name.length + 6)}`
}

const PASSWORD = join(import.meta.dir, "../server/password")

/** What the storage rule reads of the preset, with `serverTarget` as the build resolves it. */
export type StorageTraits = Pick<Preset, "lifetime" | "serverTarget" | "runtime">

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

/** The build error for `argon2id` on a preset other than bun. */
const bareText = (error: unknown): string => (error instanceof DiagnosticError ? error.text : (error as Error).message)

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

/** Refuses a preset whose platform would run the server on a Node older than Hamur's minimum. */
function refusePlatform(name: string): void {
  const refused = platformRefusal(name)
  if (!refused) return
  const { platform, newest, source, instead } = refused
  throw new DiagnosticError(
    "HAMUR_E2489",
    diagnostic("HAMUR_E2489", {
      preset: name,
      platform,
      minimum: MIN_NODE_MAJOR,
      newest: newest === undefined ? "it states none for its functions" : `its newest is Node ${newest}`,
      source,
      instead,
    }),
  )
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
    report(
      "envSecrets",
      `private env variables need a run-time environment; the ${name} preset has none`,
      `private env variables are experimental on the ${name} preset`,
    )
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
  if (!moduleInstalled(hamur, "db")) problems.push('tasks.queue.driver "db" needs db() in use')
  return problems
}

/** Every storage mount and WebSocket route the preset cannot run, and every refused redirect or proxy rule, as one build error naming them. */
export async function checkPreset(hamur: HamurContext, preset: Preset, buildRefused = false): Promise<void> {
  if (!buildRefused) refusePlatform(preset.alias ?? preset.name)
  const problems: string[] = []
  const checks = checksOf(preset.name)
  const own = await checks.build?.()
  const serverTarget = own?.serverTarget?.(hamur) ?? preset.serverTarget
  const targets = own?.storageTargets?.(hamur, preset) ?? [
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
    for (const [kind, target] of [
      ["redirect", to],
      ["proxy", rule.proxy],
    ] as const) {
      const name = typeof target === "string" ? envTargetName(target) : undefined
      if (name === undefined) continue
      if (!hamur.env?.declarations.some((declaration) => declaration.name === name))
        problems.push(
          `Route rule "${pattern}" ${kind} reads env ${JSON.stringify(name)}, which app/env.ts does not declare`,
        )
      else if (runtimeName(preset.name) === "static" && !Object.hasOwn(hamur.env?.staticValues ?? {}, name))
        problems.push(
          `Route rule "${pattern}" ${kind} reads env ${JSON.stringify(name)} at server start, and the ${preset.name} preset has no server; mark the entry static: true in app/env.ts so the build writes its value`,
        )
      else
        try {
          buildTarget(hamur, pattern, kind, target!)
        } catch (error) {
          problems.push(bareText(error))
        }
    }
    if (to !== undefined) {
      try {
        ruleRedirectTarget(placeholderTarget(String(to)))
      } catch (error) {
        problems.push(`Route rule "${pattern}" redirect: ${bareText(error)}`)
      }
    }
    if (typeof rule.rewrite === "string") {
      try {
        rewriteTarget(rule.rewrite)
      } catch (error) {
        problems.push(`Route rule "${pattern}" rewrite: ${bareText(error)}`)
      }
    }
    if (rule.proxy === undefined) continue
    try {
      ruleProxyTarget(placeholderTarget(String(rule.proxy)))
    } catch (error) {
      problems.push(`Route rule "${pattern}" proxy: ${bareText(error)}`)
    }
  }
  problems.push(...ipRestrictionProblems(hamur, preset.name))
  problems.push(...basicAuthProblems(hamur, preset.name))
  problems.push(...nodeHandlerProblems(hamur, preset.name, serverTarget))
  const sockets = socketRoutes(hamur)
  const features = featureLines(hamur, preset, sockets)
  problems.push(...features.errors)
  problems.push(...(own?.problems?.(hamur, preset) ?? []))
  if (Object.keys(hamur.options.scheduledTasks).length && !runsOn(SCHEDULE_PRESETS, preset.name)) {
    problems.push(
      checks.scheduledTasks ??
        `scheduledTasks is not supported on the "${preset.name}" preset (it runs on: ${SCHEDULE_PRESETS.join(", ")})`,
    )
  }
  problems.push(...(own?.lateProblems?.(hamur, preset) ?? []))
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
  const bytecode = hamur.options.build?.bytecode
  if (bytecode && !checks.bytecode)
    problems.push(
      bytecode === "aot"
        ? 'build.bytecode "aot" needs the bun-compile preset: Bun compiles ahead of time only into an executable'
        : "build.bytecode needs the bun-compile preset: Bun writes ESM bytecode only into a compiled executable",
    )
  if (serverTarget === "browser") {
    for (const name of hamur.options.build?.external ?? []) {
      if (!/^(node|cloudflare):/.test(name))
        problems.push(
          `build.external ${JSON.stringify(name)} cannot run on the ${preset.name} preset: it has no node_modules`,
        )
    }
  }
  problems.push(...(own?.buildProblems?.(hamur, preset) ?? []))
  const maintenance = hamur.options.server?.maintenance
  if (kitState(hamur).tenantSource && preset.runtime === "static")
    problems.push(
      "site.tenants: a tenant source needs a server preset; the static preset serves every host with site.url",
    )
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
      diagnostic(
        "HAMUR_W2076",
        diagnostic("HAMUR_W2076", { option: "tasks.queue", verb: "used", presets: "cloudflare and vercel presets" }),
      ),
    )
  if (queue?.binding !== undefined && checks.reads?.queue && !checks.reads.queueBinding)
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W2076",
        diagnostic("HAMUR_W2076", { option: "tasks.queue.binding", verb: "read", presets: "cloudflare preset" }),
      ),
    )
  for (const [host, credentials] of Object.entries(hamur.options.server?.cdnPurge ?? {})) {
    if (credentials === undefined) continue
    if (host !== runtimeName(preset.name))
      buildLogger("hamur").warn(diagnostic("HAMUR_W2077", diagnostic("HAMUR_W2077", { host })))
    else if (typeof (credentials as { token?: unknown }).token === "string") {
      buildLogger("hamur").warn(diagnostic("HAMUR_W2078", diagnostic("HAMUR_W2078", { host })))
    }
  }
  if (hamur.options.serverDir !== undefined) {
    logUnreadSockets(sockets)
    if (checks.reads?.ignoredSockets) logIgnoredSocketOptions(sockets)
  }
  for (const warning of features.warnings) buildLogger("hamur").warn(diagnostic("HAMUR_W2079", warning))
  for (const key of ["https", "unix"] as const) {
    if (hamur.options.server?.[key] !== undefined && !checks.reads?.tls)
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2080",
          diagnostic("HAMUR_W2080", { option: `server.${key}`, presets: "bun and node presets" }),
        ),
      )
  }
  const server = hamur.options.server
  const readsProtocols = checks.reads?.protocols === true
  for (const key of ["http2", "http3"] as const) {
    if (server?.[key] !== undefined && !readsProtocols)
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W2080", diagnostic("HAMUR_W2080", { option: `server.${key}`, presets: "bun preset" })),
      )
  }
  if (
    readsProtocols &&
    server?.http3 === true &&
    server.https === undefined &&
    !(process.env.HAMUR_SSL_KEY && process.env.HAMUR_SSL_CERT)
  )
    buildLogger("hamur").warn(diagnostic("HAMUR_W2083", diagnostic("HAMUR_W2083", {})))
  if (hamur.options.node?.cluster !== undefined) {
    if (checks.reads?.cluster)
      buildLogger("hamur").info("node.cluster: memory storage and in-process caches are per worker")
    else
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W2080", diagnostic("HAMUR_W2080", { option: "node.cluster", presets: "node preset" })),
      )
  }
}
