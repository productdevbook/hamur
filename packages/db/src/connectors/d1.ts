/// <reference path="../env.d.ts" />
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5534 } from "../diagnostics/HAMUR_E5534.ts"
import { HAMUR_E5535 } from "../diagnostics/HAMUR_E5535.ts"
import { outsideWorker } from "hamur/server"
import {
  insertId,
  type BatchStatement,
  type Connector,
  type ConnectorOptions,
  type ConnectorSession,
} from "../runtime/connector.ts"
import type { RunResult } from "../types.ts"
import { HAMUR_E5527 } from "../diagnostics/HAMUR_E5527.ts"
import { HAMUR_E5532 } from "../diagnostics/HAMUR_E5532.ts"
import { HAMUR_E5533 } from "../diagnostics/HAMUR_E5533.ts"

interface D1Result {
  results?: Record<string, unknown>[]
  meta: { changes?: number; last_row_id?: number | null }
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  all(): Promise<D1Result>
  run(): Promise<D1Result>
}

/** The part of a D1 binding (`env.DB`) the connector calls. */
export interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>
}

/** `env` of `cloudflare:workers`, imported at first use through a specifier the bundler leaves alone; on Bun outside `hamur dev` (`hamur task run --prod`) the error names the binding and, in a task, `tasks.http`. */
async function workersEnv(name: string, binding: string | undefined): Promise<Record<string, unknown>> {
  const specifier = "cloudflare:workers"
  try {
    return ((await import(specifier)) as { env: Record<string, unknown> }).env
  } catch {
    if (import.meta.dev) {
      throw new DiagnosticError(HAMUR_E5532, {
        text: `db.connections.${name} uses d1, which hamur dev reaches only through the app's wrangler; set db.connections.${name}.dev to a bun-sqlite connection`,
      })
    }
    return outsideWorker(`db.connections.${name} uses the d1 binding ${JSON.stringify(binding)}`)
  }
}

/** D1 binds no bigint: one in the safe range binds as a number, a larger one as its decimal text, which an INTEGER column stores as the integer. */
const param = (value: unknown) =>
  typeof value === "bigint"
    ? value <= BigInt(Number.MAX_SAFE_INTEGER) && value >= BigInt(Number.MIN_SAFE_INTEGER)
      ? Number(value)
      : String(value)
    : value

/** D1 reads a blob back as an array of bytes; the connector gives a `Uint8Array`. */
function rowOf(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row))
    out[key] = Array.isArray(value) ? Uint8Array.from(value as number[]) : value
  return out
}

/**
 * The statements of SQLite text, split at `;` outside quotes, brackets and comments, comments dropped; a `CREATE TRIGGER` runs
 * to its `END`. D1's own `exec` sends each line as a query of its own, so multi-line text cannot go through it.
 */
export function sqliteStatements(sql: string): string[] {
  const statements: string[] = []
  let current = ""
  const push = () => {
    if (current.trim()) statements.push(current.trim())
    current = ""
  }
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i]!
    const next = sql[i + 1]
    if (char === "'" || char === '"' || char === "`" || char === "[") {
      const close = char === "[" ? "]" : char
      let end = i + 1
      while (end < sql.length) {
        if (sql[end] === close && close !== "]" && sql[end + 1] === close) end += 2
        else if (sql[end] === close) break
        else end++
      }
      current += sql.slice(i, end + 1)
      i = end
    } else if (char === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++
      current += "\n"
    } else if (char === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2)
      i = end < 0 ? sql.length : end + 1
      current += " "
    } else if (char === ";") {
      if (/^\s*create\s+(?:temp\s+|temporary\s+)?trigger\b/i.test(current) && !/\bend\s*$/i.test(current))
        current += char
      else push()
    } else current += char
  }
  push()
  return statements
}

const written = ({ meta }: D1Result): RunResult => {
  const changes = meta.changes ?? 0
  const id = insertId(meta.last_row_id)
  return id === undefined ? { changes } : { changes, lastInsertId: id }
}

/** `env[binding]` of `cloudflare:workers`; `batch` is D1's `batch`, and `transaction` is refused, as D1 has none. */
export default async function openD1(
  { name, binding }: ConnectorOptions,
  env: () => Promise<Record<string, unknown>> = () => workersEnv(name, binding),
): Promise<Connector> {
  if (!binding) throw new DiagnosticError(HAMUR_E5527, { text: "The d1 connector needs a binding" })
  const db = (await env())[binding] as D1Database | undefined
  if (!db || typeof db.prepare !== "function" || typeof db.batch !== "function") {
    throw new DiagnosticError(HAMUR_E5533, {
      text: `The d1 connector found no D1 binding "${binding}" in env (db.connections.${name}.binding; declare it in d1_databases of the wrangler config)`,
    })
  }
  const statement = (text: string, params: unknown[]) => {
    const prepared = db.prepare(text)
    return params.length ? prepared.bind(...params.map(param)) : prepared
  }
  const session: ConnectorSession = {
    all: async (text, params) => ((await statement(text, params).all()).results ?? []).map(rowOf),
    run: async (text, params) => written(await statement(text, params).run()),
    async exec(text) {
      const statements = sqliteStatements(text)
      if (statements.length) await db.batch(statements.map((sql) => db.prepare(sql)))
    },
  }
  return {
    ...session,
    concurrent: true,
    async batch(statements: BatchStatement[]) {
      const results = await db.batch(statements.map(({ text, params }) => statement(text, params)))
      return results.map((result, index) =>
        statements[index]!.kind === "run" ? written(result) : (result.results ?? []).map(rowOf),
      )
    },
    async transaction() {
      throw new DiagnosticError(HAMUR_E5535, {})
    },
    async reserve() {
      throw new DiagnosticError(HAMUR_E5534, { name })
    },
    async close() {},
  }
}
