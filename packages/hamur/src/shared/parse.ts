import { markSettled, type Settled } from "./deferred.ts"
import {
  ambientPayloadTypes,
  assertPayloadTypeName,
  messageOf,
  ReducedValue,
  transport,
  TYPED,
  type DecodeGuard,
  type PayloadTypes,
} from "./payload-types.ts"

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** `parse` puts here the function that settles the promise of each `["$Q", id]` it read pending. */
export type DeferredRead = Map<number, (settled: Settled) => void>

/** The promises of a `defer` parse fulfilled with a placeholder: `reviveDeferred` resolves them with the revived value. */
export const unrevived = new WeakMap<Promise<unknown>, (value: unknown) => void>()

const pendingIds = new WeakMap<Promise<unknown>, [id: number, settles: DeferredRead]>()

/** The id of `promise` when `parse` read it pending (`["$Q", id]`), the key of its settle function in `DeferredRead`. */
export function pendingIdOf(promise: Promise<unknown>): number | undefined {
  return pendingIds.get(promise)?.[0]
}

/**
 * Takes over a `promise` that `parse` read pending: `given` gets what the document says of it, and only the function returned
 * settles it. `undefined` once it settled.
 */
export function takePending(
  promise: Promise<unknown>,
  given: (settled: Settled) => void,
): ((settled: Settled) => void) | undefined {
  const [id, settles] = pendingIds.get(promise) ?? []
  const settle = settles?.get(id!)
  if (settle) settles!.set(id!, given)
  return settle
}

/**
 * With `files`, the tag `["$F", <index>]` is the value at that index; without, it throws as an unknown tag.
 * `["$P", name, data]` goes through the reviver of `#hamur/transport` or `types`; with none, `data` is the value.
 * `["$Q", id, …]` is a `Promise`, marked when settled; a pending one needs `deferred`, which gets its settle function.
 */
export function parse(
  text: string,
  files?: ReadonlyArray<unknown>,
  types: PayloadTypes | undefined = ambientPayloadTypes(),
  deferred?: DeferredRead,
): unknown {
  return decodeTree(JSON.parse(text), files, types, deferred, types?.guard?.())
}

function decodeTree(
  tree: unknown,
  files: ReadonlyArray<unknown> | undefined,
  types: PayloadTypes | undefined,
  deferred?: DeferredRead,
  guard?: DecodeGuard,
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
      pendingIds.set(promise, [id as number, deferred])
      return promise
    }
    if (v[2] !== 0 && v[2] !== 1)
      throw new TypeError(`Invalid deferred value state ${JSON.stringify(v[2]) ?? String(v[2])}`)
    const value = decodeTree(v[3], files, types, undefined, guard)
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

  const decode = guard ? guard(read, refs) : read

  return decode(tree)
}
