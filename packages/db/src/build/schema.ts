import type { Dialect } from "../types.ts"

export interface Token {
  kind: "word" | "ident" | "string" | "punct"
  text: string
  /** A word in lower case; empty for the others, so a quoted identifier never matches a keyword. */
  lower: string
}

const DOLLAR = /^\$(?:[A-Za-z_\u0080-\uffff][A-Za-z0-9_\u0080-\uffff]*)?\$/
const WORD = /[A-Za-z0-9_$\u0080-￿]/

const token = (kind: Token["kind"], text: string): Token => ({
  kind,
  text,
  lower: kind === "word" ? text.toLowerCase() : "",
})

/** Quoted identifiers kept, comments and strings reduced to one token each, so a `;` or `(` inside them never splits a statement. */
export function tokenize(sql: string, dialect: Dialect): Token[] {
  const tokens: Token[] = []
  let i = 0
  const quoted = (close: string, escapes: boolean): string => {
    let text = ""
    i++
    while (i < sql.length) {
      const char = sql[i]!
      if (char === "\\" && escapes && i + 1 < sql.length) {
        text += sql[i + 1]
        i += 2
      } else if (char === close) {
        if (sql[i + 1] === close) {
          text += close
          i += 2
        } else {
          i++
          return text
        }
      } else {
        text += char
        i++
      }
    }
    return text
  }
  while (i < sql.length) {
    const char = sql[i]!
    if (/\s/.test(char)) i++
    else if (char === "-" && sql[i + 1] === "-") i = sql.indexOf("\n", i) < 0 ? sql.length : sql.indexOf("\n", i)
    else if (char === "#" && dialect === "mysql") i = sql.indexOf("\n", i) < 0 ? sql.length : sql.indexOf("\n", i)
    else if (char === "/" && sql[i + 1] === "*")
      i = sql.indexOf("*/", i + 2) < 0 ? sql.length : sql.indexOf("*/", i + 2) + 2
    else if (char === "'") {
      const prev = tokens.at(-1)
      const escapeString =
        dialect === "postgres" && prev?.kind === "word" && prev.lower === "e" && sql[i - 1] === prev.text
      tokens.push(token("string", quoted("'", dialect === "mysql" || escapeString)))
    } else if (char === '"') tokens.push(token("ident", quoted('"', dialect === "mysql")))
    else if (char === "`") tokens.push(token("ident", quoted("`", false)))
    else if (char === "[" && !/^\[\s*\d*\s*\]/.test(sql.slice(i, i + 12))) {
      const end = sql.indexOf("]", i)
      const stop = end < 0 ? sql.length : end
      tokens.push(token("ident", sql.slice(i + 1, stop)))
      i = stop + 1
    } else if (char === "$" && dialect === "postgres" && DOLLAR.test(sql.slice(i, i + 64))) {
      const tag = DOLLAR.exec(sql.slice(i, i + 64))![0]
      const end = sql.indexOf(tag, i + tag.length)
      tokens.push(token("string", ""))
      i = end < 0 ? sql.length : end + tag.length
    } else if (WORD.test(char)) {
      const start = i
      while (i < sql.length && WORD.test(sql[i]!)) i++
      tokens.push(token("word", sql.slice(start, i)))
    } else {
      tokens.push(token("punct", char))
      i++
    }
  }
  return tokens
}

const isWord = (tok: Token | undefined, ...words: string[]) => tok?.kind === "word" && words.includes(tok.lower)
const isPunct = (tok: Token | undefined, text: string) => tok?.kind === "punct" && tok.text === text

const ROUTINES = ["procedure", "function", "trigger", "event"]
const BLOCK_SUFFIXES = ["if", "loop", "while", "repeat"]

const isRoutine = (statement: Token[]) =>
  isWord(statement[0], "create") && statement.slice(1, 10).some((tok) => isWord(tok, ...ROUTINES))

/** Splits at `;`, except inside the `BEGIN … END` body of a procedure, function, trigger or event: it is one statement, whose DDL never reaches the types. */
function statements(tokens: Token[]): Token[][] {
  const out: Token[][] = []
  let current: Token[] = []
  let depth = 0
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!
    if (isPunct(tok, ";") && (depth <= 0 || !isRoutine(current))) {
      if (current.length) out.push(current)
      current = []
      depth = 0
      continue
    }
    if (isWord(tok, "begin", "case")) depth++
    else if (isWord(tok, "end") && !isWord(tokens[i + 1], ...BLOCK_SUFFIXES)) depth--
    current.push(tok)
  }
  if (current.length) out.push(current)
  return out
}

/** MySQL `DELIMITER //` lines: the text between two of them is cut at the delimiter, each piece being one statement. */
function delimited(sql: string): Array<{ sql: string; whole: boolean }> {
  const out: Array<{ sql: string; whole: boolean }> = []
  let delimiter = ";"
  let chunk = ""
  const flush = () => {
    if (!chunk.trim()) return
    if (delimiter === ";") out.push({ sql: chunk, whole: false })
    else for (const piece of chunk.split(delimiter)) if (piece.trim()) out.push({ sql: piece, whole: true })
    chunk = ""
  }
  for (const line of sql.split("\n")) {
    const match = /^\s*delimiter\s+(\S+)/i.exec(line)
    if (match) {
      flush()
      delimiter = match[1]!
    } else chunk += `${line}\n`
  }
  flush()
  return out
}

/** Splits at `,` outside any parentheses. */
function splitTop(tokens: Token[]): Token[][] {
  const out: Token[][] = []
  let depth = 0
  let current: Token[] = []
  for (const tok of tokens) {
    if (isPunct(tok, "(")) depth++
    else if (isPunct(tok, ")")) depth--
    if (depth === 0 && isPunct(tok, ",")) {
      out.push(current)
      current = []
    } else current.push(tok)
  }
  if (current.length) out.push(current)
  return out
}

/** The index of the `)` that closes the `(` at `open`, or -1. */
function closing(tokens: Token[], open: number): number {
  let depth = 0
  for (let i = open; i < tokens.length; i++) {
    if (isPunct(tokens[i], "(")) depth++
    else if (isPunct(tokens[i], ")") && --depth === 0) return i
  }
  return -1
}

export interface Column {
  name: string
  /** The TypeScript type without `| null`. */
  base: string
  notNull: boolean
  primary: boolean
  /** Whether PRIMARY KEY makes the column not null: always, except on SQLite where only `INTEGER PRIMARY KEY` (the rowid), STRICT and WITHOUT ROWID do. */
  pkNotNull: boolean
  /** A `DEFAULT` clause. */
  hasDefault: boolean
  /** The database fills the value: `GENERATED`, identity, `serial`, `AUTO_INCREMENT`, `AUTOINCREMENT`. */
  auto: boolean
  /** The declared type is exactly `INTEGER`, so a SQLite `PRIMARY KEY` on it is the rowid. */
  integer: boolean
  /** Set when the column's type is `unknown` for a type typegen does not read. */
  warning?: string
}

export interface Table {
  name: string
  columns: Map<string, Column>
}

export interface MigrationSource {
  file: string
  sql: string
}

export interface Schema {
  tables: Map<string, Table>
  warnings: string[]
}

const POSTGRES: Record<string, string> = {
  integer: "number",
  int: "number",
  smallint: "number",
  real: "number",
  "double precision": "number",
  serial: "number",
  smallserial: "number",
  bigint: "string",
  bigserial: "string",
  numeric: "string",
  decimal: "string",
  text: "string",
  varchar: "string",
  char: "string",
  uuid: "string",
  boolean: "boolean",
  timestamp: "Date",
  timestamptz: "Date",
  date: "Date",
  bytea: "Uint8Array",
  json: "unknown",
  jsonb: "unknown",
}
const MYSQL: Record<string, string> = {
  int: "number",
  integer: "number",
  tinyint: "number",
  smallint: "number",
  mediumint: "number",
  float: "number",
  double: "number",
  "double precision": "number",
  real: "number",
  boolean: "number",
  bool: "number",
  bigint: "number | string",
  serial: "number | string",
  decimal: "string",
  numeric: "string",
  varchar: "string",
  char: "string",
  text: "string",
  tinytext: "string",
  mediumtext: "string",
  longtext: "string",
  datetime: "Date",
  timestamp: "Date",
  date: "Date",
  blob: "Uint8Array",
  tinyblob: "Uint8Array",
  mediumblob: "Uint8Array",
  longblob: "Uint8Array",
  binary: "Uint8Array",
  varbinary: "Uint8Array",
  json: "unknown",
}
const POSTGRES_ALIASES: Record<string, string> = {
  int4: "integer",
  int2: "smallint",
  int8: "bigint",
  float4: "real",
  float: "double precision",
  serial2: "smallserial",
  serial4: "serial",
  serial8: "bigserial",
  float8: "double precision",
  bool: "boolean",
  "character varying": "varchar",
  character: "char",
  bpchar: "char",
  "timestamp with time zone": "timestamptz",
  "timestamp without time zone": "timestamp",
}
const IGNORED_TYPE_WORDS = new Set(["unsigned", "signed", "zerofill"])

/** SQLite types a column by its declared name (the "INT", "CHAR", "CLOB", "TEXT", "REAL", "FLOA", "DOUB" and "BLOB" rules of its type affinity); a name matching none is `unknown`. */
function sqliteType(type: string): string | undefined {
  const name = type.toUpperCase()
  if (name === "NUMERIC") return "number"
  if (name.includes("INT")) return "number"
  if (/CHAR|CLOB|TEXT/.test(name)) return "string"
  if (name.includes("BLOB")) return "Uint8Array"
  if (/REAL|FLOA|DOUB/.test(name)) return "number"
  return undefined
}

/** The TypeScript type of a declared column type, or undefined for one typegen does not read. */
export function mapType(dialect: Dialect, declared: string): string | undefined {
  let type = declared
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word && !IGNORED_TYPE_WORDS.has(word))
    .join(" ")
  if (dialect === "sqlite") return sqliteType(type)
  if (dialect === "postgres") {
    type = POSTGRES_ALIASES[type] ?? type
    return POSTGRES[type]
  }
  return MYSQL[type]
}

const TYPE_STOPS = new Set([
  "not",
  "null",
  "primary",
  "default",
  "references",
  "check",
  "unique",
  "constraint",
  "collate",
  "generated",
  "as",
  "auto_increment",
  "autoincrement",
  "comment",
  "on",
  "key",
  "charset",
  "invisible",
  "visible",
  "after",
  "first",
  "stored",
  "virtual",
  "storage",
  "compression",
])

const CONSTRAINTS = new Set(["constraint", "primary", "unique", "check", "foreign", "like"])
const MYSQL_INDEXES = new Set(["key", "index", "fulltext", "spatial"])

/** The key of a table or column name in `Schema`: only Postgres tells the case of a name apart. */
export const nameKey = (dialect: Dialect, name: string): string => (dialect === "postgres" ? name : name.toLowerCase())

class Reader {
  schema: Schema = { tables: new Map(), warnings: [] }
  file = ""

  constructor(private dialect: Dialect) {}

  private display(tok: Token): string {
    return this.dialect === "postgres" && tok.kind === "word" ? tok.text.toLowerCase() : tok.text
  }

  private key(display: string): string {
    return nameKey(this.dialect, display)
  }

  /** A table constraint or index entry of a column list, as opposed to a column. `key` is reserved in MySQL, so only there an unquoted one starts an index; `exclude` is a Postgres constraint only before `USING` or `(`. */
  private isConstraint(item: Token[]): boolean {
    const first = item[0]
    if (first?.kind !== "word") return false
    if (CONSTRAINTS.has(first.lower)) return true
    if (this.dialect === "mysql" && MYSQL_INDEXES.has(first.lower)) return true
    return (
      this.dialect === "postgres" && first.lower === "exclude" && (isWord(item[1], "using") || isPunct(item[1], "("))
    )
  }

  private warn(message: string): void {
    this.schema.warnings.push(`${this.file}: ${message}`)
  }

  /** A possibly qualified name (`public.todos`): its last part. */
  private name(s: Token[], from: number): { display: string; next: number } | undefined {
    if (s[from]?.kind !== "word" && s[from]?.kind !== "ident") return undefined
    let i = from
    while (isPunct(s[i + 1], ".") && (s[i + 2]?.kind === "word" || s[i + 2]?.kind === "ident")) i += 2
    return { display: this.display(s[i]!), next: i + 1 }
  }

  private ifClause(s: Token[], i: number, ...words: string[]): number {
    return words.every((word, k) => isWord(s[i + k], word)) ? i + words.length : i
  }

  statement(s: Token[]): void {
    if (isWord(s[0], "create")) {
      let i = 1
      if (isWord(s[i], "or") && isWord(s[i + 1], "replace")) i += 2
      if (isWord(s[i], "unlogged")) i++
      if (isWord(s[i], "table")) this.createTable(s, i + 1)
    } else if (isWord(s[0], "rename") && isWord(s[1], "table")) this.renameTables(s)
    else if (isWord(s[0], "drop") && isWord(s[1], "table")) this.dropTable(s, 2)
    else if (isWord(s[0], "alter") && isWord(s[1], "table")) this.alterTable(s, 2)
  }

  private createTable(s: Token[], from: number): void {
    const i = this.ifClause(s, from, "if", "not", "exists")
    const ifNotExists = i !== from
    const name = this.name(s, i)
    if (!name) return
    const key = this.key(name.display)
    if (ifNotExists && this.schema.tables.has(key)) return
    this.schema.tables.delete(key)
    if (!isPunct(s[name.next], "(")) {
      this.warn(
        `CREATE TABLE ${name.display} without a column list is not read; ${JSON.stringify(name.display)} has no Row type`,
      )
      return
    }
    const end = closing(s, name.next)
    if (end < 0) {
      this.warn(
        `CREATE TABLE ${name.display} has unbalanced parentheses and is not read; ${JSON.stringify(name.display)} has no Row type`,
      )
      return
    }
    const table: Table = { name: name.display, columns: new Map() }
    const items = splitTop(s.slice(name.next + 1, end))
    for (const item of items) if (!this.isConstraint(item)) this.item(table, item)
    for (const item of items) if (this.isConstraint(item)) this.item(table, item)
    const options = s.slice(end + 1)
    if (isWord(options[0], "inherits"))
      this.warn(
        `CREATE TABLE ${name.display} INHERITS is not read; the columns of the parent table are missing from Row<${JSON.stringify(name.display)}>`,
      )
    const strict =
      this.dialect === "sqlite" &&
      options.some((tok, k) => isWord(tok, "strict") || (isWord(tok, "without") && isWord(options[k + 1], "rowid")))
    if (strict) for (const column of table.columns.values()) column.pkNotNull = true
    this.schema.tables.set(key, table)
  }

  /** MySQL `RENAME TABLE a TO b, c TO d`. */
  private renameTables(s: Token[]): void {
    let i = 2
    for (;;) {
      const from = this.name(s, i)
      if (!from || !isWord(s[from.next], "to")) return
      const to = this.name(s, from.next + 1)
      if (!to) return
      const table = this.schema.tables.get(this.key(from.display))
      if (table) this.renameTable(this.key(from.display), table, s[to.next - 1])
      if (!isPunct(s[to.next], ",")) return
      i = to.next + 1
    }
  }

  /** One entry of a column list: a column, or a constraint (only its `PRIMARY KEY` columns matter). */
  private item(table: Table, item: Token[], ifNotExists = false): void {
    if (!item.length) return
    if (this.isConstraint(item)) {
      if (isWord(item[0], "like")) {
        this.warn(`LIKE in table ${JSON.stringify(table.name)} is not read; its columns have no type`)
        return
      }
      const at = item.findIndex((tok, k) => isWord(tok, "primary") && isWord(item[k + 1], "key"))
      if (at < 0) return
      const open = item.findIndex((tok, k) => k > at && isPunct(tok, "("))
      const close = open < 0 ? -1 : closing(item, open)
      if (close < 0) return
      for (const part of splitTop(item.slice(open + 1, close))) {
        const column =
          part[0] && (part[0].kind === "word" || part[0].kind === "ident")
            ? table.columns.get(this.key(this.display(part[0])))
            : undefined
        if (column) column.primary = true
      }
      return
    }
    const nameTok = item[0]!
    if (nameTok.kind !== "word" && nameTok.kind !== "ident") return
    const display = this.display(nameTok)
    const key = this.key(display)
    if (ifNotExists && table.columns.has(key)) return
    table.columns.set(key, this.column(table, display, item.slice(1)))
  }

  private column(table: Table, name: string, rest: Token[]): Column {
    const words: string[] = []
    let array = false
    let i = 0
    for (; i < rest.length; i++) {
      const tok = rest[i]!
      if (tok.kind === "word") {
        if (TYPE_STOPS.has(tok.lower) || (tok.lower === "character" && isWord(rest[i + 1], "set"))) break
        words.push(tok.lower)
      } else if (isPunct(tok, "(")) {
        const close = closing(rest, i)
        if (close < 0) break
        i = close
      } else if (isPunct(tok, "[")) {
        array = true
        i = rest.findIndex((t, k) => k > i && isPunct(t, "]"))
        if (i < 0) break
      } else break
    }
    let notNull = false
    let primary = false
    let hasDefault = false
    let auto = false
    let depth = 0
    for (let k = i; k < rest.length; k++) {
      const tok = rest[k]!
      if (isPunct(tok, "(")) depth++
      else if (isPunct(tok, ")")) depth--
      else if (depth === 0) {
        if (isWord(tok, "not") && isWord(rest[k + 1], "null")) notNull = true
        else if (isWord(tok, "primary") && isWord(rest[k + 1], "key")) primary = true
        else if (isWord(tok, "identity")) notNull = auto = true
        else if (isWord(tok, "default")) hasDefault = true
        else if (isWord(tok, "generated", "auto_increment", "autoincrement")) auto = true
        else if (isWord(tok, "as") && isPunct(rest[k + 1], "(")) auto = true
      }
    }
    const declared = words.join(" ")
    if (words.length === 1 && /^(serial|smallserial|bigserial|serial2|serial4|serial8)$/.test(declared))
      notNull = auto = true
    if (this.dialect === "mysql" && declared === "serial") notNull = auto = true
    const where = `${JSON.stringify(table.name)}.${JSON.stringify(name)}`
    const column: Column = {
      name,
      base: "unknown",
      notNull,
      primary,
      pkNotNull: this.dialect !== "sqlite" || declared === "integer",
      hasDefault,
      auto,
      integer: declared === "integer" && !array,
    }
    const shown = declared + (array ? "[]" : "")
    const base = array ? undefined : mapType(this.dialect, declared)
    if (base) column.base = base
    else
      column.warning = `${this.file}: column ${where} has ${shown ? `type ${JSON.stringify(shown)}, which typegen does not read` : "no type"}; Row types it unknown`
    return column
  }

  private dropTable(s: Token[], from: number): void {
    let i = this.ifClause(s, from, "if", "exists")
    for (;;) {
      const name = this.name(s, i)
      if (!name) return
      this.schema.tables.delete(this.key(name.display))
      if (!isPunct(s[name.next], ",")) return
      i = name.next + 1
    }
  }

  private alterTable(s: Token[], from: number): void {
    let i = this.ifClause(s, from, "if", "exists")
    if (isWord(s[i], "only")) i++
    const name = this.name(s, i)
    if (!name) return
    const key = this.key(name.display)
    const table = this.schema.tables.get(key)
    if (!table) return
    for (const action of splitTop(s.slice(name.next))) this.action(key, table, action)
  }

  private action(key: string, table: Table, a: Token[]): void {
    const verb = a[0]?.kind === "word" ? a[0].lower : ""
    if (verb === "add") {
      let j = 1
      if (isWord(a[j], "column")) j++
      if (isPunct(a[j], "(")) {
        const close = closing(a, j)
        for (const item of splitTop(a.slice(j + 1, close < 0 ? a.length : close))) this.item(table, item)
        return
      }
      const afterIf = this.ifClause(a, j, "if", "not", "exists")
      this.item(table, a.slice(afterIf), afterIf !== j)
    } else if (verb === "drop") {
      let j = 1
      if (isWord(a[j], "constraint", "primary", "foreign", "index", "key", "check", "unique", "partition")) return
      if (isWord(a[j], "column")) j++
      j = this.ifClause(a, j, "if", "exists")
      const column = this.name(a, j)
      if (column) table.columns.delete(this.key(column.display))
    } else if (verb === "rename") {
      let j = 1
      if (isWord(a[j], "constraint", "index", "key")) return
      if (isWord(a[j], "to", "as")) return this.renameTable(key, table, a[j + 1])
      if (isWord(a[j], "column")) j++
      if (!isWord(a[j + 1], "to", "as")) return this.renameTable(key, table, a[j])
      const from = a[j]
      const to = a[j + 2]
      if (!from || !to) return
      const oldKey = this.key(this.display(from))
      const column = table.columns.get(oldKey)
      if (!column) return
      const display = this.display(to)
      const renamed = new Map<string, Column>()
      for (const [k, value] of table.columns) {
        if (k === oldKey)
          renamed.set(this.key(display), {
            ...column,
            name: display,
            warning: column.warning?.replace(JSON.stringify(column.name), JSON.stringify(display)),
          })
        else renamed.set(k, value)
      }
      table.columns = renamed
    } else if (
      verb === "modify" ||
      verb === "change" ||
      (verb === "alter" && a.some((tok) => isWord(tok, "type", "null")))
    ) {
      this.warn(
        `ALTER TABLE ${table.name} ${verb.toUpperCase()} is not read; Row<${JSON.stringify(table.name)}> may differ from the database`,
      )
    }
  }

  private renameTable(key: string, table: Table, to: Token | undefined): void {
    if (!to || (to.kind !== "word" && to.kind !== "ident")) return
    const display = this.display(to)
    this.schema.tables.delete(key)
    table.name = display
    this.schema.tables.set(this.key(display), table)
  }
}

/** The tables the migrations leave, read in order; any statement but `CREATE TABLE`, `ALTER TABLE` and `DROP TABLE` is ignored. */
export function readSchema(dialect: Dialect, migrations: readonly MigrationSource[]): Schema {
  const reader = new Reader(dialect)
  for (const { file, sql } of migrations) {
    reader.file = file
    const pieces = dialect === "mysql" && /^\s*delimiter\s/im.test(sql) ? delimited(sql) : [{ sql, whole: false }]
    for (const piece of pieces) {
      const tokens = tokenize(piece.sql, dialect)
      for (const statement of piece.whole ? [tokens] : statements(tokens)) reader.statement(statement)
    }
  }
  return reader.schema
}

/** The warnings of columns that are still in a table at the end, after the ones raised while reading. */
export function warningsOf(schema: Schema): string[] {
  const columns = [...schema.tables.values()].flatMap((table) => [...table.columns.values()])
  return [...schema.warnings, ...columns.flatMap((column) => (column.warning ? [column.warning] : []))]
}

const isNullable = (column: Column) => !column.notNull && !(column.primary && column.pkNotNull)

export const typeOfColumn = (column: Column): string =>
  isNullable(column) && column.base !== "unknown" ? `${column.base} | null` : column.base

/** A column an insert may leave out: nullable, with a default, filled by the database, or SQLite's rowid alias. */
export const isOptionalOnInsert = (column: Column, dialect: Dialect): boolean =>
  isNullable(column) || column.hasDefault || column.auto || (dialect === "sqlite" && column.primary && column.integer)
