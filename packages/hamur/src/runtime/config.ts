import { isEnvRef } from "../shared/env-ref.ts"
import { envValue } from "./env.ts"

export type RuntimeConfig = { public: Record<string, unknown>; [key: string]: unknown }

export type RuntimeEnv = Record<string, string | undefined>

/** The string values of a platform env; a Workers JSON var and every binding are objects and are skipped. */
export function stringEnv(source: unknown): RuntimeEnv {
  const env: RuntimeEnv = {}
  if (typeof source !== "object" || source === null) return env
  for (const [key, value] of Object.entries(source)) if (typeof value === "string") env[key] = value
  return env
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value) as object | null)

function resolveValue(value: unknown): unknown {
  if (isEnvRef(value)) return envValue(value["~env"])
  if (Array.isArray(value)) return value.map(resolveValue)
  if (isPlainObject(value))
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveValue(item)]))
  return value
}

/** The config with each `env("NAME")` replaced by the value `#hamur/env/private` read for that name at server start. */
export function resolveRuntimeConfig(config: Record<string, unknown>): RuntimeConfig {
  const resolved = resolveValue(config) as Record<string, unknown>
  return { ...resolved, public: (resolved.public as Record<string, unknown> | undefined) ?? {} }
}
