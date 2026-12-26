import type { Database } from "@hamur/db"
import { createError, type Logger } from "hamur/server"
import { diagnostic, DiagnosticError, sha256Hex } from "hamur/server/internal"
import type { MeterName } from "../index.ts"
import type { PolarServer } from "../types.ts"
import type { Access, Who } from "./access.ts"
import type { Names } from "./billing.ts"
import { deletedAt } from "./copy.ts"
import { listValues } from "./event-rows.ts"
import { refused, type PolarCall, type PolarRefusal } from "./request.ts"
import { isObject } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7212 } from "../diagnostics/HAMUR_E7212.ts"
import { HAMUR_W7223 } from "../diagnostics/HAMUR_W7223.ts"

export interface UsageOptions {
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  /** Who is meant by the first argument of a public function. */
  asked: Access["asked"]
  /** Runs `work` once the answer of the request is sent, or at once where there is no request. */
  later(work: () => Promise<void>): Promise<void> | void
  log(): Logger
  sleep(ms: number): Promise<void>
  now(): number
}

export interface TrackOptions {
  /** Your name of what is counted, such as the ID of a job: the same one again, for the same customer and meter, counts once. */
  id?: string
  /** More than 0 and at most 2^53 − 1; 1 without it. */
  amount?: number
  /** When it was used; now without it. */
  at?: Date
}

export interface Usage {
  trackUsage(who: Who, meter: MeterName, options?: TrackOptions): Promise<void>
  /** Sends the rows that are due, for as long as `goesOn`; `heard` is called for each answer of Polar. */
  sendDue(run: { goesOn(): boolean; heard(): void }): Promise<void>
  /** Whether usage is due to be sent. */
  isDue(): Promise<boolean>
  /** Sends what is due once the answer is sent, unless a call before does; a failure is logged. */
  sendSoon(): Promise<void>
  /** Whether Polar still has to be sent usage of the customer. */
  isUnsent(customer: string): Promise<boolean>
}

/** A row that this call sends. */
interface UsageRow {
  /** What Polar counts once. */
  id: string
  customer_id: string
  polar_id: string | null
  meter: string
  amount: number
  used_at: Date | string
}

const PATH = "/v1/events/ingest"
const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
/** The most events of one request. */
const PAGE = 100
/** The most requests after one answer, whose time the platform may limit, and in one run of `polar:sync`. */
const MOST_AFTER = 10
const MOST_IN_RUN = 100
/** Longer than the requests of one page can take, so that a claim lapses only when its process is gone. */
const CLAIM = 10 * MINUTE
/** How long after a failure this process leaves the rows to `polar:sync`, and when what Polar did not take yet is sent again. */
const PAUSE = MINUTE
/** A sender that is later than this is gone: a platform can end the request it belonged to. */
const LATE = 5 * SECOND
/** How far `at` may be ahead, for two clocks that differ. */
const AHEAD = MINUTE
const LONGEST_DETAIL = 200

const wrong = (field: string, expected: string, shown: string) =>
  new DiagnosticError(HAMUR_E7201, { subject: `trackUsage: ${field}`, expected, shown })

/** What a 422 says of the rows sent, by their place: the field and Polar's text, never the value, which may name the customer. */
function refusalsOf({ detail }: PolarRefusal, count: number): Map<number, { field: string; detail: string }> {
  const found = new Map<number, { field: string; detail: string; meant: boolean }>()
  for (const item of Array.isArray(detail) ? detail : []) {
    if (!isObject(item) || !Array.isArray(item.loc) || typeof item.msg !== "string") continue
    const [, list, index, ...rest] = item.loc as unknown[]
    if (list !== "events" || !Number.isInteger(index) || (index as number) < 0 || (index as number) >= count) continue
    // Polar reads an event as each kind it knows and lists what is wrong with all of them; only one kind is sent.
    const meant = rest[0] === "EventCreateExternalCustomer"
    if (found.has(index as number) && (found.get(index as number)!.meant || !meant)) continue
    const field = String(rest.at(-1) ?? "event")
    found.set(index as number, { field, detail: `${field}: ${item.msg}`.slice(0, LONGEST_DETAIL), meant })
  }
  return found
}

const eventOf = ({ id, customer_id, polar_id, meter, amount, used_at }: UsageRow) => ({
  name: meter,
  external_id: id,
  ...(polar_id ? { customer_id: polar_id } : { external_customer_id: customer_id }),
  timestamp: new Date(used_at).toISOString(),
  metadata: { amount: Number(amount) },
})

/** Counts usage: a row first, and Polar later. */
export function createUsage({ server, names, database, call, asked, later, log, sleep, now }: UsageOptions): Usage {
  /** When this process may send its next request. */
  let free = 0
  /** When a call that waits for its turn sends; it then takes every row that is there. */
  let waiting: number | undefined
  let pausedUntil = 0

  const at = (ms = 0) => new Date(now() + ms)

  /** Takes the next turn of this process, one a second; when it is. */
  function nextTurn(): number {
    const turn = Math.max(now(), free)
    free = turn + SECOND
    return turn
  }

  async function waitFor(turn: number): Promise<void> {
    const wait = turn - now()
    if (wait > 0) await sleep(wait)
  }

  /** Claims the rows that are due, the longest first. The update compares `due_at`, so of calls that claim at once a row has a single one. */
  async function claimRows(): Promise<{ claim: string; until: Date; rows: UsageRow[]; more: boolean } | undefined> {
    const db = database()
    const due = await db.sql<{
      id: string
    }>`select id from polar_usage where server = ${server} and due_at <= ${at()} order by due_at limit ${PAGE}`
    if (!due.length) return undefined
    const claim = crypto.randomUUID()
    const until = at(CLAIM)
    // D1 binds at most 100 values.
    for (let from = 0; from < due.length; from += 90) {
      const ids = due.slice(from, from + 90).map(({ id }) => id)
      await db.run`update polar_usage set due_at = ${until}, claim = ${claim} where server = ${server} and due_at <= ${at()} and id in (${listValues(ids)})`
    }
    const rows =
      await db.sql<UsageRow>`select id, customer_id, polar_id, meter, amount, used_at from polar_usage where server = ${server} and due_at = ${until} and claim = ${claim}`
    return { claim, until, rows, more: due.length === PAGE }
  }

  async function drop(rows: UsageRow[]): Promise<void> {
    for (let from = 0; from < rows.length; from += 90) {
      const ids = rows.slice(from, from + 90).map(({ id }) => id)
      await database().run`delete from polar_usage where server = ${server} and id in (${listValues(ids)})`
    }
  }

  /** Gives the rows that a claim still has back. */
  async function release(claim: string, until: Date): Promise<void> {
    await database()
      .run`update polar_usage set due_at = ${at()}, claim = null where server = ${server} and due_at = ${until} and claim = ${claim}`
  }

  async function refuse({ id, meter }: UsageRow, claim: string, detail: string): Promise<void> {
    const { changes } = await database()
      .run`update polar_usage set due_at = null, claim = null, error = ${detail} where server = ${server} and id = ${id} and claim = ${claim}`
    if (changes > 0) log().warn(diagnostic(HAMUR_W7223, { id, meter: JSON.stringify(meter), detail }))
  }

  /**
   * Sends claimed rows, in one request where Polar refuses none of them. One refused row refuses its whole request: Polar names the
   * rows it means, and the others go without them; where it names none, each half goes alone.
   */
  async function sendRows(rows: UsageRow[], claim: string, heard: () => void): Promise<void> {
    const left = [rows]
    for (let sent = 0; left.length; sent++) {
      const some = left.pop()!
      if (sent > 0) await waitFor(nextTurn())
      const answer = await call("POST", PATH, { body: { events: some.map(eventOf) } })
      if (!answer.ok && answer.status !== 422) throw refused("POST", PATH, answer)
      heard()
      if (answer.ok) {
        await drop(some)
        continue
      }
      const refusals = refusalsOf(answer, some.length)
      if (refusals.size === 0) {
        const half = Math.ceil(some.length / 2)
        if (some.length > 1) left.push(some.slice(half), some.slice(0, half))
        else await refuse(some[0]!, claim, "it names no reason")
        continue
      }
      const taken = some.filter((_, index) => !refusals.has(index))
      if (taken.length) left.push(taken)
      for (const [index, { field, detail }] of refusals) {
        const row = some[index]!
        // The clock of this server may be ahead of Polar's, which then takes the event a little later.
        if (field === "timestamp" && now() - new Date(row.used_at).getTime() < HOUR)
          await database()
            .run`update polar_usage set due_at = ${at(PAUSE)}, claim = null where server = ${server} and id = ${row.id} and claim = ${claim}`
        else await refuse(row, claim, detail)
      }
    }
  }

  /** Sends one page of the rows that are due; whether there may be more. */
  async function sendPage(turn: number | undefined, heard: () => void): Promise<boolean> {
    const page = await claimRows()
    if (!page) return false
    const { claim, until, rows, more } = page
    if (!rows.length) return more
    try {
      await waitFor(turn ?? nextTurn())
      await sendRows(rows, claim, heard)
    } catch (error) {
      pausedUntil = now() + PAUSE
      // Those that Polar may have taken are counted once, by their ID. Where this fails too, the claim lapses.
      await release(claim, until).catch(() => {})
      throw error
    }
    return more
  }

  /** Sends what is due after an answer. A call that finds another one waiting for its turn leaves its row to that one. */
  async function sendSoon(): Promise<void> {
    if (now() < pausedUntil) return
    if (waiting !== undefined && now() - waiting < LATE) return
    try {
      for (let sent = 0; sent < MOST_AFTER; sent++) {
        const turn = nextTurn()
        waiting = turn
        await waitFor(turn)
        waiting = undefined
        if (!(await sendPage(turn, () => {}))) return
      }
    } catch (error) {
      // A Polar that is down is in the log already.
      if ((error as { status?: unknown } | null)?.status !== 503)
        log().error(`polar: usage is not sent yet, polar:sync sends it: ${(error as Error).message}`)
    }
  }

  const unauthorized = () => createError({ status: 401, message: "Unauthorized" })

  return {
    sendSoon,

    async isUnsent(customer) {
      const row = await database().first<{
        id: string
      }>`select id from polar_usage where server = ${server} and customer_id = ${customer} and due_at is not null limit 1`
      return row !== undefined
    },

    async isDue() {
      const row = await database().first<{
        id: string
      }>`select id from polar_usage where server = ${server} and due_at <= ${at()} limit 1`
      return row !== undefined
    },

    async trackUsage(who, meter, options = {}) {
      if (typeof meter !== "string" || !names.meters.includes(meter))
        throw new DiagnosticError(HAMUR_E7212, {
          call: "trackUsage",
          name: typeof meter === "string" ? JSON.stringify(meter) : typeof meter,
          list: "polar.meters",
          known: names.meters.join(", "),
        })
      const { id: callId, amount = 1, at: date = at() } = options
      if (typeof amount !== "number" || !(amount > 0 && amount <= Number.MAX_SAFE_INTEGER))
        throw wrong(
          "amount",
          "a number above 0 and at most 2^53 - 1",
          typeof amount === "number" ? String(amount) : typeof amount,
        )
      if (callId !== undefined && (typeof callId !== "string" || callId === ""))
        throw wrong("id", "a non-empty string", callId === "" ? "an empty string" : typeof callId)
      if (!(date instanceof Date)) throw wrong("at", "a Date", typeof date)
      const time = date.getTime()
      if (Number.isNaN(time)) throw wrong("at", "a Date", "an invalid Date")
      const usedAt = new Date(time)
      if (time > now() + AHEAD) throw wrong("at", "a time that has been", usedAt.toISOString())
      const buyer = await asked("trackUsage", who)
      const customer = buyer?.id
      const db = database()
      const isDeleted = async (id: string) => (await deletedAt(db, server, id)) !== undefined
      if (customer === undefined || (await isDeleted(customer))) throw unauthorized()
      // Of a text of its own for each customer, meter and `id`, however long they are and whatever stands in them.
      const id = callId === undefined ? crypto.randomUUID() : await sha256Hex(JSON.stringify([customer, meter, callId]))
      const due = new Date(Math.max(now(), time))
      if (db.dialect === "mysql")
        await db.run`insert into polar_usage (server, id, call_id, customer_id, polar_id, meter, amount, used_at, due_at) values (${server}, ${id}, ${callId ?? null}, ${customer}, ${buyer?.polarId ?? null}, ${meter}, ${amount}, ${usedAt}, ${due}) on duplicate key update id = values(id)`
      else
        await db.run`insert into polar_usage (server, id, call_id, customer_id, polar_id, meter, amount, used_at, due_at) values (${server}, ${id}, ${callId ?? null}, ${customer}, ${buyer?.polarId ?? null}, ${meter}, ${amount}, ${usedAt}, ${due}) on conflict do nothing`
      // Of an account that was deleted meanwhile the row may have come too late to be counted.
      if (await isDeleted(customer)) throw unauthorized()
      void later(sendSoon)
    },

    async sendDue({ goesOn, heard }) {
      for (let sent = 0; sent < MOST_IN_RUN && goesOn(); sent++) if (!(await sendPage(undefined, heard))) return
    },
  }
}
