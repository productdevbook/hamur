import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { HamurEvent } from "../server/event.ts"

export const BINDINGS_UNAVAILABLE =
  "Cloudflare bindings are not available in dev; install wrangler in the app to use them"

const CONFIG_FILES = ["wrangler.json", "wrangler.jsonc", "wrangler.toml"]

/** What `listen` needs to start the proxy: the resolved `wrangler` entry, the app's config file and the `cloudflare.env` environment. */
export interface DevBindingsOptions {
  wrangler: string
  configPath?: string
  environment?: string
}

export interface DevBindings {
  env: unknown
  ctx: HamurEvent["runtime"]["ctx"]
  caches: HamurEvent["runtime"]["caches"]
  dispose(): Promise<void>
}

/** The `wrangler` the app itself installed, resolved from its root; `undefined` when it has none. */
export function resolveWrangler(rootDir: string): string | undefined {
  try {
    return Bun.resolveSync("wrangler", rootDir)
  } catch {
    return undefined
  }
}

export function wranglerConfigPath(rootDir: string): string | undefined {
  const found = CONFIG_FILES.find((name) => existsSync(join(rootDir, name)))
  return found && join(rootDir, found)
}

/** `remoteBindings: false`: wrangler's default is `true`, which would let dev reach the Cloudflare account. */
export async function startDevBindings(options: DevBindingsOptions): Promise<DevBindings> {
  const loaded = (await import(options.wrangler)) as {
    getPlatformProxy?: (options: Record<string, unknown>) => Promise<DevBindings>
  }
  if (typeof loaded.getPlatformProxy !== "function")
    throw new DiagnosticError("HAMUR_E1309", `${options.wrangler} does not export getPlatformProxy`)
  try {
    return await loaded.getPlatformProxy({
      configPath: options.configPath,
      environment: options.environment,
      remoteBindings: false,
    })
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1309",
      `wrangler's getPlatformProxy failed under Bun: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    )
  }
}

const LISTED = [
  "kv_namespaces",
  "d1_databases",
  "r2_buckets",
  "services",
  "vectorize",
  "hyperdrive",
  "analytics_engine_datasets",
  "dispatch_namespaces",
  "mtls_certificates",
  "pipelines",
  "workflows",
  "secrets_store_secrets",
]
const SINGLE = ["ai", "browser", "images", "version_metadata"]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function named(entries: unknown, key: string): string[] {
  return Array.isArray(entries)
    ? entries.flatMap((entry) => (isObject(entry) && typeof entry[key] === "string" ? [entry[key]] : []))
    : []
}

/** The binding names the wrangler config declares for `environment` (an environment block does not inherit bindings, as wrangler has it), every kind that has a name in `env`. */
export function declaredBindings(configPath: string | undefined, environment: string | undefined): string[] {
  if (!configPath) return []
  let config: unknown
  try {
    const text = readFileSync(configPath, "utf8")
    config = configPath.endsWith(".toml") ? Bun.TOML.parse(text) : Bun.JSONC.parse(text)
  } catch {
    return []
  }
  if (!isObject(config)) return []
  const scope =
    environment === undefined
      ? config
      : isObject(config.env) && isObject(config.env[environment])
        ? config.env[environment]
        : {}
  const names = [
    ...LISTED.flatMap((key) => named(scope[key], "binding")),
    ...SINGLE.flatMap((key) =>
      isObject(scope[key]) && typeof scope[key].binding === "string" ? [scope[key].binding] : [],
    ),
    ...named(isObject(scope.queues) ? scope.queues.producers : undefined, "binding"),
    ...named(isObject(scope.durable_objects) ? scope.durable_objects.bindings : undefined, "name"),
    ...named(scope.send_email, "name"),
  ]
  return [...new Set(names)]
}

/** The declared bindings `env` lacks: with `remoteBindings: false` those are the ones that exist only remotely. */
export function absentBindings(declared: readonly string[], env: unknown): string[] {
  const present = isObject(env) ? env : {}
  return declared.filter((name) => !(name in present)).sort()
}

export const absentBindingsMessage = (names: readonly string[]) =>
  `Cloudflare ${names.length === 1 ? "binding" : "bindings"} ${names.join(", ")} of the wrangler config ${names.length === 1 ? "is" : "are"} not in event.runtime.env in dev: remote bindings are off and dev never reaches your Cloudflare account`
