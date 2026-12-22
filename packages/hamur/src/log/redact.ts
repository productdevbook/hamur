import { MAX_DEPTH } from "./format.ts"
import type { LogFields } from "./logger.ts"

export const REDACTED = "[redacted]"

/** The built-in list; `server.logRedact` adds to it and cannot remove from it. */
export const DEFAULT_REDACT = [
  "authorization",
  "proxyauthorization",
  "cookie",
  "setcookie",
  "xapikey",
  "password",
  "passwd",
  "secret",
  "token",
  "apikey",
  "accesstoken",
  "refreshtoken",
  "clientsecret",
  "privatekey",
  "sessionid",
  "csrf",
] as const

const SUFFIXES = ["password", "secret", "token", "apikey"]
/** What a line holds of an error beside its type, message and stack. */
const ERROR_KEYS = ["status", "data", "cause"]
const MAX_CACHED_KEYS = 1000

export const normalizeKey = (key: string): string => key.toLowerCase().replace(/[-_]/g, "")

export interface Redactor {
  /** True when the value under this key is replaced. */
  test(key: string): boolean
  /**
   * The fields with every matching key's value replaced wherever `sanitize` would write it: in class instances, in what a
   * `toJSON` returns and in the `data` and `cause` of errors too; the same object when nothing was replaced.
   */
  fields(fields: LogFields): LogFields
  /** The same for a thrown value; an error comes back as itself or as a copy of the same kind. */
  error(error: unknown): unknown
}

const isPlain = (value: object): boolean => {
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** A copy of the error with its own `values`; V8's `stack` is an accessor that answers only on the error it was made for. */
function copyError(error: Error, values: Record<string, unknown>): Error {
  const own: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(error)
  for (const [key, value] of Object.entries({ stack: error.stack, ...values }))
    own[key] = { value, enumerable: own[key]?.enumerable ?? false, writable: true, configurable: true }
  return Object.create(Object.getPrototypeOf(error), own) as Error
}

export function createRedactor(extra: readonly string[] = []): Redactor {
  const names = new Set<string>([...DEFAULT_REDACT, ...extra.map(normalizeKey)])
  const cache = new Map<string, boolean>()

  const test = (key: string): boolean => {
    let hit = cache.get(key)
    if (hit !== undefined) return hit
    const name = normalizeKey(key)
    hit = names.has(name) || SUFFIXES.some((suffix) => name.endsWith(suffix))
    if (cache.size < MAX_CACHED_KEYS) cache.set(key, hit)
    return hit
  }

  const ofKeys = (source: Record<string, unknown>, depth: number, seen: Set<object>): Record<string, unknown> => {
    let copy: Record<string, unknown> | undefined
    for (const key of Object.keys(source)) {
      const current = source[key]
      const next = test(key) ? REDACTED : walk(current, depth + 1, seen)
      if (next !== current) (copy ??= { ...source })[key] = next
    }
    return copy ?? source
  }

  const ofArray = (source: unknown[], depth: number, seen: Set<object>): unknown[] => {
    let copy: unknown[] | undefined
    for (let i = 0; i < source.length; i++) {
      const next = walk(source[i], depth + 1, seen)
      if (next !== source[i]) (copy ??= source.slice())[i] = next
    }
    return copy ?? source
  }

  const ofError = (error: Error, depth: number, seen: Set<object>): Error => {
    const source = error as unknown as Record<string, unknown>
    const values: Record<string, unknown> = {}
    let changed = false
    for (const key of ERROR_KEYS) {
      const current = source[key]
      if (current === undefined) continue
      const next = test(key) ? REDACTED : walk(current, depth + 1, seen)
      values[key] = next
      if (next !== current) changed = true
    }
    return changed ? copyError(error, values) : error
  }

  /** Reads what `sanitize` reads, in its order, so nothing it writes was not looked at here. */
  const walk = (value: unknown, depth: number, seen: Set<object>): unknown => {
    if (value === null || typeof value !== "object" || value instanceof Date) return value
    if (seen.has(value)) return "[circular]"
    if (depth > MAX_DEPTH) return "[depth]"
    seen.add(value)
    try {
      if (value instanceof Error) return ofError(value, depth, seen)
      if (Array.isArray(value)) return ofArray(value, depth, seen)
      const toJSON = (value as { toJSON?: unknown }).toJSON
      if (typeof toJSON !== "function") return ofKeys(value as Record<string, unknown>, depth, seen)
      const json: unknown = toJSON.call(value)
      const next = walk(json, depth, seen)
      return next === json ? value : next
    } catch {
      return "[unreadable]"
    } finally {
      seen.delete(value)
    }
  }

  return {
    test,
    fields(fields) {
      const byKey = ofKeys(fields, 0, new Set([fields]))
      if (byKey !== fields || isPlain(fields)) return byKey
      // the dev record writes an error or a `toJSON` given as the fields themselves by what it holds, not by its keys
      const read = walk(fields, 0, new Set())
      return typeof read === "object" ? (read as LogFields) : {}
    },
    error: (error) => walk(error, 1, new Set()),
  }
}
