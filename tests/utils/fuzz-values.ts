import { settledOf } from "../../packages/hamur/src/shared/deferred.ts"

/** A JSON value, as a generator draws it and the corpus stores it. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const PROTOTYPES: object[] = [
  Object.prototype,
  Array.prototype,
  Function.prototype,
  Map.prototype,
  Set.prototype,
  Error.prototype,
  Date.prototype,
  Promise.prototype,
]
const BASELINE = PROTOTYPES.map((proto) => new Set(Reflect.ownKeys(proto)))

/** Throws when a key was added to a built-in prototype since this module loaded. */
export function assertNoPollution(): void {
  PROTOTYPES.forEach((proto, index) => {
    const added = Reflect.ownKeys(proto).filter((key) => !BASELINE[index]!.has(key))
    if (added.length)
      throw new Error(
        `${String(added[0])} reached ${(proto as { constructor: { name: string } }).constructor.name}.prototype`,
      )
  })
}

const TYPED = new Set([
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
])

/** The name of what `value` is, as the formats below list it; `other` for anything none of them allows. */
export function kindOf(value: unknown): string {
  if (value === null) return "null"
  if (typeof value !== "object") return typeof value
  if (Array.isArray(value)) return Object.getPrototypeOf(value) === Array.prototype ? "array" : "other"
  const proto = Object.getPrototypeOf(value)
  if (proto === Object.prototype) return "object"
  if (proto === null) return "null-prototype object"
  if (value instanceof File) return "File"
  if (value instanceof Blob) return "Blob"
  for (const type of [Date, RegExp, URL, Map, Set, Error, ArrayBuffer, FormData, Promise])
    if (proto === type.prototype) return type.name
  if (ArrayBuffer.isView(value) && TYPED.has(proto?.constructor?.name)) return "typed array"
  return `other (${proto?.constructor?.name ?? "no constructor"})`
}

/** The input of a handler call may hold every type the serializer reads; a plain `Error` stands for any error name. */
export const INPUT_KINDS = new Set([
  "undefined",
  "null",
  "boolean",
  "number",
  "string",
  "bigint",
  "array",
  "object",
  "Date",
  "RegExp",
  "URL",
  "Map",
  "Set",
  "Error",
  "ArrayBuffer",
  "typed array",
  "Promise",
  "File",
  "Blob",
  "FormData",
])
export const JSON_KINDS = new Set(["null", "boolean", "number", "string", "array", "object"])
export const FORM_KINDS = new Set(["undefined", "boolean", "number", "string", "array", "object", "File"])

function children(value: object): unknown[] {
  if (value instanceof Map) return [...value].flat()
  if (value instanceof Set) return [...value]
  if (value instanceof Promise) {
    const settled = settledOf(value)
    return settled ? [settled.status === "fulfilled" ? settled.value : settled.reason] : []
  }
  if (value instanceof Error) {
    const { status, data } = value as Error & { status?: unknown; data?: unknown }
    return [status, data]
  }
  if (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype) {
    return Object.keys(value).map((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!
      if (!("value" in descriptor)) throw new Error(`the key ${JSON.stringify(key)} is an accessor`)
      return descriptor.value
    })
  }
  return []
}

/**
 * Walks `value` as a tree, every shared value as often as it is reached: throws on a kind outside `kinds`, a cycle,
 * more than `maxDepth` levels or more than `maxSize` values, an array's holes counted. Each object, array or other object value is a level.
 */
export function walkTree(value: unknown, kinds: ReadonlySet<string>, maxDepth: number, maxSize: number): void {
  const open = new Set<object>()
  let size = 0
  const visit = (item: unknown, depth: number) => {
    if (++size > maxSize) throw new Error(`more than ${maxSize} values when walked as a tree`)
    const kind = kindOf(item)
    if (!kinds.has(kind)) throw new Error(`a value of kind ${kind}`)
    if (item === null || typeof item !== "object") return
    if (depth + 1 > maxDepth) throw new Error(`a value deeper than ${maxDepth}`)
    if (open.has(item)) throw new Error("a cycle")
    open.add(item)
    if (Array.isArray(item)) {
      const holes = item.length - Object.keys(item).filter((key) => String(Number(key)) === key).length
      if ((size += holes) > maxSize) throw new Error(`an array of length ${item.length}`)
    }
    for (const child of children(item)) visit(child, depth + 1)
    open.delete(item)
  }
  visit(value, 0)
}

/** How many values a JSON tree holds, counted without recursion so that any depth can be counted. */
export function countJson(tree: unknown): number {
  let count = 0
  const stack = [tree]
  while (stack.length) {
    const item = stack.pop()
    count++
    if (item !== null && typeof item === "object") for (const child of Object.values(item)) stack.push(child)
  }
  return count
}

/** `levels` arrays around `leaf`, built without recursion. */
export function nestedJson(levels: number, leaf: Json = 0): Json {
  let value = leaf
  for (let i = 0; i < levels; i++) value = [value]
  return value
}
