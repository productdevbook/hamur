import { readdir } from "node:fs/promises"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"
import type { HamurContext } from "../build/context.ts"
import type { PrerenderedPage } from "../build/prerender.ts"
import { ConfigError } from "../config/errors.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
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
import { finalizeCloudRun } from "./cloud-run-output.ts"
import { finalizeHost } from "./host-output.ts"
import { functionRules } from "./vercel-output.ts"
import { type RouteRuleTable } from "../shared/route-rules.ts"
import { DIR, MIB, NO_CHECKS, row, SERVER_MAPS_OFF, VERCEL_EDGE } from "./facts.ts"
import { bunRow } from "./bun-preset.ts"
import { nodeRow } from "./node-preset.ts"
import { staticRow } from "./static-preset.ts"
import { vercelRow } from "./vercel-preset.ts"
import { vercelStaticRow } from "./vercel-static-preset.ts"
import { netlifyRow } from "./netlify-preset.ts"
import { netlifyStaticRow } from "./netlify-static-preset.ts"
import { netlifyEdgeRow } from "./netlify-edge-preset.ts"
import { cloudflareRow } from "./cloudflare-preset.ts"
import { cloudflarePagesRow } from "./cloudflare-pages-preset.ts"
import { cloudflarePagesStaticRow } from "./cloudflare-pages-static-preset.ts"
import { cloudflareStaticRow } from "./cloudflare-static-preset.ts"
import { standardRow } from "./standard-preset.ts"
import { nodeMiddlewareRow } from "./node-middleware-preset.ts"
import { awsLambdaRow } from "./aws-lambda-preset.ts"
import { lambdaEdgeRow } from "./lambda-edge-preset.ts"
import { awsAmplifyRow } from "./aws-amplify-preset.ts"
import { azureSwaRow } from "./azure-swa-preset.ts"
import { azureFunctionsRow } from "./azure-functions-preset.ts"
import { edgeonePagesRow } from "./edgeone-pages-preset.ts"
import { zeaburRow } from "./zeabur-preset.ts"
import { zeaburStaticRow } from "./zeabur-static-preset.ts"
import { stormkitRow } from "./stormkit-preset.ts"
import { zephyrRow } from "./zephyr-preset.ts"
import { firebaseAppHostingRow } from "./firebase-app-hosting-preset.ts"
import { iisNodeRow } from "./iis-node-preset.ts"
import { iisHandlerRow } from "./iis-handler-preset.ts"
import { githubPagesRow } from "./github-pages-preset.ts"
import { gitlabPagesRow } from "./gitlab-pages-preset.ts"
import { bunCompileRow } from "./bun-compile-preset.ts"

export { VERCEL_EDGE }

import type {
  BuiltInRow,
  DetectionMarker,
  Preset,
  PresetChecks,
  PresetContext,
  PresetFeatures,
  ServerSourcemap,
} from "./types.ts"
export type {
  BuiltInRow,
  FromConfig,
  Preset,
  PresetChecks,
  PresetContext,
  PresetDeploy,
  PresetFeatureLevel,
  PresetFeatures,
  PresetFunction,
  PresetLimits,
  ServerSourcemap,
  StorageFact,
  StorageTarget,
} from "./types.ts"

export const BUILT_IN: BuiltInRow[] = [
  bunRow,
  nodeRow,
  staticRow,
  vercelRow,
  vercelStaticRow,
  netlifyRow,
  netlifyStaticRow,
  netlifyEdgeRow,
  cloudflareRow,
  cloudflarePagesRow,
  cloudflarePagesStaticRow,
  cloudflareStaticRow,
  standardRow,
  nodeMiddlewareRow,
  awsLambdaRow,
  lambdaEdgeRow,
  awsAmplifyRow,
  azureSwaRow,
  azureFunctionsRow,
  edgeonePagesRow,
  zeaburRow,
  zeaburStaticRow,
  stormkitRow,
  zephyrRow,
  firebaseAppHostingRow,
  iisNodeRow,
  iisHandlerRow,
  githubPagesRow,
  gitlabPagesRow,
  bunCompileRow,
]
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
    throw new ConfigError(
      "HAMUR_E2131",
      diagnostic("HAMUR_E2131", {
        name,
        known: [...PRESETS.map((candidate) => candidate.name), ...Object.keys(ALIASES)].join(", "),
      }),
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
    if (isPresetError(error))
      throw new ConfigError(
        "HAMUR_E2001",
        diagnostic("HAMUR_E2001", { label: ` ${JSON.stringify(spec)}`, problem: error.problem }),
      )
    throw new ConfigError(
      "HAMUR_E2002",
      diagnostic("HAMUR_E2002", {
        spec: JSON.stringify(spec),
        error: error instanceof Error ? error.message : String(error),
      }),
    )
  }
  const problem = presetProblem(mod.default)
  if (problem)
    throw new ConfigError("HAMUR_E2001", diagnostic("HAMUR_E2001", { label: ` ${JSON.stringify(spec)}`, problem }))
  const preset = definePreset(mod.default as PresetInput)
  if (isBuiltIn(preset.name))
    throw new ConfigError(
      "HAMUR_E2003",
      diagnostic("HAMUR_E2003", { spec: JSON.stringify(spec), preset: JSON.stringify(preset.name) }),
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

export { checkPreset, exportsMetrics, overlayLayers, passwordEntry, passwordHashProblem } from "./check.ts"
