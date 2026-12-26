import { markSettled, settledOf } from "./deferred.ts"
import { unrevived } from "./parse.ts"
import { messageOf, put, ReducedValue, type PayloadTypes } from "./payload-types.ts"

/**
 * Replaces, in place, every `ReducedValue` a `defer` parse left in `value`'s plain objects, arrays, maps, errors and sets with
 * what the reviver of `types` makes of it, or with its data (calling `onMissing`) when there is none. `memo` maps each
 * placeholder to its value, so a shared one becomes one instance; the returned value stands for `value` itself.
 */
export function reviveDeferred(
  value: unknown,
  types: PayloadTypes,
  memo: Map<ReducedValue, unknown> = new Map(),
  seen: Set<object> = new Set(),
): unknown {
  if (value instanceof ReducedValue) {
    if (memo.has(value)) return memo.get(value)
    const data = reviveDeferred(value.data, types, memo, seen)
    const reviver = types.revivers.get(value.name)
    if (!reviver) types.onMissing?.(value.name)
    let out: unknown
    try {
      out = reviver ? reviver(data) : data
    } catch (error) {
      throw new TypeError(`payload type "${value.name}" could not revive its data: ${messageOf(error)}`, {
        cause: error,
      })
    }
    memo.set(value, out)
    return out
  }
  if (value === null || typeof value !== "object" || seen.has(value)) return value
  seen.add(value)
  if (value instanceof Promise) {
    const settled = settledOf(value)
    if (settled?.status !== "fulfilled") return value
    const revived = reviveDeferred(settled.value, types, memo, seen)
    markSettled(value, { status: "fulfilled", value: revived })
    unrevived.get(value)?.(revived)
    unrevived.delete(value)
    return value
  }
  const swap = (item: unknown) => reviveDeferred(item, types, memo, seen)
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = swap(value[i])
  } else if (value instanceof Map) {
    const entries = [...value]
    const next = entries.map(([key, item]) => [swap(key), swap(item)] as const)
    if (next.some(([key], i) => key !== entries[i]![0])) value.clear()
    for (const [key, item] of next) value.set(key, item)
  } else if (value instanceof Error) {
    if ("data" in value) value.data = swap(value.data)
  } else if (value instanceof Set) {
    const items = [...value]
    const next = items.map(swap)
    if (next.some((item, i) => item !== items[i])) {
      value.clear()
      for (const item of next) value.add(item)
    }
  } else if (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) {
    for (const key of Object.keys(value))
      put(value as Record<string, unknown>, key, swap((value as Record<string, unknown>)[key]))
  }
  return value
}
