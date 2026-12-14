import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172 } from "../../../shared/diagnostics/server/HAMUR_E2172.ts"
import { HAMUR_E2179 } from "../../../shared/diagnostics/server/HAMUR_E2179.ts"
import { HAMUR_E2185 } from "../../../shared/diagnostics/server/HAMUR_E2185.ts"
import { HAMUR_E2186 } from "../../../shared/diagnostics/server/HAMUR_E2186.ts"
import { HAMUR_E2187 } from "../../../shared/diagnostics/server/HAMUR_E2187.ts"
import { HAMUR_E2188 } from "../../../shared/diagnostics/server/HAMUR_E2188.ts"
import { HAMUR_E2189 } from "../../../shared/diagnostics/server/HAMUR_E2189.ts"
import { HAMUR_E2190 } from "../../../shared/diagnostics/server/HAMUR_E2190.ts"
import { HAMUR_E2191 } from "../../../shared/diagnostics/server/HAMUR_E2191.ts"
import { inFlight } from "../../in-flight.ts"
import { namedDriver, type StorageDriver } from "../index.ts"

export interface PlanetscaleDriverOptions {
  /** `https://<username>:<password>@<host>` or `mysql://<username>:<password>@<host>`, the credentials of a PlanetScale password; `http://` only for localhost. */
  url: string
  /** Table name (default `hamur_storage`). */
  table?: string
}

/** What the driver needs from the outside; the tests replace `fetch`. */
export interface PlanetscaleConnection {
  fetch?: (url: string, init: RequestInit) => Promise<Response>
}

/** Bytes of a stored key, with room for the `$` of its metadata record. */
export const MAX_KEY_BYTES = 1024
/** Bytes of a value: it is sent as hex, and a statement is at most 64 MiB. */
export const MAX_VALUE_BYTES = 30 * 1024 * 1024
const KEYS_PER_SELECT = 500
const ROWS_PER_WRITE = 50
const STATEMENT_BYTES = 16 * 1024 * 1024
const INLINE_VALUE_BYTES = 64 * 1024
const PAGE_ROWS = 10_000
const RETRIES = 5
const SWEEP_EVERY = 128
const SWEEP_ROWS = 100
const SAFE = Number.MAX_SAFE_INTEGER
const INTEGER = /^(0|-?[1-9][0-9]*)$/
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"])
const SECURE = new Set(["https:", "mysql:", "mysqls:"])

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const DIGITS = encoder.encode("0123456789abcdef")

interface Session {
  [field: string]: unknown
}
interface Wire {
  session?: Session | null
  result?: {
    fields?: Array<{ name: string }>
    rows?: Array<{ lengths: string[]; values?: string }>
    rowsAffected?: string
  }
  error?: { code?: string; message?: string }
}
type Cell = Uint8Array | null
type Row = Record<string, Cell>
type Answer = { rows: Row[]; session: Session | null; affected: number }

/** A value goes into the SQL as a hex literal, so nothing in a key or a value can end the literal or add a statement. */
function hex(bytes: Uint8Array): string {
  const digits = new Uint8Array(bytes.length * 2)
  for (let i = 0; i < bytes.length; i++) {
    digits[2 * i] = DIGITS[bytes[i]! >> 4]!
    digits[2 * i + 1] = DIGITS[bytes[i]! & 15]!
  }
  return `X'${decoder.decode(digits)}'`
}
const integer = (value: number | undefined): string => {
  if (value === undefined) return "NULL"
  if (!Number.isSafeInteger(value)) throw new DiagnosticError(HAMUR_E2188, { value })
  return String(value)
}
const text = (cell: Cell): string => (cell === null ? "" : decoder.decode(cell))
const isDeadlock = (error: unknown): boolean => /deadlock|errno 1213/i.test((error as Error)?.message ?? "")
const pause = (attempt: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, (10 + Math.random() * 20) * attempt))
const shown = (key: string) => (key.length > 40 ? `${key.slice(0, 40)}…` : key)

function byteOrder(a: string, b: string): number {
  const left = encoder.encode(a)
  const right = encoder.encode(b)
  for (let i = 0; i < left.length && i < right.length; i++) if (left[i] !== right[i]) return left[i]! - right[i]!
  return left.length - right.length
}

/** Groups in order, each of at most `count` items and, past its first item, `bytes` of weight. */
function batches<T>(items: T[], weigh: (item: T) => number, count: number, bytes: number): T[][] {
  const groups: T[][] = []
  let weight = 0
  for (const item of items) {
    const size = weigh(item)
    const last = groups[groups.length - 1]
    if (last && last.length < count && weight + size <= bytes) {
      last.push(item)
      weight += size
    } else {
      groups.push([item])
      weight = size
    }
  }
  return groups
}

function parse(options: PlanetscaleDriverOptions): { endpoint: string; authorization: string } {
  if (!options || typeof options.url !== "string" || !options.url) {
    throw new DiagnosticError(HAMUR_E2172, {
      driver: "planetscale",
      option: 'a "url" (https://<username>:<password>@<host>)',
    })
  }
  let url: URL
  try {
    url = new URL(options.url)
  } catch {
    throw new DiagnosticError(HAMUR_E2185, {})
  }
  const local = url.protocol === "http:" && LOOPBACK.has(url.hostname)
  if (!SECURE.has(url.protocol) && !local) {
    throw new DiagnosticError(HAMUR_E2186, { protocol: url.protocol, hostname: url.hostname })
  }
  if (!url.username || !url.password) throw new DiagnosticError(HAMUR_E2187, {})
  const user = decodeURIComponent(url.username)
  const password = decodeURIComponent(url.password)
  return {
    endpoint: `${local ? "http:" : "https:"}//${url.host}/psdb.v1alpha1.Database/Execute`,
    authorization: `Basic ${btoa(String.fromCharCode(...encoder.encode(`${user}:${password}`)))}`,
  }
}

/**
 * The HTTP SQL API of PlanetScale (`POST /psdb.v1alpha1.Database/Execute` with `{ query, session }`, Basic auth from the url) over
 * `fetch`, one table `(key VARBINARY(1024), value LONGBLOB, expires BIGINT, mtime BIGINT)` created at first use. The API binds no
 * parameters, so every key, value and number is written into the statement as a hex literal or a checked integer. `increment` runs
 * in a transaction on one API session, under the row's lock.
 */
export function planetscaleDriver(
  options: PlanetscaleDriverOptions,
  connection: PlanetscaleConnection = {},
): StorageDriver {
  const table = options?.table ?? "hamur_storage"
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(table))
    throw new DiagnosticError(HAMUR_E2179, { driver: "planetscale", table: JSON.stringify(table) })
  const { endpoint, authorization } = parse(options)
  const t = `\`${table}\``
  let ready = false
  const opening = inFlight<void>()
  let writes = 0

  async function send(query: string, session: Session | null = null): Promise<Answer> {
    const response = await (connection.fetch ?? fetch)(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", authorization },
      body: JSON.stringify({ query, session }),
    })
    const body = await response.text()
    let parsed: Wire | undefined
    try {
      parsed = JSON.parse(body) as Wire
    } catch {}
    if (parsed?.error) {
      throw Object.assign(
        new Error(
          `PlanetScale query failed${response.ok ? "" : ` (HTTP ${response.status})`}: ${parsed.error.message ?? parsed.error.code ?? "no message"}`,
        ),
        {
          status: response.status,
          session: parsed.session ?? null,
        },
      )
    }
    if (!response.ok || !parsed)
      throw Object.assign(new Error(`PlanetScale answered HTTP ${response.status} without a JSON result`), {
        status: response.status,
        session: null,
      })
    const names = (parsed.result?.fields ?? []).map((field) => field.name)
    const rows = (parsed.result?.rows ?? []).map((raw) => {
      const values = raw.values ? Uint8Array.from(atob(raw.values), (char) => char.charCodeAt(0)) : new Uint8Array()
      let offset = 0
      const row: Row = {}
      raw.lengths.forEach((length, index) => {
        const size = Number.parseInt(length, 10)
        row[names[index]!] = size < 0 ? null : values.slice(offset, (offset += size))
      })
      return row
    })
    return {
      rows,
      session: parsed.session ?? null,
      affected: Number.parseInt(parsed.result?.rowsAffected ?? "0", 10) || 0,
    }
  }

  /** A statement outside a transaction, again after a deadlock the server broke (it rolled the statement back whole). */
  async function request(query: string): Promise<Answer> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await send(query)
      } catch (error) {
        if (attempt >= RETRIES || !isDeadlock(error)) throw error
        await pause(attempt)
      }
    }
  }
  const run = async (query: string) => (await request(query)).rows

  const open = async (): Promise<void> => {
    if (ready) return
    await opening("table", async () => {
      try {
        await run(
          `CREATE TABLE IF NOT EXISTS ${t} (\`key\` VARBINARY(${MAX_KEY_BYTES}) NOT NULL PRIMARY KEY, \`value\` LONGBLOB NOT NULL, \`expires\` BIGINT, \`mtime\` BIGINT, KEY \`${`${table}_expires_idx`.slice(0, 64)}\` (\`expires\`)) ENGINE=InnoDB`,
        )
      } catch (error) {
        // a branch with safe migrations refuses DDL; the table made by a deploy request is enough
        try {
          await run(`SELECT 1 FROM ${t} WHERE 1 = 0`)
        } catch {
          throw error
        }
      }
      ready = true
    })
  }

  function rowKey(key: string): string {
    const bytes = encoder.encode(key)
    const size = bytes.length + (key.endsWith("$") ? 0 : 1)
    if (size > MAX_KEY_BYTES) {
      throw new DiagnosticError(HAMUR_E2189, { key: JSON.stringify(shown(key)), size, limit: MAX_KEY_BYTES })
    }
    return hex(bytes)
  }

  const live = (now: number) => `(\`expires\` IS NULL OR \`expires\` > ${integer(now)})`

  function under(prefix: string): string {
    if (prefix === "") return "1 = 1"
    if (prefix.endsWith(":")) {
      const only = encoder.encode(prefix)
      return `SUBSTRING(\`key\`, 1, ${only.length}) = ${hex(only)}`
    }
    const exact = encoder.encode(prefix)
    const below = encoder.encode(`${prefix}:`)
    return `(\`key\` = ${hex(exact)} OR SUBSTRING(\`key\`, 1, ${below.length}) = ${hex(below)})`
  }

  function tuple(key: string, value: Uint8Array, expires: number | undefined, now: number): string {
    if (value.length > MAX_VALUE_BYTES) {
      throw new DiagnosticError(HAMUR_E2190, {
        key: JSON.stringify(shown(key)),
        size: value.length,
        limit: MAX_VALUE_BYTES,
      })
    }
    return `(${rowKey(key)}, ${hex(value)}, ${integer(expires)}, ${integer(now)})`
  }

  async function sweep(): Promise<void> {
    if (++writes % SWEEP_EVERY !== 0) return
    try {
      await run(
        `DELETE FROM ${t} WHERE \`key\` IN (SELECT \`key\` FROM (SELECT \`key\` FROM ${t} WHERE \`expires\` <= ${integer(Date.now())} LIMIT ${SWEEP_ROWS}) AS expired)`,
      )
    } catch {}
  }

  async function incrementLocked(key: string, by: number, expires: number | undefined): Promise<number | undefined> {
    const stored = rowKey(key)
    for (let attempt = 1; ; attempt++) {
      let session: Session | null = null
      try {
        const step = async (query: string) => {
          try {
            const answer = await send(query, session)
            session = answer.session ?? session
            return answer.rows
          } catch (error) {
            session = (error as { session?: Session | null }).session ?? session
            throw error
          }
        }
        await step("BEGIN")
        const now = Date.now()
        // ON DUPLICATE KEY UPDATE locks the row exclusively at once; a plain or IGNORE insert takes a shared lock, and two of them upgrading it deadlock
        await step(
          `INSERT INTO ${t} (\`key\`, \`value\`, \`expires\`, \`mtime\`) VALUES (${stored}, ${hex(encoder.encode("0"))}, ${integer(expires)}, ${integer(now)}) ON DUPLICATE KEY UPDATE \`key\` = \`key\``,
        )
        const [row] = await step(`SELECT \`value\`, \`expires\` FROM ${t} WHERE \`key\` = ${stored} FOR UPDATE`)
        if (!row) throw new DiagnosticError(HAMUR_E2191, { key: JSON.stringify(key) })
        const stamp = row.expires === null ? null : Number(text(row.expires))
        const expired = stamp !== null && stamp <= now
        const current = expired ? "0" : text(row.value!)
        let next: number | undefined
        if (INTEGER.test(current) && Math.abs(Number(current)) <= SAFE && Math.abs(Number(current) + by) <= SAFE) {
          next = Number(current) + by
          const kept = expired ? expires : (stamp ?? undefined)
          await step(
            `UPDATE ${t} SET \`value\` = ${hex(encoder.encode(String(next)))}, \`expires\` = ${integer(kept)}, \`mtime\` = ${integer(now)} WHERE \`key\` = ${stored}`,
          )
        }
        await step("COMMIT")
        return next
      } catch (error) {
        if (session !== null) await send("ROLLBACK", session).catch(() => {})
        if (attempt >= RETRIES || !isDeadlock(error)) throw error
        await pause(attempt)
      }
    }
  }

  return namedDriver("planetscale", {
    async getItem(key) {
      await open()
      const [row] = await run(`SELECT \`value\` FROM ${t} WHERE \`key\` = ${rowKey(key)} AND ${live(Date.now())}`)
      return row?.value ?? undefined
    },
    async setItem(key, value, expires) {
      await open()
      await run(
        `REPLACE INTO ${t} (\`key\`, \`value\`, \`expires\`, \`mtime\`) VALUES ${tuple(key, value, expires, Date.now())}`,
      )
      await sweep()
    },
    async hasItem(key) {
      await open()
      return (
        (await run(`SELECT 1 AS found FROM ${t} WHERE \`key\` = ${rowKey(key)} AND ${live(Date.now())}`)).length > 0
      )
    },
    async removeItem(key) {
      await open()
      await run(`DELETE FROM ${t} WHERE \`key\` = ${rowKey(key)}`)
    },
    async getKeys(prefix) {
      await open()
      const now = Date.now()
      const keys: string[] = []
      let after = ""
      for (;;) {
        const rows = await run(
          `SELECT \`key\` FROM ${t} WHERE ${under(prefix)} AND ${live(now)}${after} ORDER BY \`key\` LIMIT ${PAGE_ROWS}`,
        )
        for (const row of rows) keys.push(text(row.key!))
        if (rows.length < PAGE_ROWS) return keys
        after = ` AND \`key\` > ${hex(rows[rows.length - 1]!.key!)}`
      }
    },
    async clear(prefix) {
      await open()
      for (;;) {
        const { affected } = await request(`DELETE FROM ${t} WHERE ${under(prefix)} LIMIT ${PAGE_ROWS}`)
        if (affected < PAGE_ROWS) return
      }
    },
    async getItems(keys) {
      await open()
      const found = new Map<string, Uint8Array>()
      const large: string[] = []
      for (let i = 0; i < keys.length; i += KEYS_PER_SELECT) {
        const chunk = keys.slice(i, i + KEYS_PER_SELECT)
        const rows = await run(
          `SELECT \`key\`, CASE WHEN LENGTH(\`value\`) <= ${INLINE_VALUE_BYTES} THEN \`value\` END AS value FROM ${t} WHERE \`key\` IN (${chunk.map(rowKey).join(", ")}) AND ${live(Date.now())}`,
        )
        for (const row of rows) {
          if (row.value === null) large.push(text(row.key!))
          else found.set(text(row.key!), row.value)
        }
      }
      for (const key of large) {
        const [row] = await run(`SELECT \`value\` FROM ${t} WHERE \`key\` = ${rowKey(key)} AND ${live(Date.now())}`)
        if (row?.value) found.set(key, row.value)
      }
      return keys.map((key) => found.get(key))
    },
    async setItems(items) {
      if (!items.length) return
      await open()
      const last = new Map<string, (typeof items)[number]>()
      for (const item of items) last.set(item.key, item)
      const ordered = [...last.values()].sort((a, b) => byteOrder(a.key, b.key))
      const now = Date.now()
      const sets = ordered
        .filter((item) => item.value !== undefined)
        .map((item) => tuple(item.key, item.value!, item.expires, now))
      const removals = ordered.filter((item) => item.value === undefined).map((item) => rowKey(item.key))
      for (const group of batches(sets, (sql) => sql.length, ROWS_PER_WRITE, STATEMENT_BYTES)) {
        await run(`REPLACE INTO ${t} (\`key\`, \`value\`, \`expires\`, \`mtime\`) VALUES ${group.join(", ")}`)
      }
      for (const group of batches(removals, (sql) => sql.length, KEYS_PER_SELECT, STATEMENT_BYTES)) {
        await run(`DELETE FROM ${t} WHERE \`key\` IN (${group.join(", ")})`)
      }
      await sweep()
    },
    async getMeta(key) {
      await open()
      const [row] = await run(
        `SELECT LENGTH(\`value\`) AS size, \`expires\`, \`mtime\` FROM ${t} WHERE \`key\` = ${rowKey(key)} AND ${live(Date.now())}`,
      )
      if (!row) return undefined
      return {
        size: Number(text(row.size!)),
        ...(row.mtime === null ? {} : { mtime: new Date(Number(text(row.mtime!))) }),
        ...(row.expires === null ? {} : { expires: Number(text(row.expires!)) }),
      }
    },
    async increment(key, by, expires) {
      await open()
      const next = await incrementLocked(key, by, expires)
      await sweep()
      return next
    },
  })
}

export default planetscaleDriver
