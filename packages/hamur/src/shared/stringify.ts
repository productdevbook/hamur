import { settledOf } from "./deferred.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2481 } from "./diagnostics/server/HAMUR_E2481.ts"
import { messageOf, put, ReducedValue, transport, TYPE_NAME, TYPED, type PayloadTypes } from "./payload-types.ts"

type Segment = string | number | { entry: number } | { value: number } | { type: string }

// Reads without input use this exact key, independent of reducers and request state.
const UNDEFINED_TAG = ["$u"]
const UNDEFINED_TEXT = JSON.stringify(UNDEFINED_TAG)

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

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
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
  if (value === undefined) return UNDEFINED_TEXT
  const tree =
    !parts && !taint && !deferred && !transport.reducers.size && !types?.reducers.size && isPlainTree(value)
      ? value
      : encodeTree(value, root, parts, types, taint, deferred)
  return jsonText(tree)
}

/** A delayed write must use the built-in codec even if a transport was installed since. */
export function stringifyBuiltIn(value: unknown): string {
  return jsonText(encodeTree(value, "data", undefined, undefined, undefined, undefined, []))
}

function jsonText(tree: unknown): string {
  const text = JSON.stringify(tree)
  if (!text.includes("<") && !text.includes("\u2028") && !text.includes("\u2029")) return text
  return text.replace(/[<\u2028\u2029]/g, (char) => ESCAPED[char]!)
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
  reducers = [...transport.reducers, ...(types?.reducers ?? [])],
): unknown {
  const seen = new Map<object, number>()
  const path: Segment[] = []
  let depth = 0
  let reducing: Map<number, string> | undefined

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
        return UNDEFINED_TAG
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
      const name = reducing?.get(id)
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
    for (let i = 0; i < reducers.length; i++) {
      const [name, reduce] = reducers[i]!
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
    const proto = Object.getPrototypeOf(obj)
    if ((proto === Object.prototype || proto === null) && !ArrayBuffer.isView(obj))
      return record(obj as Record<string, unknown>)
    return special(obj, proto)
  }

  const special = (obj: object, proto: object | null): unknown => {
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
    return fail(`an instance of ${(proto?.constructor as { name?: string } | undefined)?.name || "a class"}`)
  }

  const record = (obj: Record<string, unknown>): unknown => {
    let out: Record<string, unknown> | undefined
    const keys = Object.keys(obj)
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!
      taint?.(key, where)
      const item = obj[key]
      if (typeof item === "string") {
        if (taint) {
          path[depth++] = key
          taint(item, where)
          depth--
        }
        if (out) put(out, key, item)
        continue
      }
      if (
        item === null ||
        typeof item === "boolean" ||
        (typeof item === "number" && Number.isFinite(item) && !Object.is(item, -0))
      ) {
        if (out) put(out, key, item)
        continue
      }
      path[depth++] = key
      const encoded = encode(item)
      depth--
      if (!out && encoded !== item) {
        out = {}
        for (let j = 0; j < i; j++) put(out, keys[j]!, obj[keys[j]!])
      }
      if (out) put(out, key, encoded)
    }
    return out ?? obj
  }

  const reduced = (id: number, name: string, data: unknown): unknown[] => {
    ;(reducing ??= new Map()).set(id, name)
    path[depth++] = { type: name }
    const encoded = encode(data)
    depth--
    reducing.delete(id)
    return ["$P", name, encoded]
  }

  return encode(value)
}

const ESCAPED: Record<string, string> = { "<": "\\u003c", "\u2028": "\\u2028", "\u2029": "\\u2029" }
