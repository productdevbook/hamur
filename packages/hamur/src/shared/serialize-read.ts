import { markSettled, settledOf, type Settled } from "./deferred.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2479 } from "./diagnostics/server/HAMUR_E2479.ts"
import { HAMUR_E2480 } from "./diagnostics/server/HAMUR_E2480.ts"

export type Segment = string | number | { entry: number } | { value: number } | { type: string }

export const TYPED = new Set([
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

const TYPE_NAME = /^[A-Za-z_$][\w$]*$/

export function formatPath(root: string, segments: Segment[]): string {
  let out = root
  for (const s of segments) {
    if (typeof s === "number") out += `[${s}]`
    else if (typeof s === "string") out += TYPE_NAME.test(s) ? `.${s}` : `[${JSON.stringify(s)}]`
    else if ("type" in s) out += `.<payload ${s.type}>`
    else out += "entry" in s ? `.<map entry ${s.entry}>` : `.<set value ${s.value}>`
  }
  return out
}

/** One entry of `app/transport.ts`; `encode` returns `false` for a value that is not its type. */
export type Transport = Record<string, { encode(value: unknown): unknown | false; decode(data: any): unknown }>

export type PayloadReducer = (value: unknown) => unknown
export type PayloadReviver = (data: any) => unknown

/** The custom types one serializer call reads besides `#hamur/transport`: an app context's plugin registrations. */
export interface PayloadTypes {
  reducers: Map<string, PayloadReducer>
  revivers: Map<string, PayloadReviver>
  /** Called by `parse` for each `["$P", name, data]` it meets with no reviver; a throw fails the parse. */
  onMissing?: (name: string) => void
  /** `parse` returns every `["$P", name, data]` as a `ReducedValue`, which `stringify` writes back unchanged. */
  keep?: boolean
  /** `parse` returns a `["$P", name, data]` with no reviver as a `ReducedValue`, for `reviveDeferred` once one exists. */
  defer?: boolean
}

/** A custom value read in `keep` or `defer` mode: the build passes payloads through without the app's classes. */
export class ReducedValue {
  readonly name: string
  readonly data: unknown
  constructor(name: string, data: unknown) {
    this.name = name
    this.data = data
  }
}

export function createPayloadTypes(): PayloadTypes {
  return { reducers: new Map(), revivers: new Map() }
}

export const KEEP_PAYLOAD_TYPES: PayloadTypes = { reducers: new Map(), revivers: new Map(), keep: true }

const transport = createPayloadTypes()
let ambient: PayloadTypes | undefined

export function assertPayloadTypeName(name: unknown): asserts name is string {
  if (typeof name !== "string" || !TYPE_NAME.test(name))
    throw new DiagnosticError(HAMUR_E2479, { name: JSON.stringify(name) })
}

export function isTransportType(name: string): boolean {
  return transport.reducers.has(name) || transport.revivers.has(name)
}

/** `#hamur/transport` calls it at load with every `app/transport.ts` of the app and its layers; a later call replaces the table. */
export function setTransport(sources: ReadonlyArray<readonly [file: string, transport: Transport | undefined]>): void {
  const reducers = new Map<string, PayloadReducer>()
  const revivers = new Map<string, PayloadReviver>()
  const files = new Map<string, string>()
  for (const [file, entries] of sources) {
    for (const name of Object.keys(entries ?? {})) {
      assertPayloadTypeName(name)
      const entry = entries![name]!
      if (files.has(name)) throw new Error(`transport "${name}" is defined in ${files.get(name)} and ${file}`)
      if (typeof entry?.encode !== "function" || typeof entry.decode !== "function")
        throw new DiagnosticError(HAMUR_E2480, { name, file })
      files.set(name, file)
      reducers.set(name, (value) => entry.encode(value))
      revivers.set(name, (data) => entry.decode(data))
    }
  }
  transport.reducers = reducers
  transport.revivers = revivers
}

export function transportReducers(): Map<string, PayloadReducer> {
  return transport.reducers
}

/** The client's one app context: `parse` reads its revivers when no `types` is passed; `stringify` never does, since what the client sends is read by a server with only `#hamur/transport`. */
export function setAmbientPayloadTypes(types: PayloadTypes | undefined): void {
  ambient = types
}

/**
 * Replaces, in place, every `ReducedValue` a `defer` parse left in `value`'s plain objects, arrays, maps and sets with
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
    for (const [key, item] of value) value.set(key, swap(item))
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

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function put(out: Record<string, unknown>, key: string, value: unknown): void {
  if (key === "__proto__")
    Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true })
  else out[key] = value
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** `parse` puts here the function that settles the promise of each `["$Q", id]` it read pending. */
export type DeferredRead = Map<number, (settled: Settled) => void>

/** The promises of a `defer` parse fulfilled with a placeholder: `reviveDeferred` resolves them with the revived value. */
const unrevived = new WeakMap<Promise<unknown>, (value: unknown) => void>()

const pendingIds = new WeakMap<Promise<unknown>, number>()

/** The id of `promise` when `parse` read it pending (`["$Q", id]`), the key of its settle function in `DeferredRead`. */
export function pendingIdOf(promise: Promise<unknown>): number | undefined {
  return pendingIds.get(promise)
}

/**
 * With `files`, the tag `["$F", <index>]` is the value at that index; without, it throws as an unknown tag.
 * `["$P", name, data]` goes through the reviver of `#hamur/transport` or `types`; with none, `data` is the value.
 * `["$Q", id, …]` is a `Promise`, marked when settled; a pending one needs `deferred`, which gets its settle function.
 */
export function parse(
  text: string,
  files?: ReadonlyArray<unknown>,
  types: PayloadTypes | undefined = ambient,
  deferred?: DeferredRead,
): unknown {
  return decodeTree(JSON.parse(text), files, types, deferred)
}

function decodeTree(
  tree: unknown,
  files: ReadonlyArray<unknown> | undefined,
  types: PayloadTypes | undefined,
  deferred?: DeferredRead,
): unknown {
  const refs: unknown[] = []

  const revive = (v: unknown[]): unknown => {
    const name = v[1]
    assertPayloadTypeName(name)
    const at = refs.length
    refs.push(undefined)
    const data = decode(v[2])
    if (types?.keep) return (refs[at] = new ReducedValue(name, data))
    const reviver = transport.revivers.get(name) ?? types?.revivers.get(name)
    if (!reviver) {
      types?.onMissing?.(name)
      return (refs[at] = types?.defer ? new ReducedValue(name, data) : data)
    }
    try {
      return (refs[at] = reviver(data))
    } catch (error) {
      throw new TypeError(`payload type "${name}" could not revive its data: ${messageOf(error)}`, { cause: error })
    }
  }

  const promised = (v: unknown[]): Promise<unknown> => {
    const id = v[1]
    if (!Number.isInteger(id) || (id as number) < 0)
      throw new TypeError(`Invalid deferred value id ${JSON.stringify(id) ?? String(id)}`)
    const { promise, resolve, reject } = Promise.withResolvers<unknown>()
    promise.catch(() => {})
    refs.push(promise)
    const settle = (settled: Settled) => {
      markSettled(promise, settled)
      if (settled.status === "fulfilled") resolve(settled.value)
      else reject(settled.reason)
    }
    if (v.length === 2) {
      if (!deferred) throw new TypeError(`Pending deferred value ${id as number} outside a page payload`)
      deferred.set(id as number, settle)
      pendingIds.set(promise, id as number)
      return promise
    }
    if (v[2] !== 0 && v[2] !== 1)
      throw new TypeError(`Invalid deferred value state ${JSON.stringify(v[2]) ?? String(v[2])}`)
    const value = decodeTree(v[3], files, types)
    if (v[2] === 1) settle({ status: "rejected", reason: value })
    else if (value instanceof ReducedValue && types?.defer) {
      markSettled(promise, { status: "fulfilled", value })
      unrevived.set(promise, resolve)
    } else settle({ status: "fulfilled", value })
    return promise
  }

  const decode = (v: unknown): unknown => {
    if (v === null || typeof v !== "object") return v
    if (!Array.isArray(v)) {
      const out: Record<string, unknown> = {}
      refs.push(out)
      for (const key of Object.keys(v)) {
        Object.defineProperty(out, key, {
          value: decode((v as Record<string, unknown>)[key]),
          enumerable: true,
          writable: true,
          configurable: true,
        })
      }
      return out
    }
    const tag = v[0]
    if (typeof tag !== "string" || !tag.startsWith("$")) return decodeItems(v, 0)
    switch (tag) {
      case "$A":
        return decodeItems(v, 1)
      case "$u":
        return undefined
      case "$N":
        return NaN
      case "$I":
        return Infinity
      case "$i":
        return -Infinity
      case "$z":
        return -0
      case "$B":
        return BigInt(v[1] as string)
      case "$R": {
        const id = v[1]
        if (!Number.isInteger(id) || (id as number) < 0 || (id as number) >= refs.length)
          throw new TypeError(`Invalid serializer reference ${JSON.stringify(id) ?? String(id)}`)
        return refs[id as number]
      }
      case "$D": {
        const d = new Date(v[1] === null ? NaN : (v[1] as number))
        refs.push(d)
        return d
      }
      case "$X": {
        const r = new RegExp(v[1] as string, v[2] as string)
        refs.push(r)
        return r
      }
      case "$U": {
        const u = new URL(v[1] as string)
        refs.push(u)
        return u
      }
      case "$M": {
        const m = new Map<unknown, unknown>()
        refs.push(m)
        for (let i = 1; i < v.length; i += 2) {
          const k = decode(v[i])
          m.set(k, decode(v[i + 1]))
        }
        return m
      }
      case "$S": {
        const s = new Set<unknown>()
        refs.push(s)
        for (let i = 1; i < v.length; i++) s.add(decode(v[i]))
        return s
      }
      case "$E": {
        const info = v[1] as {
          name: string
          message: string
          status?: unknown
          statusText?: unknown
          data?: unknown
          fatal?: unknown
          stack?: string
          code?: unknown
        }
        const err = new Error(info.message) as Error & {
          status?: unknown
          statusText?: string
          data?: unknown
          fatal?: boolean
          code?: string
        }
        refs.push(err)
        Object.defineProperty(err, "name", { value: info.name, writable: true, configurable: true })
        if ("status" in info) err.status = decode(info.status)
        if (typeof info.statusText === "string") err.statusText = info.statusText
        if (typeof info.code === "string") err.code = info.code
        if ("data" in info) err.data = decode(info.data)
        if (info.fatal === true) err.fatal = true
        if (typeof info.stack === "string") err.stack = info.stack
        else delete err.stack
        return err
      }
      case "$Y": {
        const buffer = fromBase64(v[1] as string).buffer
        refs.push(buffer)
        return buffer
      }
      case "$T": {
        const bytes = fromBase64(v[2] as string)
        const Ctor = (globalThis as Record<string, unknown>)[v[1] as string] as new (b: ArrayBuffer) => ArrayBufferView
        if (!TYPED.has(v[1] as string)) throw new TypeError(`Unknown typed array "${String(v[1])}"`)
        const view = new Ctor(bytes.buffer)
        refs.push(view)
        return view
      }
      case "$P":
        return revive(v)
      case "$Q":
        return promised(v)
      case "$F":
        if (!files) throw new TypeError(`Unknown serializer tag "${tag}"`)
        if (typeof v[1] !== "number" || !Object.hasOwn(files, v[1]))
          throw new TypeError(`Missing file part f${String(v[1])}`)
        refs.push(files[v[1]])
        return files[v[1]]
      default:
        throw new TypeError(`Unknown serializer tag "${tag}"`)
    }
  }

  const decodeItems = (v: unknown[], from: number): unknown[] => {
    const out: unknown[] = []
    refs.push(out)
    for (let i = from; i < v.length; i++) out.push(decode(v[i]))
    return out
  }

  return decode(tree)
}
