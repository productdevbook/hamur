import { Database as SQLite, type SQLQueryBindings } from "bun:sqlite"

interface FakeResult {
  results: Record<string, unknown>[]
  success: true
  meta: { changes: number; last_row_id: number }
}

/** D1's type conversion: null, number, string, boolean and bytes bind; anything else (a bigint) is refused as D1 refuses it. */
function bindable(value: unknown): SQLQueryBindings {
  if (value === null || typeof value === "number" || typeof value === "string") return value
  if (typeof value === "boolean") return value ? 1 : 0
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  throw new Error(`D1_TYPE_ERROR: Type '${typeof value}' not supported for value '${String(value)}'`)
}

/** Throws as D1 does for a LIKE or GLOB pattern over 50 bytes, bound or written in the text; SQLite takes 50,000. */
function checkPatterns(text: string, values: readonly SQLQueryBindings[]): void {
  let next = 0
  let pattern = false
  for (const [token, number] of text.matchAll(
    /'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|\?(\d+)?|\w+|\S/g,
  )) {
    if (/^(?:--|\/\*)/.test(token) || (pattern && token === "(")) continue
    let value: unknown
    if (token.startsWith("?")) {
      const index = number ? Number(number) - 1 : next
      next = Math.max(next, index + 1)
      value = values[index]
    } else if (token.startsWith("'")) value = token.slice(1, -1).replaceAll("''", "'")
    if (pattern && typeof value === "string" && Buffer.byteLength(value) > 50)
      throw new Error("D1_ERROR: LIKE or GLOB pattern too complex: SQLITE_ERROR")
    pattern = /^(?:like|glob)$/i.test(token)
  }
}

/** D1 gives a blob back as an array of bytes. */
const d1Row = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Uint8Array ? [...value] : value]))

class FakeStatement {
  readonly db: SQLite
  readonly text: string
  readonly values: SQLQueryBindings[]

  constructor(db: SQLite, text: string, values: SQLQueryBindings[] = []) {
    this.db = db
    this.text = text
    this.values = values
  }

  bind(...values: unknown[]): FakeStatement {
    return new FakeStatement(this.db, this.text, values.map(bindable))
  }

  execute(): FakeResult {
    checkPatterns(this.text, this.values)
    const statement = this.db.query<Record<string, unknown>, SQLQueryBindings[]>(this.text)
    if (statement.columnNames.length) {
      const results = statement.all(...this.values).map(d1Row)
      const { changes, id } = this.db
        .query<{ changes: number; id: number }, []>("select changes() as changes, last_insert_rowid() as id")
        .get()!
      return {
        results,
        success: true,
        meta: { changes: /^\s*select\b/i.test(this.text) ? 0 : changes, last_row_id: id },
      }
    }
    const { changes, lastInsertRowid } = statement.run(...this.values)
    return { results: [], success: true, meta: { changes, last_row_id: Number(lastInsertRowid) } }
  }

  async all(): Promise<FakeResult> {
    return this.execute()
  }

  async run(): Promise<FakeResult> {
    return this.execute()
  }

  async first(column?: string): Promise<unknown> {
    const row = this.execute().results[0]
    if (!row) return null
    return column === undefined ? row : row[column]
  }
}

/** A D1 binding (`env.DB`) over `bun:sqlite` for tests: `prepare().bind().all()/first()/run()`, an atomic `batch` and `exec`. */
export function fakeD1(path = ":memory:") {
  const db = new SQLite(path, { create: true, strict: true })
  return {
    prepare: (text: string) => new FakeStatement(db, text),
    async batch(statements: FakeStatement[]): Promise<FakeResult[]> {
      return db.transaction(() => statements.map((statement) => statement.execute()))()
    },
    /** As D1's `exec`: the trimmed text split at `\n`, each line a query of its own. */
    async exec(text: string) {
      const started = performance.now()
      const lines = text.trim().split("\n")
      for (const [index, line] of lines.entries()) {
        try {
          checkPatterns(line, [])
          db.run(line)
        } catch (error) {
          throw new Error(`D1_EXEC_ERROR: Error in line ${index + 1}: ${line}: ${(error as Error).message}`)
        }
      }
      return { count: lines.length, duration: performance.now() - started }
    },
    close: () => db.close(),
  }
}
