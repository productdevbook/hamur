import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2479 } from "./diagnostics/server/HAMUR_E2479.ts"

export const TYPE_NAME = /^[A-Za-z_$][\w$]*$/

/** The `Symbol.toStringTag` of each typed array a payload may hold. */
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
  /** Called once by `parse`; what it returns wraps the decoder of each tree the parse reads. */
  guard?: () => DecodeGuard
}

/** Wraps the decoder of one tree: `read` decodes one value, calling the wrapped decoder for its children; `refs` holds what each `$R` index names. */
export type DecodeGuard = (read: (value: unknown) => unknown, refs: readonly unknown[]) => (value: unknown) => unknown

/** The deepest a handler call's input may be, counting each object, array or tagged value as one level. */
export const MAX_INPUT_DEPTH = 128
/** The most values the `$R` references of a handler call's input may add when the value is walked as a tree. */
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

export const transport = createPayloadTypes()
let ambient: PayloadTypes | undefined

export const ambientPayloadTypes = () => ambient

export function assertPayloadTypeName(name: unknown): asserts name is string {
  if (typeof name !== "string" || !TYPE_NAME.test(name))
    throw new DiagnosticError(HAMUR_E2479, { name: JSON.stringify(name) })
}

export function isTransportType(name: string): boolean {
  return transport.reducers.has(name) || transport.revivers.has(name)
}

/** The client's one app context: `parse` reads its revivers when no `types` is passed; `stringify` never does, since what the client sends is read by a server with only `#hamur/transport`. */
export function setAmbientPayloadTypes(types: PayloadTypes | undefined): void {
  ambient = types
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function put(out: Record<string, unknown>, key: string, value: unknown): void {
  if (key === "__proto__")
    Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true })
  else out[key] = value
}
