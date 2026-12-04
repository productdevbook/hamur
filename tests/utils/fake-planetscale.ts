import { Database } from "bun:sqlite"

export const FAKE_PLANETSCALE_USER = "fakeuser"
export const FAKE_PLANETSCALE_PASSWORD = "pscale_pw_fake"

const MESSAGE_LIMIT = 64 * 1024 * 1024
const ROW_LIMIT = 100_000
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
const failure = (status: number, code: string, message: string) => json({ error: { code, message } }, status)
const MYSQL_SYNTAX =
  "You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use"
const HEX = "X'[0-9a-f]*'"

interface Tx {
  id: number
  ephemeral: boolean
  held: Map<string, "S" | "X">
  undo: Map<string, { table: string; key: string; row: Record<string, unknown> | null }>
  waitingFor: Set<Tx>
  session?: Sess
}
interface Sess {
  signature: string
  counter: number
  tx?: Tx
}

/**
 * The HTTP SQL API of PlanetScale as `@planetscale/database@2.0.0` meets it, on one `Bun.serve` over `bun:sqlite`. `POST
 * /psdb.v1alpha1.Database/Execute` takes Basic auth and a JSON body of exactly `{ query, session }` and answers
 * `{ session, result: { fields, rows, rowsAffected, insertId } }`, each row as `{ lengths, values }` (byte lengths as strings, `-1`
 * for NULL, the bytes of all columns joined and base64 encoded); a statement error is HTTP 200 with `{ session, error }`, a rejected
 * login HTTP 401. The session changes with every answer, errors included, and a request that carries an older one is refused.
 * The API binds nothing, so a query with a quote, a double quote or a `?` outside a hex literal `X'..'` is a MySQL syntax error.
 * Limits of PlanetScale: a query or an answer over 64 MiB fails, and so does a statement that returns or changes over 100000 rows.
 * Locks are per row as in InnoDB: an insert that finds its key takes a shared lock (`INSERT IGNORE`), `ON DUPLICATE KEY UPDATE`,
 * `REPLACE`, `UPDATE`, `DELETE` and `SELECT … FOR UPDATE` an exclusive one, held to `COMMIT` or `ROLLBACK`; a multi-row statement
 * locks its rows in order, one after another. A request that would close a cycle of waits is the victim of errno 1213 and its
 * transaction is rolled back; one that waits longer than `lockTimeout` gets errno 1205 and keeps its transaction. Reads take no locks.
 * The MySQL of the driver's statements is rewritten to SQLite.
 */
export function fakePlanetscale(options: { user?: string; password?: string; lockTimeout?: number } = {}) {
  const user = options.user ?? FAKE_PLANETSCALE_USER
  const password = options.password ?? FAKE_PLANETSCALE_PASSWORD
  const lockTimeout = options.lockTimeout ?? 5000
  const db = new Database(":memory:", { strict: true })
  const queries: string[] = []
  const sessions = new Map<string, Sess>()
  const failing: Array<{ status: number; body: string }> = []
  const counts = { deadlocks: 0, lockTimeouts: 0, largestQuery: 0 }
  const locks = new Map<string, { x?: Tx; s: Set<Tx> }>()
  let injectedDeadlocks = 0
  let waiters: Array<() => void> = []
  let sessionCounter = 0
  let txCounter = 0
  const transactions = new Set<Tx>()

  const wake = () => {
    const woken = waiters
    waiters = []
    for (const resolve of woken) resolve()
  }
  const newTx = (ephemeral: boolean): Tx => ({
    id: ++txCounter,
    ephemeral,
    held: new Map(),
    undo: new Map(),
    waitingFor: new Set(),
  })

  function release(tx: Tx) {
    for (const key of tx.held.keys()) {
      const lock = locks.get(key)
      if (!lock) continue
      if (lock.x === tx) lock.x = undefined
      lock.s.delete(tx)
      if (!lock.x && lock.s.size === 0) locks.delete(key)
    }
    tx.held.clear()
    tx.waitingFor.clear()
    transactions.delete(tx)
    if (tx.session?.tx === tx) tx.session.tx = undefined
    wake()
  }

  function rollback(tx: Tx) {
    for (const { table, key, row } of [...tx.undo.values()].reverse()) {
      db.run(`DELETE FROM \`${table}\` WHERE \`key\` = ${key}`)
      if (row)
        db.query(`INSERT INTO \`${table}\` (\`key\`, \`value\`, \`expires\`, \`mtime\`) VALUES (?, ?, ?, ?)`).run(
          row.key as Uint8Array,
          row.value as Uint8Array,
          row.expires as number | null,
          row.mtime as number | null,
        )
    }
    release(tx)
  }

  const reaches = (from: Iterable<Tx>, target: Tx, seen = new Set<Tx>()): boolean => {
    for (const tx of from) {
      if (tx === target) return true
      if (seen.has(tx)) continue
      seen.add(tx)
      if (reaches(tx.waitingFor, target, seen)) return true
    }
    return false
  }

  async function lockRow(tx: Tx, key: string, mode: "S" | "X"): Promise<void> {
    const deadline = Date.now() + lockTimeout
    for (;;) {
      const lock = locks.get(key) ?? { s: new Set<Tx>() }
      const blockers = new Set<Tx>()
      if (lock.x && lock.x !== tx) blockers.add(lock.x)
      if (mode === "X") for (const holder of lock.s) if (holder !== tx) blockers.add(holder)
      if (blockers.size === 0) {
        locks.set(key, lock)
        if (mode === "X") {
          lock.x = tx
          lock.s.delete(tx)
          tx.held.set(key, "X")
        } else if (lock.x !== tx) {
          lock.s.add(tx)
          tx.held.set(key, "S")
        }
        tx.waitingFor.clear()
        return
      }
      tx.waitingFor = blockers
      if (reaches(blockers, tx)) {
        counts.deadlocks++
        rollback(tx)
        throw new Error("Deadlock found when trying to get lock; try restarting transaction (errno 1213)")
      }
      if (Date.now() > deadline) {
        tx.waitingFor.clear()
        counts.lockTimeouts++
        throw new Error("Lock wait timeout exceeded; try restarting transaction (errno 1205)")
      }
      await new Promise<void>((resolve) => {
        waiters.push(resolve)
        setTimeout(resolve, 20)
      })
    }
  }

  const tableOf = (query: string) => /(?:INTO|FROM|UPDATE)\s+`([^`]+)`/i.exec(query)?.[1] ?? ""

  function keysOf(query: string): string[] {
    const found: string[] = []
    if (/^(INSERT|REPLACE)/i.test(query)) {
      for (const match of query.matchAll(new RegExp(`\\((${HEX}), ${HEX}, (?:NULL|\\d+), \\d+\\)`, "g")))
        found.push(match[1]!)
    } else {
      for (const match of query.matchAll(new RegExp(`\`key\` = (${HEX})`, "g"))) found.push(match[1]!)
      for (const match of query.matchAll(new RegExp(`\`key\` IN \\(((?:${HEX}(?:, )?)+)\\)`, "g")))
        found.push(...match[1]!.match(new RegExp(HEX, "g"))!)
    }
    return [...new Set(found)]
  }

  async function lockFor(tx: Tx, query: string): Promise<void> {
    const table = tableOf(query)
    const write = /^(INSERT|REPLACE|UPDATE|DELETE)/i.test(query)
    const locking = write || /FOR UPDATE\s*$/i.test(query)
    if (!locking || !table) return
    const keys = keysOf(query)
    for (const key of keys) {
      const id = `${table}:${key}`
      const exists = db.query(`SELECT 1 FROM \`${table}\` WHERE \`key\` = ${key}`).get() !== undefined
      const shared = /^INSERT IGNORE/i.test(query) && exists
      await lockRow(tx, id, shared ? "S" : "X")
      if (write && !tx.ephemeral && !tx.undo.has(id)) {
        const row = db.query(`SELECT * FROM \`${table}\` WHERE \`key\` = ${key}`).get() as Record<
          string,
          unknown
        > | null
        tx.undo.set(id, { table, key, row })
      }
      if (keys.length > 1) await new Promise<void>((resolve) => setTimeout(resolve, 1))
    }
  }

  function toSqlite(query: string): string {
    const stripped = query.replace(new RegExp(HEX, "g"), "X")
    if (/['"?]/.test(stripped)) throw new Error(`${MYSQL_SYNTAX} near '${stripped.slice(0, 40)}' (errno 1064)`)
    return query
      .replace(/\)\s*ENGINE=InnoDB\s*$/i, ")")
      .replace(/,\s*KEY\s+`[^`]+`\s*\(`expires`\)/i, "")
      .replace(/^INSERT IGNORE/i, "INSERT OR IGNORE")
      .replace(/ ON DUPLICATE KEY UPDATE `key` = `key`$/i, " ON CONFLICT(`key`) DO NOTHING")
      .replace(/\s+FOR UPDATE\s*$/i, "")
      .replace(
        /^DELETE FROM (`[^`]+`) WHERE ([\s\S]*) LIMIT (\d+)$/i,
        "DELETE FROM $1 WHERE `key` IN (SELECT `key` FROM $1 WHERE $2 LIMIT $3)",
      )
  }

  function encode(columns: string[], rows: unknown[][], changes: number) {
    const kind = (index: number) => {
      const sample = rows.map((row) => row[index]).find((cell) => cell !== null)
      return sample instanceof Uint8Array
        ? "BLOB"
        : typeof sample === "number" || typeof sample === "bigint"
          ? "INT64"
          : "TEXT"
    }
    const fields = columns.map((name, index) => ({
      name,
      type: kind(index),
      table: "",
      charset: kind(index) === "TEXT" ? 255 : 63,
    }))
    const encoded = rows.map((row) => {
      const parts = row.map((cell) =>
        cell === null ? null : cell instanceof Uint8Array ? cell : new TextEncoder().encode(String(cell)),
      )
      const bytes = new Uint8Array(parts.reduce((sum, part) => sum + (part?.length ?? 0), 0))
      let offset = 0
      for (const part of parts) if (part) bytes.set(part, (offset += part.length) - part.length)
      return {
        lengths: parts.map((part) => (part ? String(part.length) : "-1")),
        values: Buffer.from(bytes).toString("base64"),
      }
    })
    const size = encoded.reduce((sum, row) => sum + row.values.length, 0)
    if (size > MESSAGE_LIMIT)
      throw new Error(`Result set size exceeds the limit of ${MESSAGE_LIMIT} bytes (errno 8001)`)
    return { fields, rows: encoded, rowsAffected: String(changes), insertId: "0" }
  }

  async function execute(session: Sess, query: string) {
    const statement = query.trim().toUpperCase()
    if (statement === "BEGIN") {
      if (session.tx) release(session.tx)
      const tx = newTx(false)
      tx.session = session
      session.tx = tx
      transactions.add(tx)
      return encode([], [], 0)
    }
    if (statement === "COMMIT" || statement === "ROLLBACK") {
      const tx = session.tx
      if (tx) {
        if (statement === "ROLLBACK") rollback(tx)
        else release(tx)
      }
      return encode([], [], 0)
    }
    const tx = session.tx ?? newTx(true)
    try {
      const sql = toSqlite(query)
      if (tx.ephemeral && injectedDeadlocks > 0 && /^(INSERT|REPLACE|UPDATE|DELETE)/i.test(query)) {
        injectedDeadlocks--
        counts.deadlocks++
        throw new Error("Deadlock found when trying to get lock; try restarting transaction (errno 1213)")
      }
      await lockFor(tx, query)
      if (/^DELETE/i.test(sql) && !/LIMIT \d+\)?$/i.test(query)) {
        const count = db.query(sql.replace(/^DELETE FROM/i, "SELECT count(*) AS n FROM")).get() as { n: number } | null
        if (count && count.n > ROW_LIMIT) throw new Error(`Row count exceeded ${ROW_LIMIT} (errno 1105)`)
      }
      const prepared = db.query(sql)
      if (prepared.columnNames.length > 0) {
        const rows = prepared.values() as unknown[][]
        if (rows.length > ROW_LIMIT) throw new Error(`Row count exceeded ${ROW_LIMIT} (errno 1105)`)
        return encode(prepared.columnNames, rows, 0)
      }
      return encode([], [], prepared.run().changes)
    } finally {
      if (tx.ephemeral) release(tx)
    }
  }

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    maxRequestBodySize: 256 * 1024 * 1024,
    async fetch(request) {
      const url = new URL(request.url)
      if (url.pathname !== "/psdb.v1alpha1.Database/Execute" || request.method !== "POST")
        return failure(404, "not_found", "not found")
      const injected = failing.shift()
      if (injected) return new Response(injected.body, { status: injected.status })
      if (request.headers.get("authorization") !== `Basic ${btoa(`${user}:${password}`)}`)
        return failure(401, "unauthenticated", "invalid authorization header")
      let body: { query?: unknown; session?: unknown }
      try {
        body = (await request.json()) as typeof body
      } catch {
        return failure(400, "invalid_argument", "invalid JSON")
      }
      const keys = Object.keys(body ?? {})
        .sort()
        .join(",")
      if (typeof body?.query !== "string" || (keys !== "query" && keys !== "query,session"))
        return failure(400, "invalid_argument", "the body must be { query, session }")
      const given = body.session as { signature?: string; counter?: number } | null | undefined
      let session: Sess
      if (given) {
        const known = typeof given === "object" ? sessions.get(String(given.signature)) : undefined
        if (!known) return failure(400, "invalid_argument", "unknown session")
        if (given.counter !== known.counter)
          return json({
            session: { signature: known.signature, counter: known.counter },
            error: { code: "UNKNOWN", message: "the session is out of date: it is not the one of the last answer" },
          })
        session = known
      } else {
        session = { signature: `session-${++sessionCounter}`, counter: 0 }
        sessions.set(session.signature, session)
      }
      const query = body.query
      queries.push(query)
      counts.largestQuery = Math.max(counts.largestQuery, query.length)
      let answer: Record<string, unknown>
      try {
        if (query.length > MESSAGE_LIMIT)
          throw new Error(`message larger than max (${query.length} vs. ${MESSAGE_LIMIT})`)
        answer = { result: await execute(session, query) }
      } catch (error) {
        answer = { error: { code: "UNKNOWN", message: (error as Error).message } }
      }
      session.counter++
      return json({ session: { signature: session.signature, counter: session.counter }, ...answer })
    },
  })

  return {
    endpoint: `http://${user}:${password}@127.0.0.1:${server.port}`,
    user,
    password,
    queries,
    db,
    counts,
    openTransactions: () => transactions.size,
    fail: (status: number, body: string) => void failing.push({ status, body }),
    injectDeadlocks: (count: number) => void (injectedDeadlocks = count),
    stop: () => {
      server.stop(true)
      db.close()
    },
  }
}
