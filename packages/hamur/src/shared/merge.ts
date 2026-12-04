import { isEnvRef } from "./env-ref.ts"

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"])

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function mergeInto(target: Record<string, unknown>, source: Record<string, unknown>): void {
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) continue
    const value = source[key]
    if (value === undefined) continue
    const current = Object.hasOwn(target, key) ? target[key] : undefined
    if (isPlainObject(value) && !isEnvRef(value)) {
      const next: Record<string, unknown> = isPlainObject(current) && !isEnvRef(current) ? { ...current } : {}
      mergeInto(next, value)
      target[key] = next
    } else {
      target[key] = value
    }
  }
}

export function merge<T = Record<string, unknown>>(...sources: Array<object | null | undefined>): T {
  const result: Record<string, unknown> = {}
  for (const source of [...sources].reverse()) {
    if (source) mergeInto(result, source as Record<string, unknown>)
  }
  return result as T
}
