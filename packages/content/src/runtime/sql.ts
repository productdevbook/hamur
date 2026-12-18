import type { SqlFragment } from "hamur/server"
import { createSqlFragment, sqlFragment } from "hamur/server/internal"
import type { CollectionQuery, QueryClause, QueryCondition, QueryDirection } from "./query.ts"

type Dialect = "sqlite" | "postgres" | "mysql"
type Values = ReturnType<SqlFragment[typeof sqlFragment]>["values"]

/** The table a db collection's rows live in, and how an entry's fields are read from it. */
export interface SqlTable {
  name: string
  dialect: Dialect
  /** Entry field to column, `{ id: "id", path: "path", locale: "locale" }`; a column holds text or NULL. */
  columns: Readonly<Record<string, string>>
  /** The JSON column every other field is read from. */
  data: string
  /** Added with AND to every query. */
  conditions: readonly SqlFragment[]
}

/**
 * One field's value as SQL. `rank` is NULL for null or missing, else 1 boolean, 2 number, 3 string, 4 array, 5 object, the
 * in-memory engine's order between types; `number` is a boolean as 0 or 1 or a number, read at rank 1 and 2; `text` is a
 * string, or an array's or object's JSON, read at rank 3 and up. Each call writes the expression again with its own values.
 */
interface Operand {
  rank(): string
  number(): string
  text(): string
  /** The value as the dialect's JSON, compared with an array; none where the value is never an array. */
  json?(): string
  /** True when the value is an array one of whose elements passes `test`. */
  elements(test: (element: Operand) => string): string
}

const TRUE = "(1 = 1)"
const FALSE = "(1 = 0)"
const RANKS = { boolean: 1, number: 2, string: 3 } as const
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

const make = createSqlFragment(() => ({ text: "", values: [] }))[sqlFragment]
const apply = Reflect.apply

/** A lower-case pattern whose backslashes are literal under `ESCAPE '\\'`, as the in-memory LIKE reads them. */
const pattern = (value: string): string =>
  Array.from(value, (char) => (char >= "A" && char <= "Z" ? char.toLowerCase() : char))
    .join("")
    .replaceAll("\\", "\\\\")

class Writer {
  readonly values: Values = []

  constructor(
    readonly table: SqlTable,
    readonly firstIndex: number,
  ) {}

  get dialect(): Dialect {
    return this.table.dialect
  }

  /** A bound value; postgres gets the type the expression needs, since a placeholder alone has none. */
  param(value: string | number, type: "text" | "double precision" | "jsonb" | "bigint"): string {
    this.values.push(value)
    return this.dialect === "postgres" ? `CAST($${this.firstIndex + this.values.length - 1} AS ${type})` : "?"
  }

  splice(fragment: SqlFragment): string {
    const piece = apply(make, fragment, [this.dialect, this.firstIndex + this.values.length]) as {
      text: string
      values: Values
    }
    this.values.push(...piece.values)
    return piece.text
  }

  quote(name: string): string {
    return name
      .split(".")
      .map((part) =>
        this.dialect === "mysql" ? `\`${part.replaceAll("`", "``")}\`` : `"${part.replaceAll('"', '""')}"`,
      )
      .join(".")
  }

  binary(expression: string): string {
    const collation = { sqlite: "BINARY", postgres: '"C"', mysql: "utf8mb4_0900_bin" }[this.dialect]
    return `(${expression}) COLLATE ${collation}`
  }

  nothing(type: "text" | "double precision"): string {
    if (this.dialect === "postgres") return `CAST(NULL AS ${type})`
    return this.dialect === "mysql" && type === "text" ? "CAST(NULL AS CHAR CHARACTER SET utf8mb4)" : "NULL"
  }

  /** A field of `columns` is its column; any other field, and a dotted path, is read from the JSON column. */
  operand(field: string): Operand {
    const [head, ...rest] = field.split(".")
    if (Object.hasOwn(this.table.columns, head!)) {
      const column = rest.length ? this.nothing("text") : this.quote(this.table.columns[head!]!)
      return {
        rank: () => `CASE WHEN ${column} IS NOT NULL THEN 3 END`,
        number: () => this.nothing("double precision"),
        text: () => column,
        elements: () => FALSE,
      }
    }
    const segments = field.split(".")
    const data = this.quote(this.table.data)
    if (this.dialect === "sqlite") {
      const path = () => this.param(`$${segments.map((segment) => `."${segment}"`).join("")}`, "text")
      const value = () => `json_extract(${data}, ${path()})`
      const operand = this.sqliteOperand(() => `json_type(${data}, ${path()})`, value)
      operand.elements = (test) =>
        `(${operand.rank()} = 4 AND EXISTS (SELECT 1 FROM json_each(${data}, ${path()}) AS "_e" WHERE ${test(
          this.sqliteOperand(
            () => '"_e"."type"',
            () => '"_e"."value"',
          ),
        )}))`
      return operand
    }
    if (this.dialect === "postgres")
      return this.postgresOperand(
        () =>
          `jsonb_extract_path(CAST(${data} AS jsonb), ${segments.map((segment) => this.param(segment, "text")).join(", ")})`,
      )
    return this.mysqlOperand(
      () =>
        `JSON_EXTRACT(${data}, ${this.param(`$${segments.map((segment) => `.${JSON.stringify(segment)}`).join("")}`, "text")})`,
    )
  }

  sqliteOperand(type: () => string, value: () => string): Operand {
    return {
      rank: () =>
        `CASE ${type()} WHEN 'true' THEN 1 WHEN 'false' THEN 1 WHEN 'integer' THEN 2 WHEN 'real' THEN 2 WHEN 'text' THEN 3 WHEN 'array' THEN 4 WHEN 'object' THEN 5 END`,
      number: value,
      text: value,
      json: value,
      elements: () => FALSE,
    }
  }

  postgresOperand(value: () => string): Operand {
    return {
      rank: () =>
        `CASE jsonb_typeof(${value()}) WHEN 'boolean' THEN 1 WHEN 'number' THEN 2 WHEN 'string' THEN 3 WHEN 'array' THEN 4 WHEN 'object' THEN 5 END`,
      number: () =>
        `CASE jsonb_typeof(${value()}) WHEN 'number' THEN CAST(${value()} AS double precision) WHEN 'boolean' THEN CASE WHEN CAST(${value()} AS boolean) THEN 1 ELSE 0 END END`,
      text: () => `(${value()} #>> '{}')`,
      json: value,
      elements: (test) =>
        `CASE WHEN jsonb_typeof(${value()}) = 'array' THEN EXISTS (SELECT 1 FROM jsonb_array_elements(${value()}) AS "_e"("v") WHERE ${test(
          this.postgresOperand(() => '"_e"."v"'),
        )}) ELSE false END`,
    }
  }

  mysqlOperand(value: () => string): Operand {
    const operand: Operand = {
      rank: () =>
        `CASE JSON_TYPE(${value()}) WHEN 'BOOLEAN' THEN 1 WHEN 'INTEGER' THEN 2 WHEN 'UNSIGNED INTEGER' THEN 2 WHEN 'DOUBLE' THEN 2 WHEN 'DECIMAL' THEN 2 WHEN 'STRING' THEN 3 WHEN 'ARRAY' THEN 4 WHEN 'OBJECT' THEN 5 END`,
      number: () =>
        `CASE JSON_TYPE(${value()}) WHEN 'BOOLEAN' THEN IF(JSON_UNQUOTE(${value()}) = 'true', 1, 0) WHEN 'INTEGER' THEN CAST(${value()} AS DOUBLE) WHEN 'UNSIGNED INTEGER' THEN CAST(${value()} AS DOUBLE) WHEN 'DOUBLE' THEN CAST(${value()} AS DOUBLE) WHEN 'DECIMAL' THEN CAST(${value()} AS DOUBLE) END`,
      text: () => `JSON_UNQUOTE(${value()})`,
      json: value,
      elements: (test) =>
        `(${operand.rank()} = 4 AND EXISTS (SELECT 1 FROM JSON_TABLE(${value()}, '$[*]' COLUMNS (\`v\` JSON PATH '$')) AS \`_e\` WHERE ${test(
          this.mysqlOperand(() => "`_e`.`v`"),
        )}))`,
    }
    return operand
  }

  /** The value a scalar of rank 1 to 3 is compared by, and its bound counterpart. */
  key(operand: Operand, value: string | number | boolean): [string, string] {
    if (typeof value === "string") return [this.binary(operand.text()), this.param(value, "text")]
    return [operand.number(), this.param(typeof value === "boolean" ? Number(value) : value, "double precision")]
  }

  equal(operand: Operand, value: unknown): string {
    if (value === null || value === undefined) return FALSE
    if (Array.isArray(value)) {
      if (!operand.json) return FALSE
      const json = JSON.stringify(value)
      const bound = () =>
        this.dialect === "sqlite"
          ? `json(${this.param(json, "text")})`
          : this.dialect === "postgres"
            ? this.param(json, "jsonb")
            : `CAST(${this.param(json, "text")} AS JSON)`
      return `(${operand.rank()} = 4 AND ${operand.json()} = ${bound()})`
    }
    const rank = RANKS[typeof value as keyof typeof RANKS]
    return `(${operand.rank()} = ${rank} AND ${this.key(operand, value as string | number | boolean).join(" = ")})`
  }

  /** Three-valued: NULL when the field or the value is null, as SQL compares. */
  ordered(operand: Operand, value: unknown, operator: ">" | ">=" | "<" | "<="): string {
    if (value === null || value === undefined) return this.dialect === "postgres" ? "CAST(NULL AS boolean)" : "NULL"
    const rank = RANKS[typeof value as keyof typeof RANKS]
    const other = operator.startsWith(">") ? ">" : "<"
    return `(${operand.rank()} ${other} ${rank} OR (${operand.rank()} = ${rank} AND ${this.key(operand, value as string | number | boolean).join(` ${operator} `)}))`
  }

  /** A scalar equal to one of `list`, compared per type in one `IN` each. */
  among(operand: Operand, list: readonly unknown[]): string {
    const terms: string[] = []
    for (const kind of ["boolean", "number", "string"] as const) {
      const same = list.filter((item) => typeof item === kind) as Array<string | number | boolean>
      if (!same.length) continue
      const head = () => (kind === "string" ? this.binary(operand.text()) : operand.number())
      const bound = () =>
        same
          .map((item) =>
            typeof item === "string"
              ? this.param(item, "text")
              : this.param(typeof item === "boolean" ? Number(item) : item, "double precision"),
          )
          .join(", ")
      terms.push(`(${operand.rank()} = ${RANKS[kind]} AND ${head()} IN (${bound()}))`)
    }
    return terms.length ? `(${terms.join(" OR ")})` : FALSE
  }

  like(operand: Operand, value: string): string {
    const text = `CASE WHEN ${operand.rank()} = 1 THEN CASE WHEN ${operand.number()} = 1 THEN '1' ELSE '0' END ELSE ${operand.text()} END`
    if (this.dialect === "sqlite") return `(${text}) LIKE ${this.param(pattern(value), "text")} ESCAPE '\\'`
    if (this.dialect === "postgres")
      return `LOWER(${this.binary(text)}) LIKE ${this.param(pattern(value), "text")} ESCAPE '\\'`
    let folded = this.binary(text)
    for (const letter of UPPER) folded = `REPLACE(${folded}, '${letter}', '${letter.toLowerCase()}')`
    return `${folded} LIKE ${this.param(pattern(value), "text")} ESCAPE '\\\\'`
  }

  condition({ field, operator, value }: QueryCondition): string {
    const operand = this.operand(field)
    switch (operator) {
      case "IS NULL":
        return `(${operand.rank()} IS NULL)`
      case "IS NOT NULL":
        return `(${operand.rank()} IS NOT NULL)`
      case "=":
        return this.equal(operand, value)
      case "<>":
        if (value === null || value === undefined) return FALSE
        return `(${operand.rank()} IS NOT NULL AND NOT ${this.equal(operand, value)})`
      case ">":
      case ">=":
      case "<":
      case "<=":
        return this.ordered(operand, value, operator)
      case "IN":
      case "NOT IN": {
        const list = value as unknown[]
        if (list.length === 0) return operator === "IN" ? FALSE : TRUE
        if (operator === "NOT IN" && list.includes(null)) return FALSE
        const found = () =>
          `(${this.among(operand, list)} OR ${operand.elements((element) => this.among(element, list))})`
        return operator === "IN" ? found() : `(${operand.rank()} IS NOT NULL AND NOT ${found()})`
      }
      case "BETWEEN":
      case "NOT BETWEEN": {
        const [low, high] = value as [unknown, unknown]
        const inside = `(${this.ordered(operand, low, ">=")} AND ${this.ordered(operand, high, "<=")})`
        return operator === "BETWEEN" ? inside : `(NOT ${inside})`
      }
      case "LIKE":
        return this.like(operand, value as string)
      case "NOT LIKE":
        return `(NOT ${this.like(operand, value as string)})`
    }
  }

  /** Left to right, as the in-memory engine reads them: `a OR b AND c` is `(a OR b) AND c`. */
  clauses(list: readonly QueryClause[]): string {
    let out = TRUE
    list.forEach((clause, index) => {
      const term = "where" in clause ? this.clauses(clause.where) : this.condition(clause)
      out = index === 0 ? term : `(${out} ${clause.join} ${term})`
    })
    return out
  }

  /** Null first ascending, then the type order, numbers by value and text in code point order. */
  orderBy(field: string, direction: QueryDirection): string {
    const operand = this.operand(field)
    return [
      `COALESCE(${operand.rank()}, 0)`,
      `CASE WHEN ${operand.rank()} IN (1, 2) THEN ${operand.number()} END`,
      `CASE WHEN ${operand.rank()} >= 3 THEN ${this.binary(operand.text())} END`,
    ]
      .map((key) => `${key} ${direction}`)
      .join(", ")
  }

  statement(query: CollectionQuery): string {
    const { columns, data, name } = this.table
    const selected = query.count
      ? `count(*) AS ${this.quote("count")}`
      : [
          ...Object.entries(columns).map(([field, column]) => `${this.quote(column)} AS ${this.quote(field)}`),
          this.quote(data),
        ].join(", ")
    let text = `SELECT ${selected} FROM ${this.quote(name)}`
    const where = [
      ...this.table.conditions.map((condition) => `(${this.splice(condition)})`),
      ...(query.where?.length ? [this.clauses(query.where)] : []),
    ]
    if (where.length) text += ` WHERE ${where.join(" AND ")}`
    if (query.count) return text
    const order = [...(query.order ?? []), ["id", "ASC"] as const]
    text += ` ORDER BY ${order.map(([field, direction]) => this.orderBy(field, direction)).join(", ")}`
    if (query.limit !== undefined) text += ` LIMIT ${this.param(query.limit, "bigint")}`
    else if (query.skip)
      text += { sqlite: " LIMIT -1", postgres: "", mysql: " LIMIT 18446744073709551615" }[this.dialect]
    if (query.skip) text += ` OFFSET ${this.param(query.skip, "bigint")}`
    return text
  }
}

/**
 * The query as one SQL statement over `table`, every value bound: the rows of its columns (named by their fields) and the
 * JSON column, or `count` with `query.count`. It answers what the in-memory engine answers; ties, and a query without
 * `order`, keep `id` order. `query` is one `checkQuery` accepted.
 */
export function toSql(query: CollectionQuery, table: SqlTable): SqlFragment {
  return createSqlFragment((_dialect, firstIndex) => {
    const writer = new Writer(table, firstIndex)
    const text = writer.statement(query)
    return { text, values: writer.values }
  }, table.dialect)
}
