import { formatUid } from "../shared/authz.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2461 } from "../shared/diagnostics/server/HAMUR_E2461.ts"

export interface EntityRef {
  readonly type: string
  readonly id: string
}

export type CedarRecord = ReadonlyMap<string, Value>

export type Value =
  boolean | bigint | string | EntityRef | CedarSet | CedarRecord | Decimal | IpAddr | Datetime | Duration

export type ValueKind =
  "Bool" | "Long" | "String" | "entity" | "Set" | "Record" | "decimal" | "ipaddr" | "datetime" | "duration"

export class Decimal {
  readonly scaled: bigint
  constructor(scaled: bigint) {
    this.scaled = scaled
  }
}

export class IpAddr {
  readonly version: 4 | 6
  readonly address: bigint
  readonly prefix: number
  constructor(version: 4 | 6, address: bigint, prefix: number) {
    this.version = version
    this.address = address
    this.prefix = prefix
  }
}

export class Datetime {
  readonly ms: bigint
  constructor(ms: bigint) {
    this.ms = ms
  }
}

export class Duration {
  readonly ms: bigint
  constructor(ms: bigint) {
    this.ms = ms
  }
}

export class CedarSet implements Iterable<Value> {
  readonly #items = new Map<string, Value>()
  #key: string | undefined

  constructor(values: Iterable<Value> = []) {
    for (const value of values) {
      const key = keyOf(value)
      if (!this.#items.has(key)) this.#items.set(key, value)
    }
  }

  get size(): number {
    return this.#items.size
  }

  has(value: Value): boolean {
    return this.#items.has(keyOf(value))
  }

  hasKey(key: string): boolean {
    return this.#items.has(key)
  }

  keys(): IterableIterator<string> {
    return this.#items.keys()
  }

  [Symbol.iterator](): IterableIterator<Value> {
    return this.#items.values()
  }

  get key(): string {
    this.#key ??= `set[${[...this.#items.keys()].sort().join(",")}]`
    return this.#key
  }
}

export class CedarEvaluationError extends Error {
  readonly entity: EntityRef | undefined

  constructor(message: string, entity?: EntityRef) {
    super(message)
    this.name = "CedarEvaluationError"
    this.entity = entity
  }
}

export const LONG_MIN = -(2n ** 63n)
export const LONG_MAX = 2n ** 63n - 1n

export const wrongArity = (name: string, arity: number, count: number, variadic = false) =>
  `${name} takes ${variadic ? "at least " : ""}${arity} argument${arity === 1 ? "" : "s"}, found ${count}`

export const fitsLong = (value: bigint) => value >= LONG_MIN && value <= LONG_MAX

export function kindOf(value: Value): ValueKind {
  switch (typeof value) {
    case "boolean":
      return "Bool"
    case "bigint":
      return "Long"
    case "string":
      return "String"
  }
  if (value instanceof CedarSet) return "Set"
  if (value instanceof Map) return "Record"
  if (value instanceof Decimal) return "decimal"
  if (value instanceof IpAddr) return "ipaddr"
  if (value instanceof Datetime) return "datetime"
  if (value instanceof Duration) return "duration"
  if (
    typeof value === "object" &&
    value !== null &&
    typeof (value as EntityRef).type === "string" &&
    typeof (value as EntityRef).id === "string"
  )
    return "entity"
  throw new DiagnosticError(HAMUR_E2461, { value: String(value) })
}

export { formatUid }

export function describe(value: Value): string {
  const kind = kindOf(value)
  return kind === "entity" ? `entity ${formatUid(value as EntityRef)}` : kind
}

export function keyOf(value: Value): string {
  switch (kindOf(value)) {
    case "Bool":
    case "Long":
      return String(value)
    case "String":
      return JSON.stringify(value)
    case "entity":
      return uidKey(value as EntityRef)
    case "Set":
      return (value as CedarSet).key
    case "Record": {
      const entries = [...(value as CedarRecord)].map(([name, item]) => `${JSON.stringify(name)}:${keyOf(item)}`)
      return `record{${entries.sort().join(",")}}`
    }
    case "decimal":
      return `decimal(${(value as Decimal).scaled})`
    case "ipaddr": {
      const ip = value as IpAddr
      return `ip(${ip.version},${ip.address},${ip.prefix})`
    }
    case "datetime":
      return `datetime(${(value as Datetime).ms})`
    case "duration":
      return `duration(${(value as Duration).ms})`
  }
}

export const uidKey = (uid: EntityRef) => `entity(${JSON.stringify(uid.type)},${JSON.stringify(uid.id)})`

export function equals(left: Value, right: Value): boolean {
  if (typeof left !== "object" || typeof right !== "object") return left === right
  return keyOf(left) === keyOf(right)
}
