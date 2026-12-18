import { mask } from "hamur/kit"
import type { Dialect } from "../types.ts"
import { nameKey, tokenize, typeOfColumn, type Column, type Schema, type Table, type Token } from "./schema.ts"

export interface QueryDatabase {
  dialect: Dialect
  schema: Schema
}

/** A query whose row typegen read and holds the named type to, or one it left alone and why. */
export type QueryCheck =
  | { place: string; skipped: string }
  | { place: string; named: string; read: string; partial: boolean; messages: string[] }

class Skip extends Error {}
const skip = (reason: string): never => {
  throw new Skip(reason)
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const key = (name: string) => (IDENTIFIER.test(name) ? name : JSON.stringify(name))

const END_OF_FROM = new Set([
  "where",
  "group",
  "order",
  "limit",
  "having",
  "offset",
  "window",
  "returning",
  "for",
  "fetch",
])
const COMPOUND = new Set(["union", "intersect", "except"])
const JOIN_START = new Set(["join", "inner", "left", "right", "full", "cross", "natural"])
const HINTS = ["use", "force", "ignore", "partition", "tablesample", "indexed", "not"]
const LITERALS = new Set([
  "null",
  "true",
  "false",
  "current_timestamp",
  "current_date",
  "current_time",
  "rowid",
  "oid",
  "_rowid_",
])
const BIGINT = { sqlite: "number", postgres: "string", mysql: "number | string" } as const
const SAFE_TYPE =
  /^(?:\s*(?:string|number|boolean|null|undefined|unknown|bigint|Date|Uint8Array|"[^"\\]*"|'[^'\\]*'|-?\d+(?:\.\d+)?|true|false|\||\(|\)|\[\]))+\s*$/

const isPunct = (token: Token | undefined, text: string) => token?.kind === "punct" && token.text === text
const isName = (token: Token | undefined): token is Token =>
  token !== undefined && (token.kind === "ident" || (token.kind === "word" && /^[A-Za-z_]/.test(token.text)))
const isWord = (token: Token | undefined, ...words: string[]) => token?.kind === "word" && words.includes(token.lower)

function splitTop(tokens: Token[]): Token[][] {
  const out: Token[][] = []
  let depth = 0
  let current: Token[] = []
  for (const token of tokens) {
    if (isPunct(token, "(")) depth++
    else if (isPunct(token, ")")) depth--
    if (depth === 0 && isPunct(token, ",")) {
      out.push(current)
      current = []
    } else current.push(token)
  }
  out.push(current)
  return out
}

function topLevel(tokens: Token[], predicate: (token: Token) => boolean): number {
  let depth = 0
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (isPunct(token, "(")) depth++
    else if (isPunct(token, ")")) depth--
    else if (depth === 0 && predicate(token)) return i
  }
  return -1
}

function bound(tokens: Token[], at: number): boolean {
  let depth = 0
  for (let i = 0; i < at; i++) {
    if (isPunct(tokens[i], "(")) depth++
    else if (isPunct(tokens[i], ")")) depth--
  }
  return depth > 0
}

function normalized(type: string): string {
  const text = type.replace(/\s+/g, " ").trim()
  if (/[()]/.test(text)) return text
  return [...new Set(text.split("|").map((member) => member.trim().replace(/^'([^']*)'$/, '"$1"')))].sort().join(" | ")
}

interface Selected {
  entries: Array<{ name: string; type: string }>
  partial: boolean
}

interface Source {
  alias: string
  table: Table
  left: boolean
}

function callOf(item: Token[]): boolean {
  if (!isWord(item[0], "count") || !isPunct(item[1], "(")) return false
  let depth = 0
  for (let i = 1; i < item.length; i++) {
    if (isPunct(item[i], "(")) depth++
    else if (isPunct(item[i], ")") && --depth === 0) return i === item.length - 1
  }
  return false
}

function select(sql: string, { dialect, schema }: QueryDatabase): Selected {
  const tokens = tokenize(sql, dialect)
  const first = tokens[0]?.lower
  if (first === "with") skip("a CTE")
  if (first === "select" && topLevel(tokens, (token) => token.kind === "word" && COMPOUND.has(token.lower)) !== -1)
    skip("a compound select")
  const lookup = (token: Token) => nameKey(dialect, token.kind === "ident" ? token.text : token.text.toLowerCase())
  const keyOf = (name: string) => (dialect === "postgres" ? name : name.toLowerCase())
  const resultAlias = (alias: Token) =>
    dialect === "postgres" && alias.kind === "word" ? alias.text.toLowerCase() : alias.text
  const tableOf = (token: Token | undefined): Table => {
    if (!isName(token)) return skip("a ${fragment} in the from clause")
    return schema.tables.get(lookup(token)) ?? skip("table " + token.text + " is not in the migrations typegen reads")
  }
  const sources: Source[] = []

  function readFrom(rest: Token[]): void {
    let i = 0
    let left = false
    const ends = (at: number) => at >= rest.length || (rest[at]!.kind === "word" && END_OF_FROM.has(rest[at]!.lower))
    while (true) {
      if (isPunct(rest[i], "(")) skip("a subquery in the from clause")
      let name = rest[i]
      i++
      if (isPunct(rest[i], ".")) {
        name = rest[i + 1]
        i += 2
      }
      const table = tableOf(name)
      let alias = name!.text
      if (isWord(rest[i], "as")) {
        alias = rest[i + 1]?.text ?? alias
        i += 2
      } else if (
        isName(rest[i]) &&
        !ends(i) &&
        !isWord(rest[i], "on", "using") &&
        !(rest[i]!.kind === "word" && JOIN_START.has(rest[i]!.lower))
      ) {
        if (isWord(rest[i], ...HINTS)) skip("an index hint or sampling clause after the table")
        alias = rest[i]!.text
        i++
      }
      if (isWord(rest[i], ...HINTS)) skip("an index hint or sampling clause after the table")
      sources.push({ alias, table, left })
      if (isWord(rest[i], "on", "using")) {
        i++
        let depth = 0
        while (i < rest.length) {
          const token = rest[i]!
          if (isPunct(token, "(")) depth++
          else if (isPunct(token, ")")) depth--
          else if (
            depth === 0 &&
            token.kind === "word" &&
            (JOIN_START.has(token.lower) || END_OF_FROM.has(token.lower))
          )
            break
          i++
        }
      }
      if (ends(i)) return
      if (isPunct(rest[i], ",")) skip("a comma join")
      const word = rest[i]!.lower
      if (word === "right" || word === "full" || word === "cross" || word === "natural") skip(word + " join")
      if (word === "left" || word === "inner") {
        left = word === "left"
        i++
        if (isWord(rest[i], "outer")) i++
        if (!isWord(rest[i], "join")) skip("an unreadable join")
        i++
      } else if (word === "join") {
        left = false
        i++
      } else skip("an unreadable from clause at " + rest[i]!.text)
    }
  }

  let list: Token[]
  if (first === "select") {
    let start = 1
    if (isWord(tokens[1], "distinct")) {
      start = 2
      if (isWord(tokens[2], "on")) skip("distinct on")
    }
    const from = topLevel(tokens, (token) => token.kind === "word" && token.lower === "from")
    list = tokens.slice(start, from === -1 ? undefined : from)
    if (list.some((token, at) => isPunct(token, "?") && !bound(list, at))) skip("a ${fragment} in the select list")
    if (from !== -1) readFrom(tokens.slice(from + 1))
  } else if (first === "insert" || first === "update" || first === "delete") {
    const returning = topLevel(tokens, (token) => token.kind === "word" && token.lower === "returning")
    if (returning === -1) return skip("the statement has no returning clause")
    const head = tokens.slice(0, returning)
    if (first === "update" && topLevel(head, (token) => isWord(token, "from", "join")) !== -1)
      skip("an update with a from or join clause")
    if (first === "delete" && topLevel(head, (token) => isWord(token, "using", "join")) !== -1)
      skip("a delete with a using clause")
    let at = head.findIndex((_, i) => i > 0 && isWord(head[i - 1], first === "update" ? "update" : "into", "from"))
    if (at === -1) skip("the statement has no target table")
    let name = head[at]
    if (isPunct(head[at + 1], ".")) {
      name = head[at + 2]
      at += 2
    }
    const table = tableOf(name)
    let alias = name!.text
    const next = head[at + 1]
    if (isWord(next, "as")) alias = head[at + 2]?.text ?? alias
    else if (
      first !== "insert" &&
      isName(next) &&
      !isWord(next, "set", "where", "using", "returning", "order", "limit")
    )
      alias = next.text
    sources.push({ alias, table, left: false })
    list = tokens.slice(returning + 1)
  } else return skip("the statement is " + (first ?? "empty"))

  const nullable = (type: string, left: boolean) =>
    left && type !== "unknown" && !type.endsWith("| null") ? type + " | null" : type
  const entries: Selected["entries"] = []
  const seen = new Set<string>()
  let partial = false
  const add = (name: string, type: string | undefined) => {
    if (seen.has(keyOf(name))) skip("the result name " + name + " is there twice")
    seen.add(keyOf(name))
    if (type === undefined) partial = true
    else entries.push({ name, type })
  }
  const resultName = (alias: Token | undefined, column: Column, written: Token): string => {
    if (alias) return resultAlias(alias)
    if (dialect !== "postgres" && written.text !== column.name)
      skip("the column " + written.text + " is spelled other than " + column.name)
    return column.name
  }
  const fromTable = (qualifier: Token): Source => {
    const found = sources.filter((source) => keyOf(source.alias) === keyOf(qualifier.text))
    if (found.length !== 1) skip("the table " + qualifier.text + " is not in the from clause")
    return found[0]!
  }
  const expand = (source: Source) => {
    for (const column of source.table.columns.values()) add(column.name, nullable(typeOfColumn(column), source.left))
  }

  for (let item of splitTop(list)) {
    if (item.length === 0) skip("an empty select item")
    let alias: Token | undefined
    const n = item.length
    if (n >= 3 && isWord(item[n - 2], "as") && isName(item[n - 1])) {
      alias = item[n - 1]
      item = item.slice(0, n - 2)
    } else if (n >= 2 && isName(item[n - 1]) && (isName(item[n - 2]) || isPunct(item[n - 2], ")"))) {
      const body = item.slice(0, n - 1)
      const simple =
        (body.length === 1 && isName(body[0])) ||
        (body.length === 3 && isName(body[0]) && isPunct(body[1], ".") && isName(body[2])) ||
        callOf(body)
      if (simple) {
        alias = item[n - 1]
        item = body
      }
    }
    if (item.length === 1 && isPunct(item[0], "*") && alias === undefined) {
      for (const source of sources) expand(source)
    } else if (
      item.length === 3 &&
      isName(item[0]) &&
      isPunct(item[1], ".") &&
      isPunct(item[2], "*") &&
      alias === undefined
    ) {
      expand(fromTable(item[0]))
    } else if (item.length === 1 && isName(item[0])) {
      const token = item[0]
      const found = sources.flatMap((source) => {
        const column = source.table.columns.get(lookup(token))
        return column ? [{ source, column }] : []
      })
      if (found.length > 1) skip("the column " + token.text + " is in two tables")
      if (found.length === 0) {
        if (token.kind === "word" && LITERALS.has(token.lower)) add(alias ? resultAlias(alias) : token.text, undefined)
        else skip("the column " + token.text + " is in no table of the query")
      } else
        add(resultName(alias, found[0]!.column, token), nullable(typeOfColumn(found[0]!.column), found[0]!.source.left))
    } else if (item.length === 3 && isName(item[0]) && isPunct(item[1], ".") && isName(item[2])) {
      const source = fromTable(item[0])
      const column =
        source.table.columns.get(lookup(item[2])) ??
        skip("table " + source.table.name + " has no column " + item[2].text)
      add(resultName(alias, column, item[2]), nullable(typeOfColumn(column), source.left))
    } else if (callOf(item)) {
      if (alias) add(resultAlias(alias), BIGINT[dialect])
      else if (dialect === "postgres") add("count", BIGINT[dialect])
      else partial = true
    } else if (alias) add(resultAlias(alias), undefined)
    else partial = true
  }
  return { entries, partial }
}

interface NamedType {
  text: string
  columns: Array<{ name: string; type: string }>
  base?: string
  baseColumns?: Array<{ name: string; type: string }>
}

const ROW = /^Row\s*<\s*(["'])([^"'\\]*)\1\s*(?:,\s*(["'])([^"'\\]*)\3\s*)?>$/
const SUBSET = /^(Pick|Omit)\s*<\s*(Row\s*<[^<>]*>)\s*,\s*((?:["'][^"'\\]*["']\s*\|?\s*)+)>$/

const rowColumns = (table: Table) =>
  [...table.columns.values()].map((column) => ({ name: column.name, type: typeOfColumn(column) }))

function splitProperties(body: string): string[] {
  const out: string[] = []
  let depth = 0
  let quote = ""
  let current = ""
  for (const char of body) {
    if (quote) {
      if (char === quote) quote = ""
    } else if (char === '"' || char === "'") quote = char
    else if ("({[<".includes(char)) depth++
    else if (")}]>".includes(char)) depth--
    if (depth === 0 && !quote && (char === ";" || char === "," || char === "\n")) {
      out.push(current)
      current = ""
    } else current += char
  }
  out.push(current)
  return out.map((part) => part.trim()).filter((part) => part !== "")
}

function readNamed(
  argument: string,
  databases: Record<string, QueryDatabase>,
): { named: NamedType; database: QueryDatabase } {
  const text = argument.replace(/\s+/g, " ").trim()
  const names = Object.keys(databases)
  const pick = (connection: string | undefined): [string, QueryDatabase] => {
    const name = connection ?? (names.includes("default") ? "default" : names.length === 1 ? names[0] : undefined)
    if (name === undefined) return skip("the connection of the query is not named")
    const database = databases[name]
    if (!database) return skip("the connection " + name + " is not configured")
    return [name, database]
  }
  const tableOfRow = (row: RegExpExecArray) => {
    const [name, database] = pick(row[4])
    const table = database.schema.tables.get(nameKey(database.dialect, row[2]!))
    if (!table) return skip("Row names table " + row[2] + ", which the migrations of " + name + " do not create")
    return { table, database }
  }
  const row = ROW.exec(text)
  if (row) {
    const { table, database } = tableOfRow(row)
    const columns = rowColumns(table)
    return { named: { text, columns, base: text, baseColumns: columns }, database }
  }
  const subset = SUBSET.exec(text)
  if (subset) {
    const base = ROW.exec(subset[2]!.replace(/\s+/g, " "))
    if (!base) return skip("the type argument is not in a form typegen reads")
    const { table, database } = tableOfRow(base)
    const all = rowColumns(table)
    const keys = [...subset[3]!.matchAll(/["']([^"'\\]*)["']/g)].map((found) => found[1]!)
    if (subset[1] === "Pick" && keys.some((name) => !all.some((column) => column.name === name)))
      skip("Pick names a column that table " + table.name + " does not have")
    const columns =
      subset[1] === "Pick"
        ? all.filter((column) => keys.includes(column.name))
        : all.filter((column) => !keys.includes(column.name))
    return { named: { text, columns, base: subset[2]!.replace(/\s+/g, " "), baseColumns: all }, database }
  }
  if (text.startsWith("{") && text.endsWith("}")) {
    const [, database] = pick(undefined)
    const columns: NamedType["columns"] = []
    const members: string[] = []
    for (const part of splitProperties(argument.trim().slice(1, -1))) {
      const property = /^(?:([A-Za-z_$][\w$]*)|"([^"\\]*)"|'([^'\\]*)')(\?)?\s*:\s*([\s\S]+)$/.exec(part)
      if (!property) return skip("the object type has a member typegen does not read")
      const name = (property[1] ?? property[2] ?? property[3])!
      const type = property[5]!.replace(/\s+/g, " ").trim()
      if (!SAFE_TYPE.test(type)) return skip("the type of " + name + " is not one typegen reads")
      columns.push({ name, type: property[4] ? type + " | undefined" : type })
      members.push(key(name) + (property[4] ? "?" : "") + ": " + type)
    }
    return { named: { text: "{ " + members.join("; ") + " }", columns }, database }
  }
  return skip("the type argument is not in a form typegen reads")
}

function describe(named: NamedType, read: Selected): string[] {
  const have = new Map(named.columns.map((column) => [column.name, column.type]))
  const seen = new Set(read.entries.map((entry) => entry.name))
  const messages: string[] = []
  const extra = read.entries.filter((entry) => !have.has(entry.name)).map((entry) => entry.name)
  if (extra.length) messages.push("the query selects " + extra.join(", ") + ", which the named row does not have")
  for (const entry of read.entries) {
    const type = have.get(entry.name)
    if (type !== undefined && normalized(type) !== normalized(entry.type))
      messages.push("the query returns " + entry.name + " as " + entry.type + ", but " + named.text + " says " + type)
  }
  const missing = read.partial
    ? []
    : named.columns.filter((column) => !seen.has(column.name)).map((column) => column.name)
  if (missing.length) {
    const base = named.baseColumns
    const fits =
      named.base !== undefined &&
      base !== undefined &&
      read.entries.every((entry) =>
        base.some((column) => column.name === entry.name && normalized(column.type) === normalized(entry.type)),
      )
    const advice = fits
      ? "; name the row it returns: Pick<" +
        named.base +
        ", " +
        read.entries.map((entry) => JSON.stringify(entry.name)).join(" | ") +
        ">"
      : ""
    messages.push("the query does not select " + missing.join(", ") + ", which " + named.text + " names" + advice)
  }
  return messages
}

function typeArgumentsEnd(masked: string, open: number): number {
  let angle = 0
  let nest = 0
  for (let i = open; i < masked.length; i++) {
    const c = masked[i]
    if (c === "(" || c === "[" || c === "{") nest++
    else if (c === ")" || c === "]" || c === "}") {
      if (--nest < 0) return -1
    } else if (nest === 0) {
      if (c === "<") angle++
      else if (c === ">" && masked[i - 1] !== "=" && --angle === 0) return i + 1
    }
  }
  return -1
}

/** The closing backtick of the template that opens at open in masked code, and the ranges of its text between the interpolations. */
function templateEnd(masked: string, open: number): { end: number; text: Array<[number, number]> } | undefined {
  const text: Array<[number, number]> = []
  const expression = (at: number): number => {
    let depth = 0
    for (let j = at; j < masked.length; j++) {
      const c = masked[j]
      if (c === "{") depth++
      else if (c === "}") {
        if (depth === 0) return j
        depth--
      } else if (c === "`") {
        const inner = templateEnd(masked, j)
        if (!inner) return -1
        j = inner.end
      }
    }
    return -1
  }
  let from = open + 1
  let i = open + 1
  while (i < masked.length) {
    if (masked[i] === "`") {
      text.push([from, i])
      return { end: i, text }
    }
    if (masked[i] === "$" && masked[i + 1] === "{") {
      text.push([from, i])
      const close = expression(i + 2)
      if (close === -1) return undefined
      i = close + 1
      from = i
    } else i++
  }
  return undefined
}

const CALL = /\.\s*(sql|first)\b\s*(?=<)/g
const TEMPLATE_CALL = /\.\s*(?:sql|first|run)\b\s*(?=[<`])/g

/** Each call sql or first with a type argument and a template literal in a file: its row read and compared with the type it names, or skipped with the reason. */
export function readQueries(source: string, shown: string, databases: Record<string, QueryDatabase>): QueryCheck[] {
  const masked = mask(source, { jsx: false })
  const checks: QueryCheck[] = []
  for (const found of masked.matchAll(CALL)) {
    const nameAt = found.index + found[0].indexOf(found[1]!)
    const open = found.index + found[0].length
    const end = typeArgumentsEnd(masked, open)
    if (end === -1) continue
    let at = end
    while (/\s/.test(masked[at] ?? "")) at++
    if (masked[at] !== "`") continue
    const template = templateEnd(masked, at)
    if (!template) continue
    let line = 1
    let lineStart = 0
    for (let i = 0; i < nameAt; i++)
      if (source[i] === "\n") {
        line++
        lineStart = i + 1
      }
    const place = shown + ":" + line + ":" + (nameAt - lineStart + 1)
    try {
      const sql = template.text.map(([from, to]) => source.slice(from, to)).join("?")
      const { named, database } = readNamed(source.slice(open + 1, end - 1), databases)
      const read = select(sql, database)
      if (read.entries.length === 0) skip("no column is read")
      checks.push({
        place,
        named: named.text,
        read: "{ " + read.entries.map((entry) => key(entry.name) + ": " + entry.type).join("; ") + " }",
        partial: read.partial,
        messages: describe(named, read),
      })
    } catch (error) {
      if (!(error instanceof Skip)) throw error
      checks.push({ place, skipped: error.message })
    }
  }
  return checks
}

const TABLE_INTRO = new Set(["from", "join", "into", "update", "table", "using", "truncate"])
const LIST_INTRO = new Set(["from", "using"])
const LIST_END = new Set([...END_OF_FROM, "set", "on", "values", "select", ...COMPOUND, ...JOIN_START])
const TABLE_FILLER = new Set(["only", "if", "not", "exists", "of"])
const READS_ROWS = new Set(["select", "delete", "update"])
const NOT_A_TABLE = new Set(["select", "with", "values"])
const MAY_CALL = new Set(["from", "join", "using"])
const MAY_NEST = new Set(["from", "join"])

interface Scope {
  reads: boolean
  list: boolean
  cte?: string
}

/** The index of the `(` that opens the body of a common table expression named by the token at `at`, or -1. */
function cteBody(tokens: Token[], at: number): number {
  let i = at + 1
  if (isPunct(tokens[i], "(")) {
    for (let depth = 0; i < tokens.length; i++) {
      if (isPunct(tokens[i], "(")) depth++
      else if (isPunct(tokens[i], ")") && --depth === 0) {
        i++
        break
      }
    }
  }
  if (!isWord(tokens[i], "as")) return -1
  i++
  if (isWord(tokens[i], "not")) i++
  if (isWord(tokens[i], "materialized")) i++
  return isPunct(tokens[i], "(") ? i : -1
}

/** The tables a statement names where a table goes: after from, join, into, update, table, using and truncate, through the comma list of from and using, a schema qualifier read through; a from outside a select, delete or update (`extract(year from x)`), a function called in from, and a common table expression are no table. */
function tablesOf(sql: string, dialect: Dialect): string[] {
  const tokens = tokenize(sql, dialect)
  const names: string[] = []
  const ctes = new Set<string>()
  const scopes: Scope[] = [{ reads: false, list: false }]
  let expect = false
  let intro = ""
  let recursive = false
  let pending: { name: string; open: number } | undefined
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (isPunct(token, "(")) {
      const cte = pending?.open === i ? pending.name : undefined
      if (cte && recursive) ctes.add(cte)
      scopes.push({ reads: false, list: false, cte })
    } else if (isPunct(token, ")") && scopes.length > 1) {
      const closed = scopes.pop()!
      if (closed.cte) ctes.add(closed.cte)
    }
    const scope = scopes[scopes.length - 1]!
    if (token.kind === "word" && READS_ROWS.has(token.lower)) scope.reads = true
    else if (isWord(token, "recursive") && isWord(tokens[i - 1], "with")) recursive = true
    else if (!expect && isName(token)) {
      const open = cteBody(tokens, i)
      if (open !== -1) pending = { name: token.text.toLowerCase(), open }
    }
    if (token.kind === "word" && TABLE_INTRO.has(token.lower) && (token.lower !== "from" || scope.reads)) {
      expect = true
      intro = token.lower
      scope.list = LIST_INTRO.has(token.lower)
    } else if (expect) {
      if (isPunct(token, ".") || (token.kind === "word" && TABLE_FILLER.has(token.lower))) continue
      if (isPunct(token, "(") && MAY_NEST.has(intro)) continue
      if (isName(token) && !(token.kind === "word" && NOT_A_TABLE.has(token.lower))) {
        const after = tokens[i + 1]
        const qualifier = isPunct(after, ".")
        const called = isPunct(after, "(") && MAY_CALL.has(intro)
        if (!qualifier && !called && !ctes.has(token.text.toLowerCase())) names.push(token.text)
        expect = qualifier
      } else expect = false
    } else if (isPunct(token, ",") && scope.list) {
      expect = true
      intro = "from"
    } else if (token.kind === "word" && LIST_END.has(token.lower) && scope.list) scope.list = false
  }
  return names
}

export interface SqlTable {
  line: number
  table: string
}

/** The tables named by each tagged template of a call sql, first or run in a file, with or without a type argument; a template whose text cannot be read names none, and a `${value}` is a bound parameter that names nothing. */
export function readSqlTables(source: string, dialect: Dialect): SqlTable[] {
  const masked = mask(source, { jsx: false })
  const found: SqlTable[] = []
  for (const call of masked.matchAll(TEMPLATE_CALL)) {
    let at = call.index + call[0].length
    if (masked[at] === "<") {
      at = typeArgumentsEnd(masked, at)
      if (at === -1) continue
      while (/\s/.test(masked[at] ?? "")) at++
    }
    if (masked[at] !== "`") continue
    const template = templateEnd(masked, at)
    if (!template) continue
    let line = 1
    for (let i = 0; i < at; i++) if (source[i] === "\n") line++
    const sql = template.text
      .map(([from, to]) => source.slice(from, to))
      .join("?")
      .replaceAll("\\`", "`")
    for (const table of tablesOf(sql, dialect)) found.push({ line, table })
  }
  return found
}

const HEAD = [
  'import type { Row } from "@hamur/db"',
  "export type { Row }",
  "export type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false",
  "export type Same<A, B> = [keyof A] extends [keyof B]",
  "  ? [keyof B] extends [keyof A]",
  "    ? { [K in keyof A]: K extends keyof B ? Eq<A[K], B[K]> : false }[keyof A] extends true",
  "      ? true",
  "      : false",
  "    : false",
  "  : false",
  "export type Some<A, B> = { [K in keyof B]: K extends keyof A ? Eq<A[K], B[K]> : false }[keyof B] extends true ? true : false",
  "export declare function check<Named, Read, Part extends boolean = false>(",
  "  ...same: (Part extends true ? Some<Named, Read> : Same<Named, Read>) extends true ? [] : [named: Named, read: Read]",
  "): void",
]

/** The text of queries.check.ts: a call of check per query read, a line per query skipped. */
export function queriesCheckFile(checks: readonly QueryCheck[]): string {
  const read = checks.filter((check) => "named" in check).length
  const lines = ["// " + read + " queries checked, " + (checks.length - read) + " skipped", ...HEAD]
  for (const check of checks) {
    if ("skipped" in check) lines.push("// skipped " + check.place + ": " + check.skipped)
    else
      lines.push(
        "// " + check.place,
        ...check.messages.map((message) => "// " + message),
        "check<" + check.named + ", " + check.read + (check.partial ? ", true" : "") + ">()",
      )
  }
  return lines.join("\n") + "\n"
}
