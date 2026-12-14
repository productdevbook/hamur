import { markSettled, settledOf, type Settled } from "./deferred.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2479 } from "./diagnostics/server/HAMUR_E2479.ts"
import { HAMUR_E2480 } from "./diagnostics/server/HAMUR_E2480.ts"
import { HAMUR_E2481 } from "./diagnostics/server/HAMUR_E2481.ts"

type Segment = string | number | { entry: number } | { value: number } | { type: string }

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
  /** `parse` refuses a value deeper than `MAX_INPUT_DEPTH`, a `$R` cycle, and `$R` references past `MAX_INPUT_REPEATS`. */
  bounded?: boolean
}

/** The deepest a bounded `parse` reads a value, counting each object, array or tagged value as one level. */
export const MAX_INPUT_DEPTH = 128
/** The most values the `$R` references of a bounded `parse` may add when the value is walked as a tree. */
export const MAX_INPUT_REPEATS = 100_000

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

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

function put(out: Record<string, unknown>, key: string, value: unknown): void {
  if (key === "__proto__")
    Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true })
  else out[key] = value
}

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Throws when `value` was passed to `taint`; `path` names where the serializer met it. */
export type TaintCheck = (value: object | string, path: () => string) => void

/** The server function codec: `File`, `Blob` and `FormData` travel as multipart parts, `["$F", <index>]` in the text. */
export interface FileParts {
  files: Array<Blob | FormData>
}

/**
 * The deferred values a page payload may write as `$Q`, by promise; `stringify` adds each id it wrote pending to
 * `pending`. An id in `unsettled` is written pending even when it has settled since: the render showed it pending.
 */
export interface DeferredWrite {
  ids: ReadonlyMap<PromiseLike<unknown>, number>
  pending?: number[]
  unsettled?: ReadonlySet<number>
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
 * Serializes to JSON text. Values JSON cannot hold become tagged arrays whose first item is a `$`-prefixed string;
 * a real array that starts with such a string is prefixed with `"$A"`. `<`, U+2028 and U+2029 are escaped, so the
 * output can sit inside a `<script type="application/json">` body as it is. Throws on functions, symbols and class
 * instances, naming the path from `root`; with `parts`, a `File`, `Blob` or `FormData` is pushed to `parts.files`.
 * A value a reducer of `#hamur/transport` or `types` claims is written `["$P", name, data]`. With `taint`, every
 * object visited and every string written (keys and error messages too) goes through it first. A promise is
 * written `["$Q", id, …]` only when `deferred` lists it, settled when `markSettled` marked it.
 */
export function stringify(
  value: unknown,
  root = "data",
  parts?: FileParts,
  types?: PayloadTypes,
  taint?: TaintCheck,
  deferred?: DeferredWrite,
): string {
  const tree =
    !parts && !taint && !deferred && !transport.reducers.size && !types?.reducers.size && isPlainTree(value)
      ? value
      : encodeTree(value, root, parts, types, taint, deferred)
  return JSON.stringify(tree).replace(/[<\u2028\u2029]/g, (char) => ESCAPED[char]!)
}

/** True when `encodeTree` would return `value` itself: JSON-only data in which no object appears twice. */
function isPlainTree(value: unknown): boolean {
  const seen = new Set<object>()
  const walk = (v: unknown): boolean => {
    switch (typeof v) {
      case "string":
      case "boolean":
        return true
      case "number":
        return Number.isFinite(v) && (v !== 0 || 1 / v > 0)
      case "object":
        break
      default:
        return false
    }
    if (v === null) return true
    const obj = v as Record<string, unknown>
    if (seen.has(obj) || obj.toJSON !== undefined) return false
    seen.add(obj)
    if (Array.isArray(obj)) {
      const first = obj[0]
      if (typeof first === "string" && first.startsWith("$")) return false
      for (let i = 0; i < obj.length; i++) if (!walk(obj[i])) return false
      return true
    }
    if (ArrayBuffer.isView(obj)) return false
    const proto = Object.getPrototypeOf(obj)
    if (proto !== Object.prototype && proto !== null) return false
    if (Object.getOwnPropertySymbols(obj).length) return false
    const keys = Object.keys(obj)
    for (let i = 0; i < keys.length; i++) if (!walk(obj[keys[i]!])) return false
    return true
  }
  return walk(value)
}

function encodeTree(
  value: unknown,
  root: string,
  parts: FileParts | undefined,
  types: PayloadTypes | undefined,
  taint: TaintCheck | undefined,
  deferred?: DeferredWrite,
): unknown {
  const seen = new Map<object, number>()
  const path: Segment[] = []
  let depth = 0
  const reducers = [...transport.reducers, ...(types?.reducers ?? [])]
  const reducing = new Map<number, string>()

  const where = () => formatPath(root, path.slice(0, depth))
  const fail = (what: string): never => {
    throw new DiagnosticError(HAMUR_E2481, { what, where: where() })
  }

  const encode = (v: unknown): unknown => {
    switch (typeof v) {
      case "string":
        taint?.(v, where)
        return v
      case "boolean":
        return v
      case "number":
        if (Number.isNaN(v)) return ["$N"]
        if (v === Infinity) return ["$I"]
        if (v === -Infinity) return ["$i"]
        if (v === 0 && 1 / v < 0) return ["$z"]
        return v
      case "undefined":
        return ["$u"]
      case "bigint":
        return ["$B", v.toString()]
      case "function":
        return fail("a function")
      case "symbol":
        return fail("a symbol")
    }
    if (v === null) return null
    const obj = v as object
    const id = seen.get(obj)
    if (id !== undefined) {
      const name = reducing.get(id)
      if (name !== undefined) fail(`a reference to the payload type "${name}" value inside its own data`)
      return ["$R", id]
    }
    const own = seen.size
    seen.set(obj, own)
    taint?.(obj, where)

    if (obj instanceof Promise) {
      const tag = deferred?.ids.get(obj)
      if (tag === undefined) return fail("a Promise")
      const settled = deferred!.unsettled?.has(tag) ? undefined : settledOf(obj)
      if (!settled) {
        deferred!.pending?.push(tag)
        return ["$Q", tag]
      }
      const fulfilled = settled.status === "fulfilled"
      return [
        "$Q",
        tag,
        fulfilled ? 0 : 1,
        encodeTree(fulfilled ? settled.value : settled.reason, where(), parts, types, taint),
      ]
    }
    if (obj instanceof ReducedValue) return reduced(own, obj.name, obj.data)
    for (const [name, reduce] of reducers) {
      let data: unknown
      try {
        data = reduce(obj)
      } catch (error) {
        throw new TypeError(`payload type "${name}" could not reduce the value at ${where()}: ${messageOf(error)}`, {
          cause: error,
        })
      }
      if (data !== false) return reduced(own, name, data)
    }

    if (Array.isArray(obj)) {
      let out: unknown[] | undefined = typeof obj[0] === "string" && obj[0].startsWith("$") ? ["$A"] : undefined
      for (let i = 0; i < obj.length; i++) {
        path[depth++] = i
        const item = obj[i]
        const encoded = encode(item)
        depth--
        if (out) out.push(encoded)
        else if (encoded !== item) {
          out = obj.slice(0, i)
          out.push(encoded)
        }
      }
      return out ?? obj
    }
    if (obj instanceof Date) return ["$D", Number.isNaN(obj.getTime()) ? null : obj.getTime()]
    if (obj instanceof RegExp) return ["$X", obj.source, obj.flags]
    if (typeof URL !== "undefined" && obj instanceof URL) return ["$U", obj.href]
    if (obj instanceof Map) {
      const out: unknown[] = ["$M"]
      let i = 0
      for (const [k, val] of obj) {
        path[depth++] = { entry: i }
        out.push(encode(k), encode(val))
        depth--
        i++
      }
      return out
    }
    if (obj instanceof Set) {
      const out: unknown[] = ["$S"]
      let i = 0
      for (const item of obj) {
        path[depth++] = { value: i++ }
        out.push(encode(item))
        depth--
      }
      return out
    }
    if (obj instanceof Error) {
      const err = obj as Error & {
        status?: unknown
        statusText?: unknown
        data?: unknown
        fatal?: unknown
        code?: unknown
      }
      if (taint)
        for (const text of [
          err.name,
          err.message,
          err.statusText,
          (import.meta as { dev?: boolean }).dev ? err.stack : undefined,
        ])
          if (typeof text === "string") taint(text, where)
      const info: Record<string, unknown> = { name: err.name, message: err.message }
      if (err.status !== undefined) {
        path[depth++] = "status"
        info.status = encode(err.status)
        depth--
      }
      if (typeof err.statusText === "string" && err.name === "HamurError") info.statusText = err.statusText
      if (typeof err.code === "string" && err.name === "HamurError") info.code = err.code
      if (err.data !== undefined) {
        path[depth++] = "data"
        info.data = encode(err.data)
        depth--
      }
      if (err.fatal === true) info.fatal = true
      if ((import.meta as { dev?: boolean }).dev && typeof err.stack === "string") info.stack = err.stack
      return ["$E", info]
    }
    if (
      parts &&
      ((typeof Blob !== "undefined" && obj instanceof Blob) ||
        (typeof FormData !== "undefined" && obj instanceof FormData))
    ) {
      return ["$F", parts.files.push(obj as Blob | FormData) - 1]
    }
    if (obj instanceof ArrayBuffer) return ["$Y", toBase64(new Uint8Array(obj))]
    if (ArrayBuffer.isView(obj)) {
      const kind = (obj as { [Symbol.toStringTag]?: string })[Symbol.toStringTag] ?? ""
      if (!TYPED.has(kind)) return fail(`a ${kind || "view"}`)
      return ["$T", kind, toBase64(new Uint8Array(obj.buffer, obj.byteOffset, obj.byteLength))]
    }
    const proto = Object.getPrototypeOf(obj)
    if (proto !== Object.prototype && proto !== null) {
      return fail(`an instance of ${(proto.constructor as { name?: string } | undefined)?.name || "a class"}`)
    }
    let out: Record<string, unknown> | undefined
    const keys = Object.keys(obj)
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!
      taint?.(key, where)
      path[depth++] = key
      const item = (obj as Record<string, unknown>)[key]
      const encoded = encode(item)
      depth--
      if (!out && encoded !== item) {
        out = {}
        for (let j = 0; j < i; j++) put(out, keys[j]!, (obj as Record<string, unknown>)[keys[j]!])
      }
      if (out) put(out, key, encoded)
    }
    return out ?? obj
  }

  const reduced = (id: number, name: string, data: unknown): unknown[] => {
    reducing.set(id, name)
    path[depth++] = { type: name }
    const encoded = encode(data)
    depth--
    reducing.delete(id)
    return ["$P", name, encoded]
  }

  return encode(value)
}

const ESCAPED: Record<string, string> = { "<": "\\u003c", "\u2028": "\\u2028", "\u2029": "\\u2029" }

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
  return decodeTree(JSON.parse(text), files, types, deferred, types?.bounded ? newBound() : undefined)
}

/** What a bounded parse has read so far, shared with the trees of its settled `$Q` values. */
interface Bound {
  depth: number
  deepest: number
  walked: number
  repeats: number
}

const newBound = (): Bound => ({ depth: 0, deepest: 0, walked: 0, repeats: 0 })

function decodeTree(
  tree: unknown,
  files: ReadonlyArray<unknown> | undefined,
  types: PayloadTypes | undefined,
  deferred?: DeferredRead,
  bound?: Bound,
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
    const value = decodeTree(v[3], files, types, undefined, bound)
    if (v[2] === 1) settle({ status: "rejected", reason: value })
    else if (value instanceof ReducedValue && types?.defer) {
      markSettled(promise, { status: "fulfilled", value })
      unrevived.set(promise, resolve)
    } else settle({ status: "fulfilled", value })
    return promise
  }

  const read = (v: unknown): unknown => {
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

  /** Each value a ref stands for, once read: how many values it is as a tree, and how many levels deep. */
  const sizes: number[] = []
  const heights: number[] = []

  const decode = !bound
    ? read
    : (v: unknown): unknown => {
        if (v === null || typeof v !== "object") {
          bound.walked++
          return v
        }
        if (Array.isArray(v) && v[0] === "$R") {
          const value = read(v)
          const id = v[1] as number
          const size = sizes[id]
          if (size === undefined) throw new TypeError(`Serializer reference ${id} names a value still being read`)
          bound.walked += size
          bound.repeats += size
          if (bound.repeats > MAX_INPUT_REPEATS)
            throw new TypeError(`Serializer references repeat more than ${MAX_INPUT_REPEATS} values`)
          const reach = bound.depth + heights[id]!
          if (reach > MAX_INPUT_DEPTH) throw new TypeError(`Serializer value nested deeper than ${MAX_INPUT_DEPTH}`)
          bound.deepest = Math.max(bound.deepest, reach)
          return value
        }
        bound.walked++
        if (++bound.depth > MAX_INPUT_DEPTH)
          throw new TypeError(`Serializer value nested deeper than ${MAX_INPUT_DEPTH}`)
        const at = refs.length
        const start = bound.walked
        const outer = bound.deepest
        bound.deepest = bound.depth
        const value = read(v)
        if (refs.length > at) {
          sizes[at] = bound.walked - start + 1
          heights[at] = bound.deepest - bound.depth + 1
        }
        bound.deepest = Math.max(outer, bound.deepest)
        bound.depth--
        return value
      }

  return decode(tree)
}
