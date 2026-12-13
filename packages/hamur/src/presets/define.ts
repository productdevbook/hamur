import { isAbsolute } from "node:path"
import type { Preset } from "./index.ts"
import { diagnostic, DiagnosticError, type DiagnosticCode } from "../shared/diagnostics/index.ts"

/** What `definePreset` takes; `publicDir` defaults to `"public"` and `serveStatic` to `false`. */
export type PresetInput = Omit<Preset, "publicDir" | "serveStatic"> & Partial<Pick<Preset, "publicDir" | "serveStatic">>

const LEVELS = ["stable", "experimental", "unsupported"]
const q = JSON.stringify

/** A preset that breaks the contract; `problem` is the message without its `Preset "<label>"` head, so a loader can name the path instead. */
export class PresetError extends DiagnosticError {
  override name = "PresetError"
  constructor(
    code: DiagnosticCode,
    readonly problem: string,
    label?: string,
  ) {
    super(code, diagnostic("HAMUR_E2001", { label: label ? ` ${q(label)}` : "", problem }))
  }
}

export const isPresetError = (error: unknown): error is PresetError =>
  error instanceof Error && error.name === "PresetError" && typeof (error as { problem?: unknown }).problem === "string"

function oneOf(field: string, value: unknown, allowed: readonly string[]): string | undefined {
  if (value === undefined) return `has no ${field}`
  if (typeof value === "string" && allowed.includes(value)) return undefined
  return `${field} must be ${allowed
    .map((entry) => q(entry))
    .join(", ")
    .replace(/, ([^,]*)$/, " or $1")} (got ${q(value) ?? String(value)})`
}

/** The keys of `Preset.features`, in the order the design's matrix lists them. */
export const FEATURES = [
  "websockets",
  "pubsub",
  "streaming",
  "metrics",
  "imageTransforms",
  "envSecrets",
  "durableObjects",
] as const

/** The first way `value` breaks `PresetFeatures`, or `undefined`; a `features` function's result is checked with it when the build evaluates it. */
export function featuresProblem(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return "features must be an object or a function of the config"
  for (const feature of FEATURES) {
    const problem = oneOf(`features.${feature}`, (value as Record<string, unknown>)[feature], LEVELS)
    if (problem) return problem
  }
  return undefined
}

/** The first way `value` breaks `ServerSourcemap`, or `undefined`; a `serverSourcemap` function's result is checked with it when the build evaluates it. */
export function serverSourcemapProblem(value: unknown): string | undefined {
  const map = value as Record<string, unknown> | null
  if (
    typeof map !== "object" ||
    map === null ||
    (map.default !== "none" && map.default !== "linked") ||
    typeof map.ships !== "boolean"
  )
    return 'serverSourcemap must be { default: "none" | "linked", ships: boolean } or a function of the config'
  return undefined
}

/** The first way `value` breaks the `Preset` contract, or `undefined`. */
export function presetProblem(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return "is not a preset object; default-export definePreset({ … })"
  const preset = value as Record<string, unknown>
  if (typeof preset.name !== "string" || !preset.name) return "has no name"
  const target = oneOf("serverTarget", preset.serverTarget, ["bun", "node", "browser"])
  if (target) return target
  if (typeof preset.entry !== "string" || !preset.entry) return "has no entry"
  if (!isAbsolute(preset.entry))
    return `entry must be an absolute path (got ${q(preset.entry)}); use fileURLToPath(new URL(${q(preset.entry)}, import.meta.url))`
  if (typeof preset.runtime !== "string" || !preset.runtime) return "has no runtime"
  const lifetime = oneOf("lifetime", preset.lifetime, ["process", "request"])
  if (lifetime) return lifetime
  const startup = oneOf("startup", preset.startup, ["load", "request"])
  if (startup) return startup
  if (preset.ownsProcess === undefined) return "has no ownsProcess"
  if (typeof preset.ownsProcess !== "boolean") return `ownsProcess must be a boolean (got ${q(preset.ownsProcess)})`
  if (preset.features === undefined) return "has no features"
  if (typeof preset.features !== "function") {
    const features = featuresProblem(preset.features)
    if (features) return features
  }
  if (preset.serverSourcemap !== undefined && typeof preset.serverSourcemap !== "function") {
    const problem = serverSourcemapProblem(preset.serverSourcemap)
    if (problem) return problem
  }
  if ("detect" in preset)
    return "has detect: a preset outside Hamur is chosen by preset or --preset, never by the environment"
  if (preset.publicDir !== undefined && (typeof preset.publicDir !== "string" || !preset.publicDir))
    return `publicDir must be a non-empty string (got ${q(preset.publicDir)})`
  if (preset.serveStatic !== undefined && typeof preset.serveStatic !== "boolean")
    return `serveStatic must be a boolean (got ${q(preset.serveStatic)})`
  if (preset.limits !== undefined) {
    const { limits } = preset as { limits: Record<string, unknown> | null }
    if (
      typeof limits !== "object" ||
      limits === null ||
      typeof limits.serverBytes !== "number" ||
      !(limits.serverBytes > 0) ||
      (limits.measure !== "raw" && limits.measure !== "gzip") ||
      (limits.mapsCounted !== undefined && typeof limits.mapsCounted !== "boolean") ||
      typeof limits.source !== "string" ||
      !limits.source
    )
      return 'limits must be { serverBytes, measure, mapsCounted?, source }: a positive number of bytes, "raw" or "gzip", whether the platform counts source maps, and the platform page that states it'
  }
  if (preset.finalize !== undefined && typeof preset.finalize !== "function") return "finalize must be a function"
  if (preset.deploy !== undefined) {
    const { deploy } = preset as { deploy: Record<string, unknown> | null }
    const strings = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === "string")
    if (
      typeof deploy !== "object" ||
      deploy === null ||
      typeof deploy.cli !== "string" ||
      !deploy.cli ||
      !strings(deploy.production) ||
      !strings(deploy.preview)
    ) {
      return "deploy must be { cli, production, preview }: the CLI's name and the arguments of each command"
    }
  }
  return undefined
}

/** The `Preset`, checked; it throws `Preset "<name>" has no entry` and the like for a field it lacks. */
export function definePreset(preset: PresetInput): Preset {
  const problem = presetProblem(preset)
  if (problem)
    throw new PresetError(
      "HAMUR_E2001",
      problem,
      typeof (preset as { name?: unknown })?.name === "string" ? (preset as { name: string }).name : undefined,
    )
  return { publicDir: "public", serveStatic: false, ...preset }
}
