import { createSqlFragment, sqlFragment, DiagnosticError } from "hamur/server/internal"
import type { Dialect, SqlFragment, SqlValue } from "../types.ts"
import { HAMUR_E5557 } from "../diagnostics/HAMUR_E5557.ts"

const JSON_TABLE: Record<Dialect, string> = { sqlite: "json_each", mysql: "JSON_TABLE", postgres: "" }

function bind(method: string, dialect: Dialect, value: unknown, position: number): unknown {
  const refuse = (what: string) => new TypeError(`db.${method} value ${position} is ${what}`)
  if (value === null || typeof value === "string" || typeof value === "bigint") return value
  if (typeof value === "number") {
    if (Number.isNaN(value)) throw refuse("NaN")
    return value
  }
  if (value === undefined) throw refuse("undefined; pass null")
  if (typeof value === "boolean") return dialect === "postgres" ? value : value ? 1 : 0
  if (value instanceof Date) return dialect === "sqlite" ? value.toISOString() : value
  if (value instanceof Uint8Array) return value
  if (Array.isArray(value)) {
    if (dialect !== "postgres")
      throw refuse(
        `an array, which ${dialect} cannot bind; bind one value per placeholder or JSON with ${JSON_TABLE[dialect]}`,
      )
    return value.map((item) => bind(method, dialect, item, position))
  }
  if (typeof value === "object") throw refuse("an object; bind JSON.stringify(value) for a json column")
  throw refuse(`a ${typeof value}`)
}

export interface Compiled {
  text: string
  values: readonly SqlValue[]
  /** The values as the dialect binds them. */
  params: unknown[]
  refused?: Refused
}

/** The error a caller gets for the `error` the database answered. */
export type Refused = (error: unknown) => unknown

const refusals = new WeakMap<SqlFragment, Refused>()

/** `fragment`, whose values come from a request: `refused` maps the error of every query it is part of. */
export function onRefused(fragment: SqlFragment, refused: Refused): SqlFragment {
  refusals.set(fragment, refused)
  return fragment
}

const make = createSqlFragment(() => ({ text: "", values: [] }))[sqlFragment]
const apply = Reflect.apply

/** A fragment Hamur made; an object that only carries a function under the symbol is an ordinary value. */
function fragmentOf(value: unknown): (SqlFragment & { readonly dialect?: Dialect }) | undefined {
  if (typeof value !== "object" || value === null) return undefined
  return (value as Partial<SqlFragment>)[sqlFragment] === make
    ? (value as SqlFragment & { readonly dialect?: Dialect })
    : undefined
}

/**
 * The template's text with a placeholder per value, and the values bound in order; no app value ever becomes
 * text. A `SqlFragment` is spliced as its text, its values bound at its place.
 */
export function compile(
  method: string,
  name: string,
  dialect: Dialect,
  strings: TemplateStringsArray,
  values: readonly unknown[],
): Compiled {
  const given: SqlValue[] = []
  const params: unknown[] = []
  let text = strings[0] ?? ""
  let refused: Refused | undefined
  for (let index = 1; index < strings.length; index++) {
    const value = values[index - 1]
    const fragment = fragmentOf(value)
    if (fragment) {
      if (fragment.dialect !== undefined && fragment.dialect !== dialect)
        throw new DiagnosticError(HAMUR_E5557, { method, index, dialect: fragment.dialect, name, dialect2: dialect })
      refused ??= refusals.get(fragment)
      const piece = apply(make, fragment, [dialect, params.length + 1])
      for (const item of piece.values) {
        params.push(bind(method, dialect, item, index))
        given.push(item)
      }
      text += piece.text
    } else {
      params.push(bind(method, dialect, value, index))
      given.push(value as SqlValue)
      text += dialect === "postgres" ? `$${params.length}` : "?"
    }
    text += strings[index]
  }
  return { text, values: Object.freeze(given), params, ...(refused ? { refused } : {}) }
}
