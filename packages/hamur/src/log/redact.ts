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
const MAX_DEPTH = 8
const MAX_CACHED_KEYS = 1000

export const normalizeKey = (key: string): string => key.toLowerCase().replace(/[-_]/g, "")

export interface Redactor {
  /** True when the value under this key is replaced. */
  test(key: string): boolean
  /** The fields with every matching key's value replaced at any depth; the same object when nothing matched. */
  fields(fields: LogFields): LogFields
  /** The error, or a copy of it whose `data` is redacted when `data` held a matching key. */
  error(error: unknown): unknown
}

const isPlain = (value: object): boolean => {
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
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

  const walk = (value: unknown, depth: number, seen: Set<object>): unknown => {
    if (value === null || typeof value !== "object" || depth > MAX_DEPTH || seen.has(value)) return value
    const array = Array.isArray(value)
    if (!array && !isPlain(value)) return value
    seen.add(value)
    let result: unknown = value
    if (array) {
      let copy: unknown[] | undefined
      for (let i = 0; i < value.length; i++) {
        const next = walk(value[i], depth + 1, seen)
        if (next !== value[i]) (copy ??= value.slice())[i] = next
      }
      result = copy ?? value
    } else {
      const source = value as Record<string, unknown>
      let copy: Record<string, unknown> | undefined
      for (const key of Object.keys(source)) {
        const current = source[key]
        const next = test(key) ? REDACTED : walk(current, depth + 1, seen)
        if (next !== current) (copy ??= { ...source })[key] = next
      }
      result = copy ?? value
    }
    seen.delete(value)
    return result
  }

  return {
    test,
    fields: (fields) => walk(fields, 0, new Set()) as LogFields,
    error(error) {
      if (error === null || typeof error !== "object") return error
      const data = (error as { data?: unknown }).data
      if (data === null || typeof data !== "object") return error
      const redacted = walk(data, 1, new Set())
      if (redacted === data) return error
      const copy = Object.create(Object.getPrototypeOf(error)) as Record<string, unknown>
      Object.defineProperties(copy, Object.getOwnPropertyDescriptors(error))
      Object.defineProperty(copy, "data", { value: redacted, enumerable: true, writable: true, configurable: true })
      return copy
    },
  }
}
