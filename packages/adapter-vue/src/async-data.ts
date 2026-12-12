import { isRef, toValue } from "vue"
import type { MaybeRefOrGetter } from "vue"

const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object") return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** A `titleTemplate` and a script's `innerHTML` may be functions of their own, not getters. */
const plainFunction = (key: string | undefined, list: string | undefined) =>
  key === "titleTemplate" || (list === "script" && key === "innerHTML")

function unwrap(value: unknown, getters: boolean, key?: string, list?: string): unknown {
  if (isRef(value)) return unwrap(value.value, getters, key, list)
  if (getters && typeof value === "function" && !plainFunction(key, list)) return unwrap(value(), getters, key, list)
  if (Array.isArray(value)) return value.map((item) => unwrap(item, getters, undefined, key))
  if (isPlain(value))
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, unwrap(item, getters, name, list)]))
  return value
}

/** Whether head input holds a ref or a getter at any depth (a `titleTemplate` function and a script's `innerHTML` function are plain values). */
export function hasReactive(value: unknown, key?: string, list?: string): boolean {
  if (isRef(value) || (typeof value === "function" && !plainFunction(key, list))) return true
  if (Array.isArray(value)) return value.some((item) => hasReactive(item, undefined, key))
  if (isPlain(value)) return Object.entries(value).some(([name, item]) => hasReactive(item, name, list))
  return false
}

/** `toValue` of an option, then every ref nested in plain objects and arrays replaced by its value, in a new object. With `getters` (head input) a nested function is called too, except `titleTemplate`. */
export const deepToValue = (source: MaybeRefOrGetter<unknown>, getters = false): unknown =>
  unwrap(toValue(source), getters)
