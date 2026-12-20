import type { SqlFragment } from "hamur/server"
import { createSqlFragment, sqlFragment } from "hamur/server/internal"
import {
  QueryError,
  type CollectionQuery,
  type QueryClause,
  type QueryCondition,
  type QueryDirection,
} from "./query.ts"

type Dialect = "sqlite" | "postgres" | "mysql"
type Values = ReturnType<SqlFragment[typeof sqlFragment]>["values"]

/** The table a db collection's rows live in, and how an entry's fields are read from it. */
export interface SqlTable {
  name: string
  dialect: Dialect
  /** Entry field to column, `{ id: "id", path: "path", locale: "locale" }`; a column holds text or NULL. */
  columns: Readonly<Record<string, string>>
  /** The JSON column every other field is read from, holding the entry's `JSON.stringify`. */
  data: string
  /** The rows are pages: `draft`, `navigation` and `extension` are read as `rowPage` gives them, not as they are saved. */
  pages?: boolean
  /** Added with AND to every query. */
  conditions: readonly SqlFragment[]
  /** The most values one statement may bind; a query over it is refused before it runs. Set for D1, which binds at most 100. */
  maxValues?: number
  /** The most bytes of a `LIKE` pattern; a longer one is refused before it runs. Set for D1, which takes 50. */
  maxPattern?: number
}

/**
 * One field's value as SQL. `rank` is NULL for null or missing, else 1 boolean, 2 number, 3 string, 4 array, 5 object, the
 * in-memory engine's order between types; `number` is a boolean as 0 or 1 or a number, read at rank 1 and 2; `text` is
 * what the in-memory engine reads at rank 2 and up: a number as `String(n)`, a string, an array's or object's
 * `JSON.stringify`. Each call writes the expression again.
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

/** A JSON string, then a number, then anything else, in the text postgres writes for a jsonb value. */
const TOKENS = '("(?:[^"\\\\]|\\\\.)*")|(-?[0-9][0-9.]*)|([^"0-9-]+)'
/** A JSON string, or the space MySQL writes after a comma or colon outside one. */
const SPACING = '("(?:[^"\\\\]++|\\\\.)*+")|([,:]) '

const make = createSqlFragment(() => ({ text: "", values: [] }))[sqlFragment]
const apply = Reflect.apply

/** A lower-case pattern under `ESCAPE '!'`: `%` and `_` stay wildcards and every other character is literal, as in memory. */
const pattern = (value: string): string =>
  Array.from(value, (char) => (char >= "A" && char <= "Z" ? char.toLowerCase() : char))
    .join("")
    .replaceAll("!", "!!")

/** A path label SQLite reads as `segment`: inside quotes it decodes JSON escapes, and has no other way to hold a `"`. */
const label = (segment: string): string => `."${segment.replaceAll("\\", "\\\\").replaceAll('"', "\\u0022")}"`

class Writer {
  readonly values: Values = []
  readonly #bound = new Map<string, string>()

  constructor(
    readonly table: SqlTable,
    readonly firstIndex: number,
  ) {}

  get dialect(): Dialect {
    return this.table.dialect
  }

  /**
   * A bound value; postgres gets the type the expression needs, since a placeholder alone has none. On postgres and sqlite a
   * value written again reuses its number (`?NNN` on sqlite), since D1 binds at most 100 values in one statement.
   */
  param(value: string | number, type: "text" | "double precision" | "bigint"): string {
    if (this.dialect === "mysql") {
      this.values.push(value)
      return "?"
    }
    const key = `${type} ${typeof value} ${value}`
    let placeholder = this.#bound.get(key)
    if (placeholder === undefined) {
      this.values.push(value)
      const index = this.firstIndex + this.values.length - 1
      placeholder = this.dialect === "postgres" ? `CAST($${index} AS ${type})` : `?${index}`
      this.#bound.set(key, placeholder)
    }
    return placeholder
  }

  /** JSON text bound as text, so no driver encodes it again for a json parameter. */
  jsonParam(json: string): string {
    const text = this.param(json, "text")
    return { sqlite: `json(${text})`, postgres: `CAST(${text} AS jsonb)`, mysql: `CAST(${text} AS JSON)` }[this.dialect]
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

  /** A field of `columns` is its column; any other field, and a dotted path, is read from the JSON column, object keys only. */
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
    const saved = this.saved(field)
    return (this.table.pages && this.pageOperand(field, saved)) || saved
  }

  /** A field every page has, from what is `saved` of it. */
  pageOperand(field: string, saved: Operand): Operand | undefined {
    const operand = (parts: Pick<Operand, "rank"> & Partial<Operand>): Operand => ({
      number: () => this.nothing("double precision"),
      text: () => this.nothing("text"),
      elements: () => FALSE,
      ...parts,
    })
    const flag = (missing: 0 | 1) => `CASE WHEN ${saved.rank()} = 1 THEN ${saved.number()} ELSE ${missing} END`
    switch (field) {
      case "draft":
        return operand({ rank: () => "1", number: () => flag(0) })
      case "navigation":
        return operand({
          rank: () => `CASE WHEN ${saved.rank()} = 5 THEN 5 ELSE 1 END`,
          number: () => flag(1),
          text: () => saved.text(),
        })
      case "extension": {
        const type = { sqlite: "TEXT", postgres: "text", mysql: "CHAR CHARACTER SET utf8mb4" }[this.dialect]
        return operand({ rank: () => "3", text: () => `CAST('' AS ${type})` })
      }
    }
    return undefined
  }

  /** A field read from the JSON column. */
  saved(field: string): Operand {
    const segments = field.split(".")
    const data = this.quote(this.table.data)
    if (this.dialect === "sqlite") {
      const path = () => this.param(`$${segments.map(label).join("")}`, "text")
      const operand = this.sqliteOperand(
        () => `json_type(${data}, ${path()})`,
        () => `json_extract(${data}, ${path()})`,
        () => `(${data} -> ${path()})`,
      )
      operand.elements = (test) =>
        `(${operand.rank()} = 4 AND EXISTS (SELECT 1 FROM json_each(${data}, ${path()}) AS "_e" WHERE ${test(
          this.sqliteOperand(
            () => '"_e"."type"',
            () => '"_e"."value"',
            () => `(${data} -> "_e"."fullkey")`,
          ),
        )}))`
      return operand
    }
    if (this.dialect === "postgres")
      return this.postgresOperand(() =>
        segments.reduce((json, segment) => `(${json} -> ${this.param(segment, "text")})`, `CAST(${data} AS jsonb)`),
      )
    return this.mysqlOperand(
      () =>
        `JSON_EXTRACT(${data}, ${this.param(`$${segments.map((segment) => `.${JSON.stringify(segment)}`).join("")}`, "text")})`,
    )
  }

  /** `raw` is the value's JSON text as stored, which for a number is the `String(n)` it was written with. */
  sqliteOperand(type: () => string, value: () => string, raw: () => string): Operand {
    return {
      rank: () =>
        `CASE ${type()} WHEN 'true' THEN 1 WHEN 'false' THEN 1 WHEN 'integer' THEN 2 WHEN 'real' THEN 2 WHEN 'text' THEN 3 WHEN 'array' THEN 4 WHEN 'object' THEN 5 END`,
      number: value,
      text: () => `CASE ${type()} WHEN 'integer' THEN ${raw()} WHEN 'real' THEN ${raw()} ELSE ${value()} END`,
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
      text: () =>
        `(SELECT CASE jsonb_typeof("_t"."v") WHEN 'string' THEN "_t"."v" #>> '{}' ELSE ${this.postgresJson('"_t"."v"')} END FROM (SELECT ${value()} AS "v") AS "_t")`,
      json: value,
      elements: (test) =>
        `CASE WHEN jsonb_typeof(${value()}) = 'array' THEN EXISTS (SELECT 1 FROM jsonb_array_elements(${value()}) AS "_e"("v") WHERE ${test(
          this.postgresOperand(() => '"_e"."v"'),
        )}) ELSE false END`,
    }
  }

  /** postgres writes jsonb with a space after each comma and colon and a number in full, so its text is rebuilt token by token. */
  postgresJson(value: string): string {
    return `(SELECT string_agg(CASE WHEN "_m"."m"[1] IS NOT NULL THEN "_m"."m"[1] WHEN "_m"."m"[2] IS NOT NULL THEN ${this.numberText('"_m"."m"[2]')} ELSE replace("_m"."m"[3], ' ', '') END, '' ORDER BY "_m"."i") FROM regexp_matches(CAST(${value} AS text), ${this.param(TOKENS, "text")}, 'g') WITH ORDINALITY AS "_m"("m", "i"))`
  }

  mysqlOperand(value: () => string): Operand {
    const v = "`_t`.`v`"
    const number = this.numberText(`JSON_UNQUOTE(${v})`)
    const operand: Operand = {
      rank: () =>
        `CASE JSON_TYPE(${value()}) WHEN 'BOOLEAN' THEN 1 WHEN 'INTEGER' THEN 2 WHEN 'UNSIGNED INTEGER' THEN 2 WHEN 'DOUBLE' THEN 2 WHEN 'DECIMAL' THEN 2 WHEN 'STRING' THEN 3 WHEN 'ARRAY' THEN 4 WHEN 'OBJECT' THEN 5 END`,
      number: () =>
        `CASE JSON_TYPE(${value()}) WHEN 'BOOLEAN' THEN IF(JSON_UNQUOTE(${value()}) = 'true', 1, 0) WHEN 'INTEGER' THEN CAST(${value()} AS DOUBLE) WHEN 'UNSIGNED INTEGER' THEN CAST(${value()} AS DOUBLE) WHEN 'DOUBLE' THEN CAST(${value()} AS DOUBLE) WHEN 'DECIMAL' THEN CAST(${value()} AS DOUBLE) END`,
      text: () => {
        const compact = `REGEXP_REPLACE(JSON_UNQUOTE(${v}), CAST(${this.param(SPACING, "text")} AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_bin, '$1$2')`
        return `(SELECT CASE WHEN JSON_TYPE(${v}) = 'STRING' THEN JSON_UNQUOTE(${v}) WHEN JSON_TYPE(${v}) IN ('ARRAY', 'OBJECT') THEN ${compact} WHEN JSON_TYPE(${v}) IN ('INTEGER', 'UNSIGNED INTEGER', 'DOUBLE', 'DECIMAL') THEN ${number} END FROM JSON_TABLE(${value()}, '$' COLUMNS (\`v\` JSON PATH '$')) AS \`_t\`)`
      },
      json: value,
      elements: (test) =>
        `(${operand.rank()} = 4 AND EXISTS (SELECT 1 FROM JSON_TABLE(${value()}, '$[*]' COLUMNS (\`v\` JSON PATH '$')) AS \`_e\` WHERE ${test(
          this.mysqlOperand(() => "`_e`.`v`"),
        )}))`,
    }
    return operand
  }

  /**
   * JavaScript's `String(n)` for the text `number` a database writes for a number: postgres in full (`0.0000001`), MySQL with
   * an exponent past 15 digits (`1e21`). Its digits are the shortest that read back as the same number, as JavaScript's.
   */
  numberText(number: string): string {
    const q = (name: string) => this.quote(name)
    const [s, m, x, w, z, p, d, n] = ["s", "m", "x", "w", "z", "p", "d", "n"].map(q) as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ]
    const join = (...parts: string[]) =>
      this.dialect === "mysql" ? `CONCAT(${parts.join(", ")})` : `(${parts.join(" || ")})`
    const whole = this.dialect === "mysql" ? `SUBSTRING_INDEX(${m}, '.', 1)` : `split_part(${m}, '.', 1)`
    const sign = `SELECT CASE WHEN LEFT(${number}, 1) = '-' THEN '-' ELSE '' END AS ${s}, ${
      this.dialect === "mysql"
        ? `SUBSTRING_INDEX(TRIM(LEADING '-' FROM ${number}), 'e', 1) AS ${m}, CASE WHEN LOCATE('e', ${number}) > 0 THEN CAST(SUBSTRING_INDEX(${number}, 'e', -1) AS SIGNED) ELSE 0 END AS ${x}`
        : `TRIM(LEADING '-' FROM ${number}) AS ${m}, 0 AS ${x}`
    }`
    const digits = `SELECT ${s}, ${x}, REPLACE(${m}, '.', '') AS ${w}, TRIM(LEADING '0' FROM REPLACE(${m}, '.', '')) AS ${z}, LENGTH(${whole}) AS ${p} FROM (${sign}) AS ${q("_a")}`
    const point = `SELECT ${s}, TRIM(TRAILING '0' FROM ${z}) AS ${d}, ${p} - LENGTH(${w}) + LENGTH(${z}) + ${x} AS ${n} FROM (${digits}) AS ${q("_b")}`
    const k = `LENGTH(${d})`
    const exponent = join(
      `LEFT(${d}, 1)`,
      `CASE WHEN ${k} > 1 THEN ${join("'.'", `SUBSTRING(${d}, 2)`)} ELSE '' END`,
      `CASE WHEN ${n} > 0 THEN 'e+' ELSE 'e-' END`,
      `CAST(ABS(${n} - 1) AS ${this.dialect === "mysql" ? "CHAR" : "text"})`,
    )
    const text = `CASE WHEN ${k} <= ${n} AND ${n} <= 21 THEN ${join(d, `REPEAT('0', ${n} - ${k})`)} WHEN ${n} > 0 AND ${n} <= 21 THEN ${join(`LEFT(${d}, ${n})`, "'.'", `SUBSTRING(${d}, ${n} + 1)`)} WHEN ${n} > -6 AND ${n} <= 0 THEN ${join("'0.'", `REPEAT('0', -${n})`, d)} ELSE ${exponent} END`
    return `(SELECT CASE WHEN ${d} = '' THEN '0' ELSE ${join(s, text)} END FROM (${point}) AS ${q("_c")})`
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
      return `(${operand.rank()} = 4 AND ${operand.json()} = ${this.jsonParam(JSON.stringify(value))})`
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

  /**
   * `head` is one of `items`, bound once as JSON. MySQL tests it with MEMBER OF, since it answers an `IN` over `JSON_TABLE`
   * false when `head` reads the row through a subquery.
   */
  member(head: string, items: ReadonlyArray<string | number>, kind: "text" | "number"): string {
    const json = JSON.stringify(items)
    if (this.dialect === "mysql") return `${head} MEMBER OF (${this.jsonParam(json)})`
    const bound = this.param(json, "text")
    if (this.dialect === "sqlite") return `${head} IN (SELECT "value" FROM json_each(${bound}))`
    const item = `jsonb_array_elements_text(CAST(${bound} AS jsonb))`
    return `${head} IN (SELECT ${kind === "text" ? item : `CAST(${item} AS double precision)`})`
  }

  /** A scalar equal to one of `list`, compared per type in one test each. */
  among(operand: Operand, list: readonly unknown[]): string {
    const terms: string[] = []
    for (const kind of ["boolean", "number", "string"] as const) {
      const same = list.filter((item) => typeof item === kind) as Array<string | number | boolean>
      if (!same.length) continue
      const head = () => (kind === "string" ? this.binary(operand.text()) : operand.number())
      const items = same.map((item) => (typeof item === "boolean" ? Number(item) : item))
      terms.push(
        `(${operand.rank()} = ${RANKS[kind]} AND ${this.member(head(), items, kind === "string" ? "text" : "number")})`,
      )
    }
    return terms.length ? `(${terms.join(" OR ")})` : FALSE
  }

  like(operand: Operand, value: string): string {
    const text = `CASE WHEN ${operand.rank()} = 1 THEN CASE WHEN ${operand.number()} = 1 THEN '1' ELSE '0' END WHEN ${operand.rank()} > 1 THEN ${operand.text()} END`
    const { maxPattern } = this.table
    const folded = pattern(value)
    const bytes = maxPattern === undefined ? 0 : new TextEncoder().encode(folded).length
    if (maxPattern !== undefined && bytes > maxPattern)
      throw new QueryError(
        `LIKE takes a pattern of at most ${maxPattern} bytes on D1, where a "!" counts twice (got ${bytes} bytes)`,
      )
    const bound = this.param(folded, "text")
    if (this.dialect === "sqlite") return `(${text}) LIKE ${bound} ESCAPE '!'`
    if (this.dialect === "postgres") return `LOWER(${this.binary(text)}) LIKE ${bound} ESCAPE '!'`
    let lower = this.binary(text)
    for (const letter of UPPER) lower = `REPLACE(${lower}, '${letter}', '${letter.toLowerCase()}')`
    return `${lower} LIKE ${bound} ESCAPE '!'`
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

  /**
   * Left to right, as the in-memory engine reads them: `a OR b AND c` is `(a OR b) AND c`. SQL's precedence reads the
   * rest so, and only an AND after an OR opens a parenthesis. Each parenthesis held open takes a slot of SQLite's fixed
   * parser stack, so on SQLite such a list is one CASE that tests the terms from the last back.
   */
  clauses(list: readonly QueryClause[]): string {
    if (list.length === 0) return TRUE
    const term = (clause: QueryClause) => ("where" in clause ? this.clauses(clause.where) : this.condition(clause))
    const joins = list.slice(1).map((clause) => clause.join)
    const or = joins.indexOf("OR")
    if (this.dialect === "sqlite" && or !== -1 && joins.includes("AND", or)) {
      const arms = [...list]
        .reverse()
        .map((clause, index) =>
          index < list.length - 1 && clause.join === "AND"
            ? `WHEN (${term(clause)}) IS NOT TRUE THEN ${FALSE}`
            : `WHEN ${term(clause)} THEN ${TRUE}`,
        )
      return `(CASE ${arms.join(" ")} ELSE ${FALSE} END)`
    }
    let out = term(list[0]!)
    joins.forEach((join, index) => {
      const left = join === "AND" && joins[index - 1] === "OR" ? `(${out})` : out
      out = `${left} ${join} ${term(list[index + 1]!)}`
    })
    return `(${out})`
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
 * `order`, keep `id` order. `query` is one `checkQuery` accepted; over `table.maxValues` bound values, or with a pattern
 * over `table.maxPattern`, it throws a `QueryError`.
 */
export function toSql(query: CollectionQuery, table: SqlTable): SqlFragment {
  const write = (firstIndex: number) => {
    const writer = new Writer(table, firstIndex)
    const text = writer.statement(query)
    return { text, values: writer.values }
  }
  const { maxValues, maxPattern } = table
  if (maxValues !== undefined || maxPattern !== undefined) {
    const bound = write(1).values.length
    if (maxValues !== undefined && bound > maxValues)
      throw new QueryError(
        `this query is too large for D1 (${bound} bound values, at most ${maxValues}); use fewer conditions`,
      )
  }
  return createSqlFragment((_dialect, firstIndex) => write(firstIndex), table.dialect)
}
