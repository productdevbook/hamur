import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2308 } from "../../shared/diagnostics/texts/server.ts"
import type { CedarType, ResolvedEntityType } from "../../authz/validate.ts"
import type { EntityRef, EntityTypeName } from "../../shared/authz.ts"
import { createSqlFragment, type SqlFragment } from "../sql-fragment.ts"
import type { EntitySource } from "./define.ts"

type Dialect = "sqlite" | "postgres" | "mysql"
type Join = { table: string; key: string; value: string }
type Row = Record<string, unknown>

/** The part of `@hamur/db`'s `Database` a table source calls. */
interface TableDatabase {
  readonly dialect: Dialect
  sql(strings: TemplateStringsArray, ...values: SqlFragment[]): PromiseLike<Row[]>
}

/** The mapping `tableEntities` takes. */
export interface TableOptions {
  table: string
  id?: string
  attributes: Record<
    string,
    string | { column: string; entity?: string; boolean?: true } | { join: Join; entity?: string }
  >
  parents?: Record<string, string | undefined>
  ancestors?: { table: string; id: string; type: string; ancestor: string }
}

interface LoadedEntity {
  id: string
  attrs: Record<string, unknown>
  parents: EntityRef[]
}

export interface TableAttribute {
  readonly column?: string
  readonly join?: Join
  readonly entity?: string
  readonly boolean?: true
}

const BATCH = 500
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/
const INTEGER = /^(?:0|-?[1-9][0-9]{0,18})$/
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const isLong = (text: string) => INTEGER.test(text) && BigInt.asIntN(64, BigInt(text)) === BigInt(text)
/** Postgres compares a text with none of these types, so an id is cast to the column's; only its canonical text can be the column's value. */
const POSTGRES_ID_TYPES: Record<string, { cast: string; holds(id: string): boolean } | undefined> = Object.fromEntries([
  ...["smallint", "integer", "bigint"].map((type) => [type, { cast: "BIGINT", holds: isLong }]),
  ["uuid", { cast: "UUID", holds: (id: string) => UUID.test(id) }],
])

export function checkIdentifier(name: unknown, what: string): string {
  if (typeof name !== "string" || !IDENTIFIER.test(name))
    throw new DiagnosticError(HAMUR_E2308, { what, name: String(JSON.stringify(name)) })
  return name
}

/** Writes SQL of one dialect with bound values; the values are bound in the order the text names them. */
export class SqlWriter {
  readonly dialect: Dialect
  readonly values: Array<string | bigint> = []
  readonly #first: number

  constructor(dialect: Dialect, firstIndex: number) {
    this.dialect = dialect
    this.#first = firstIndex
  }

  name(name: string): string {
    const quote = this.dialect === "mysql" ? "`" : '"'
    return name
      .split(".")
      .map((segment) => `${quote}${segment}${quote}`)
      .join(".")
  }

  bind(value: string | bigint): string {
    this.values.push(value)
    return this.dialect === "postgres" ? `$${this.#first + this.values.length - 1}` : "?"
  }

  /** A column as the text its entity holds. */
  text(column: string): string {
    return this.dialect === "mysql" ? `CONVERT(${column} USING utf8mb4)` : `CAST(${column} AS TEXT)`
  }

  /** That text to compare byte by byte, whatever the column's collation. */
  exact(column: string): string {
    if (this.dialect === "mysql") return `CAST(${this.text(column)} AS BINARY)`
    return `${this.text(column)} COLLATE ${this.dialect === "postgres" ? '"C"' : "BINARY"}`
  }

  /** The column's number when its text is one `isLong` takes, else NULL. */
  long(column: string): string {
    const text = this.exact(column)
    if (this.dialect === "postgres") {
      const number = `CAST(CASE WHEN ${text} ~ '^(0|-?[1-9][0-9]{0,18})$' THEN ${text} END AS NUMERIC)`
      return `(CASE WHEN ${number} BETWEEN -9223372036854775808 AND 9223372036854775807 THEN ${number} END)`
    }
    const number = `CAST(${this.text(column)} AS ${this.dialect === "mysql" ? "SIGNED" : "INTEGER"})`
    return `(CASE WHEN ${text} = ${this.exact(number)} THEN ${number} END)`
  }

  /** The column's Bool when its text is one `toBool` takes, else NULL. */
  bool(column: string, numeric: boolean): string {
    const is = (text: string, value: string) => ` WHEN '${text}' THEN ${value}`
    const numbers = numeric ? is("1", "TRUE") + is("0", "FALSE") : ""
    return `(CASE ${this.exact(column)}${is("true", "TRUE")}${is("false", "FALSE")}${numbers} END)`
  }

  bindText(value: string): string {
    if (this.dialect === "mysql") return `CAST(CONVERT(${this.bind(value)} USING utf8mb4) AS BINARY)`
    return this.dialect === "postgres" ? `CAST(${this.bind(value)} AS TEXT)` : this.bind(value)
  }

  /** The column's text is one of `values`. */
  isText(column: string, values: readonly string[]): string {
    const text = this.exact(column)
    if (values.length === 1) return `${text} = ${this.bindText(values[0]!)}`
    return `${text} IN (${this.#list(values, (value) => this.bindText(value))})`
  }

  /** A superset of `isText` that an index on the column serves; `type` is the column's, on postgres. */
  mayBeText(column: string, values: readonly string[], type: string | undefined): string {
    if (this.dialect !== "postgres") return `${column} IN (${this.#list(values, (value) => this.bind(value))})`
    const typed = type === undefined ? undefined : POSTGRES_ID_TYPES[type]
    if (!typed) return `${this.text(column)} IN (${values.map((value) => this.bindText(value)).join(", ")})`
    const own = values.filter((value) => typed.holds(value))
    if (!own.length) return "1 = 0"
    return `${column} IN (${own.map((value) => `CAST(${this.bindText(value)} AS ${typed.cast})`).join(", ")})`
  }

  /** D1 binds at most 100 values per statement; SQLite's JSON text ends at a NUL, so a value with one is bound alone. */
  #list(values: readonly string[], bind: (value: string) => string): string {
    if (this.dialect !== "sqlite") return values.map(bind).join(", ")
    const whole = values.filter((value) => !value.includes("\0"))
    const list = `SELECT value FROM json_each(${this.bind(JSON.stringify(whole))})`
    const rest = values.filter((value) => value.includes("\0"))
    return [list, ...rest.map((value) => `SELECT ${this.bind(value)}`)].join(" UNION ALL ")
  }
}

const EXTENSION_FN: Record<string, string> = { ipaddr: "ip" }

function toBool(text: string, numeric: boolean): unknown {
  if (text === "true" || (numeric && text === "1")) return true
  if (text === "false" || (numeric && text === "0")) return false
  return text
}

function toAttribute(value: unknown, type: CedarType | undefined, { entity, boolean }: TableAttribute): unknown {
  if (value === null || value === undefined) return undefined
  switch (type?.kind) {
    case "entity":
      return { type: entity ?? type.name, id: String(value) }
    case "long":
      return isLong(String(value)) ? BigInt(String(value)) : value
    case "bool":
      return toBool(String(value), boolean === true)
    case "extension":
      return typeof value === "string" ? { __extn: { fn: EXTENSION_FN[type.name] ?? type.name, arg: value } } : value
  }
  return value
}

/** A column whose value is read as text, as `authorizedWhere` compares it: a precise number, a uuid or an enum arrives whole. */
const readsText = (type: CedarType | undefined) =>
  type?.kind === "string" ||
  type?.kind === "entity" ||
  type?.kind === "long" ||
  type?.kind === "bool" ||
  (type?.kind === "extension" && type.name !== "datetime")

/** The table behind a `tableEntities` source. */
export class TableSource {
  readonly table: string
  readonly id: string
  readonly attributes = new Map<string, TableAttribute>()
  readonly parents: ReadonlyArray<{ column: string; type: string }>
  readonly ancestors: TableOptions["ancestors"]
  readonly #database: () => TableDatabase
  readonly #columnTypes = new Map<string, ReadonlyMap<string, string>>()

  constructor(options: TableOptions, database: () => TableDatabase) {
    const check = (name: unknown, key: string) => checkIdentifier(name, `tableEntities ${key}`)
    this.table = check(options.table, "table")
    this.id = check(options.id ?? "id", "id")
    for (const [name, mapped] of Object.entries(options.attributes)) {
      const attribute: TableAttribute = typeof mapped === "string" ? { column: mapped } : mapped
      if (attribute.join)
        for (const key of ["table", "key", "value"] as const)
          check(attribute.join[key], `attributes.${name}.join.${key}`)
      else check(attribute.column, `attributes.${name}`)
      this.attributes.set(name, attribute)
    }
    this.parents = Object.entries(options.parents ?? {}).flatMap(([column, type]) =>
      type === undefined ? [] : [{ column: check(column, "parents"), type }],
    )
    this.ancestors = options.ancestors
    if (options.ancestors)
      for (const key of ["table", "id", "type", "ancestor"] as const) check(options.ancestors[key], `ancestors.${key}`)
    this.#database = database
  }

  async load(ids: readonly string[], type: ResolvedEntityType): Promise<LoadedEntity[]> {
    const batches: Array<Promise<LoadedEntity[]>> = []
    for (let at = 0; at < ids.length; at += BATCH) batches.push(this.#batch(ids.slice(at, at + BATCH), type))
    return (await Promise.all(batches)).flat()
  }

  async #batch(ids: readonly string[], type: ResolvedEntityType): Promise<LoadedEntity[]> {
    const columns = [...this.attributes].filter(([, { column }]) => column !== undefined)
    const joins = [...this.attributes].filter(([, { join }]) => join !== undefined)
    const typeOf = (name: string) => type.attributes.get(name)?.type
    const { ancestors } = this
    const [rows, members, above] = await Promise.all([
      this.#select(this.table, this.id, ids, (sql, own) => [
        ...columns.map(([name, { column }], at) => {
          const value = own(column!)
          return `${readsText(typeOf(name)) ? sql.text(value) : value} AS a${at}`
        }),
        ...this.parents.map(({ column }, at) => `${sql.text(own(column))} AS p${at}`),
      ]),
      Promise.all(
        joins.map(async ([name, attribute]) => {
          const { table, key, value } = attribute.join!
          const declared = typeOf(name)
          const element = declared?.kind === "set" ? declared.element : undefined
          const found = new Map<string, unknown[]>()
          const read = (sql: SqlWriter, own: (column: string) => string) => [
            `${readsText(element) ? sql.text(own(value)) : own(value)} AS v`,
          ]
          for (const row of await this.#select(table, key, ids, read)) {
            const member = toAttribute(row.v, element, attribute)
            if (member === undefined) continue
            const list = found.get(String(row.k)) ?? []
            list.push(member)
            found.set(String(row.k), list)
          }
          return found
        }),
      ),
      ancestors
        ? this.#select(ancestors.table, ancestors.id, ids, (sql, own) => [
            `${sql.text(own(ancestors.type))} AS t`,
            `${sql.text(own(ancestors.ancestor))} AS v`,
          ])
        : [],
    ])
    const closure = new Map<string, EntityRef[]>()
    for (const { k, t, v } of above) {
      if (t === type.name && v === k) continue
      const list = closure.get(String(k)) ?? []
      list.push({ type: String(t), id: String(v) })
      closure.set(String(k), list)
    }
    const requested = new Set(ids)
    return rows.flatMap((row) => {
      const id = String(row.k)
      // Two batches may both find a key that differs only in case from the one they ask for.
      if (!requested.has(id)) return []
      const attrs: Record<string, unknown> = {}
      for (const [at, [name, attribute]] of columns.entries())
        attrs[name] = toAttribute(row[`a${at}`], typeOf(name), attribute)
      for (const [at, [name]] of joins.entries()) attrs[name] = members[at]!.get(id) ?? []
      const parents = this.parents.flatMap((parent, at) => {
        const value = row[`p${at}`]
        return value === null || value === undefined ? [] : [{ type: parent.type, id: String(value) }]
      })
      return { id, attrs, parents: [...parents, ...(closure.get(id) ?? [])] }
    })
  }

  /** The rows of `table` whose `key` is one of `ids`, the key's text as `k`; a key that differs only in case may come along. */
  async #select(
    table: string,
    key: string,
    ids: readonly string[],
    columns: (sql: SqlWriter, own: (column: string) => string) => string[],
  ): Promise<Row[]> {
    const database = this.#database()
    const types = database.dialect === "postgres" ? await this.#typesOf(database, table) : undefined
    return database.sql`${createSqlFragment((dialect, firstIndex) => {
      const sql = new SqlWriter(dialect, firstIndex)
      // SQLite reads an unknown quoted name as a string, unless it is qualified.
      const own = (column: string) => sql.name(`src.${column}`)
      const column = own(key)
      const text = `SELECT ${[`${sql.text(column)} AS k`, ...columns(sql, own)].join(", ")} FROM ${sql.name(table)} AS ${sql.name("src")} WHERE ${sql.mayBeText(column, ids, types?.get(key))}`
      return { text, values: sql.values }
    })}`
  }

  /** The value is cached, never the query: on Workers a request cannot wait for another's. */
  async #typesOf(database: TableDatabase, table: string): Promise<ReadonlyMap<string, string>> {
    const known = this.#columnTypes.get(table)
    if (known) return known
    const rows = await database.sql`${createSqlFragment((dialect, firstIndex) => {
      const sql = new SqlWriter(dialect, firstIndex)
      return {
        text: `SELECT CAST(attname AS TEXT) AS k, format_type(atttypid, NULL) AS t FROM pg_attribute WHERE attrelid = to_regclass(${sql.bindText(sql.name(table))}) AND attnum > 0`,
        values: sql.values,
      }
    })}`
    const types = new Map(rows.map(({ k, t }) => [String(k), String(t)]))
    this.#columnTypes.set(table, types)
    return types
  }
}

const tables = new WeakMap<object, TableSource>()

/**
 * What `tableEntities` of `@hamur/db/server` returns. With `load`, the entities come from it and `options` only say how a row is
 * one, for `authorizedWhere`.
 */
export function createTableSource<T extends EntityTypeName>(
  options: TableOptions,
  database: () => TableDatabase,
  load?: EntitySource<T>,
): EntitySource<T> {
  const table = new TableSource(options, database)
  const source = load
    ? (ids: readonly string[], ctx: Parameters<EntitySource<T>>[1]) => load(ids, ctx)
    : (ids: readonly string[], _ctx: unknown, type: ResolvedEntityType) => table.load(ids, type)
  tables.set(source, table)
  return source as unknown as EntitySource<T>
}

/** The table of a `tableEntities` source; `undefined` for a function source. */
export const tableOf = (source: unknown): TableSource | undefined =>
  typeof source === "function" ? tables.get(source) : undefined
