import { DiagnosticError } from "hamur/server/internal"
import type { DatabaseName, DefaultDatabase, Insert, Row, TableName } from "../index.ts"
import type { Database, SqlValue } from "../types.ts"
import type { Factory } from "./define-factory.ts"
import { createFake, fakeSeed, seedOf } from "./fake.ts"
import { quote } from "./page.ts"
import { HAMUR_E5526 } from "../diagnostics/HAMUR_E5526.ts"

type Overrides<T extends TableName<C>, C extends DatabaseName> =
  Partial<Insert<T, C>> | ((n: number) => Partial<Insert<T, C>>)

/** What `factory(table)` returns. */
export interface TableFactory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> {
  make(count?: number, overrides?: Overrides<T, C>): Insert<T, C>[]
  create(count?: number, overrides?: Overrides<T, C>): Promise<Row<T, C>[]>
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/

function template(head: string, glue: string, tail: string, slots: number): TemplateStringsArray {
  const parts = slots === 0 ? [head + tail] : [head, ...Array<string>(slots - 1).fill(glue), tail]
  return Object.assign(parts, { raw: parts }) as TemplateStringsArray
}

function insertOf(db: Database, table: string, row: Record<string, unknown>) {
  const columns = Object.keys(row).filter((column) => row[column] !== undefined)
  for (const column of columns) {
    if (!IDENTIFIER.test(column))
      throw new DiagnosticError(HAMUR_E5526, { text: `factory("${table}"): "${column}" is not a column name` })
  }
  const into = `INSERT INTO ${quote(db.dialect, [table])}`
  const returning = db.dialect === "mysql" ? "" : " RETURNING *"
  const strings = columns.length
    ? template(
        `${into} (${columns.map((column) => quote(db.dialect, [column])).join(", ")}) VALUES (`,
        ", ",
        `)${returning}`,
        columns.length,
      )
    : template(db.dialect === "mysql" ? `${into} () VALUES ()` : `${into} DEFAULT VALUES`, "", returning, 0)
  const values = columns.map((column) => row[column] as SqlValue)
  return db.dialect === "mysql" ? db.run(strings, ...values) : db.sql<Record<string, unknown>>(strings, ...values)
}

/** `insert`s in one `batch`; mysql has no `returning`, so its rows are selected by id afterwards. */
async function insertRows(db: Database, table: string, rows: Array<Record<string, unknown>>) {
  const results = await db.batch(rows.map((row) => insertOf(db, table, row)))
  if (db.dialect !== "mysql") return (results as Array<Array<Record<string, unknown>>>).flat()
  const ids = (results as Array<{ lastInsertId?: number | string }>).map((result, index) => {
    const id = rows[index]!.id ?? result.lastInsertId
    if (id === undefined || id === null || id === 0)
      throw new DiagnosticError(HAMUR_E5526, {
        text: `factory("${table}").create: row ${index + 1} has no id to select it by; give it an id`,
      })
    return id as SqlValue
  })
  const found = await db.sql<Record<string, unknown>>(
    template(
      `SELECT * FROM ${quote(db.dialect, [table])} WHERE ${quote(db.dialect, ["id"])} IN (`,
      ", ",
      ")",
      ids.length,
    ),
    ...ids,
  )
  const byId = new Map(found.map((row) => [String(row.id), row]))
  return ids.map((id) => byId.get(String(id))!)
}

/** `n` counts from 1 per value, and the values of `fake` follow `HAMUR_FAKE_SEED` and the table. */
export function createFactory<T extends TableName<C>, C extends DatabaseName = DefaultDatabase>(
  table: T,
  connection: string,
  definition: Factory<T, C>,
  open: () => Database,
): TableFactory<T, C> {
  const fake = createFake(seedOf(fakeSeed(), `${connection}\0${table}`))
  let made = 0
  const make = (count = 1, overrides?: Overrides<T, C>): Insert<T, C>[] => {
    if (!Number.isSafeInteger(count) || count < 0)
      throw new DiagnosticError(HAMUR_E5526, { text: `factory("${table}") count must be an integer from 0` })
    return Array.from({ length: count }, () => {
      const n = ++made
      const given = typeof overrides === "function" ? overrides(n) : overrides
      return { ...(definition.make(n, fake) as object), ...(given as object | undefined) } as Insert<T, C>
    })
  }
  return {
    make,
    async create(count, overrides) {
      const rows = make(count, overrides)
      if (rows.length === 0) return []
      return (await insertRows(open(), table, rows as Array<Record<string, unknown>>)) as Row<T, C>[]
    },
  }
}
