import { REDACTED, type DevServerConfig, type Redactor } from "hamur/kit"
import { CIRCULAR, MASKED, TOO_DEEP } from "../mask.ts"

export const MAX_DEPTH = 8

export interface ConfigAnswer {
  options: unknown
  runtimeConfig: { public: unknown; private: unknown }
}

const isPlain = (value: object): boolean => {
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** A value as JSON the panel can show: functions, symbols, bigints, class instances, cycles and depth past `MAX_DEPTH` become strings; redacted keys `[redacted]`. */
export function serialize(value: unknown, redactor: Redactor, depth = 0, seen: object[] = []): unknown {
  if (typeof value === "function") return `[Function ${value.name || "anonymous"}]`
  if (typeof value === "bigint") return `${value}n`
  if (typeof value === "symbol") return value.toString()
  if (typeof value === "number" && !Number.isFinite(value)) return String(value)
  if (value === null || typeof value !== "object") return value
  if (seen.includes(value)) return CIRCULAR
  if (depth >= MAX_DEPTH) return TOO_DEEP
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString()
  if (value instanceof RegExp || value instanceof URL) return String(value)
  const inner = [...seen, value]
  if (Array.isArray(value)) return value.map((item) => serialize(item, redactor, depth + 1, inner) ?? null)
  if (value instanceof Set) return [...value].map((item) => serialize(item, redactor, depth + 1, inner) ?? null)
  if (value instanceof Map)
    return [...value].map(([key, item]) => [
      serialize(key, redactor, depth + 1, inner),
      typeof key === "string" && redactor.test(key) ? REDACTED : serialize(item, redactor, depth + 1, inner),
    ])
  if (value instanceof Error) return `[${value.name}: ${value.message}]`
  if (!isPlain(value)) return `[${value.constructor?.name || "Object"}]`
  const result: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue
    result[key] = redactor.test(key) ? REDACTED : serialize(item, redactor, depth + 1, inner)
  }
  return result
}

/** The private runtime config with each value that is not a plain object `MASKED`, and each key the redactor matches `[redacted]`. */
export function maskPrivate(value: unknown, redactor: Redactor, depth = 0): unknown {
  if (value === null || typeof value !== "object") return MASKED
  if (depth >= MAX_DEPTH) return TOO_DEEP
  if (Array.isArray(value) || !isPlain(value)) return MASKED
  const result: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value))
    result[key] = redactor.test(key) ? REDACTED : maskPrivate(item, redactor, depth + 1)
  return result
}

const withoutPublic = (config: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(config).filter(([key]) => key !== "public"))

/** `api/config`: nothing private and nothing the redactor matches leaves the runner as its value. */
export function configAnswer(
  options: Record<string, unknown>,
  server: DevServerConfig,
  redactor: Redactor,
): ConfigAnswer {
  const written = (options.runtimeConfig ?? {}) as Record<string, unknown>
  const shown = serialize({ ...options, runtimeConfig: null }, redactor) as Record<string, unknown>
  shown.runtimeConfig = {
    public: serialize(written.public ?? {}, redactor),
    ...(maskPrivate(withoutPublic(written), redactor) as Record<string, unknown>),
  }
  return {
    options: shown,
    runtimeConfig: {
      public: serialize(server.runtimeConfig.public, redactor),
      private: maskPrivate(withoutPublic(server.runtimeConfig), redactor),
    },
  }
}

const lookup = (root: unknown, keys: readonly string[]): { found: true; value: unknown } | { found: false } => {
  let node = root
  for (const key of keys) {
    if (node === null || typeof node !== "object" || !Object.hasOwn(node, key)) return { found: false }
    node = (node as Record<string, unknown>)[key]
  }
  return { found: true, value: node }
}

/** `api/config/reveal`: one private value by its dot path; a path through a key the redactor matches stays `[redacted]`. */
export function revealAnswer(server: DevServerConfig, path: unknown, redactor: Redactor): { value: unknown } {
  const keys = typeof path === "string" && path !== "" ? path.split(".") : []
  if (!keys.length || keys[0] === "public")
    throw new Error(`Reveal takes the dot path of a private runtime config value (got ${JSON.stringify(path)})`)
  const hit = lookup(withoutPublic(server.runtimeConfig), keys)
  if (!hit.found) throw new Error(`No private runtime config value at ${JSON.stringify(path)}`)
  if (keys.some((key) => redactor.test(key))) return { value: REDACTED }
  return { value: serialize(hit.value, redactor) }
}

const kind = (value: unknown): string => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value)

/** True when `serialize` writes `value`, found at `depth`, back as the same JSON: no redacted key, nothing past the depth cap, JSON types only. */
function jsonSafe(value: unknown, depth: number, redactor: Redactor): boolean {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true
  if (typeof value === "number") return Number.isFinite(value)
  if (typeof value !== "object" || depth >= MAX_DEPTH || (!Array.isArray(value) && !isPlain(value))) return false
  return Object.entries(value).every(
    ([key, item]) => (Array.isArray(value) || !redactor.test(key)) && jsonSafe(item, depth + 1, redactor),
  )
}

/** `api/config/runtime`: the dot path names a key `runtimeConfig.public` already has, shown whole, and the value has its JSON type. */
export function publicEdit(
  server: DevServerConfig,
  args: unknown,
  redactor: Redactor,
): { path: string; value: unknown } {
  const { path, value } = (typeof args === "object" && args !== null ? args : {}) as { path?: unknown; value?: unknown }
  if (typeof path !== "string" || !path.startsWith("public."))
    throw new Error(`Only runtimeConfig.public values can be edited (got ${JSON.stringify(path)})`)
  if (value === undefined) throw new Error(`The edit of ${JSON.stringify(path)} needs a value`)
  const keys = path.split(".")
  const hit = lookup(server.runtimeConfig, keys)
  if (!hit.found) throw new Error(`runtimeConfig has no key ${JSON.stringify(path)}`)
  if (keys.some((key) => redactor.test(key)) || !jsonSafe(hit.value, keys.length - 1, redactor))
    throw new Error(`runtimeConfig ${JSON.stringify(path)} is shown redacted or cut short, so it cannot be edited`)
  if (kind(value) !== kind(hit.value))
    throw new Error(
      `The value of ${JSON.stringify(path)} must be ${kind(hit.value)} like the current one (got ${kind(value)})`,
    )
  return { path, value }
}
