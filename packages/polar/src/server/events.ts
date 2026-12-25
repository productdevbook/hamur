import type { Database } from "@hamur/db"
import { DiagnosticError } from "hamur/server/internal"
import { PolarRefusedError } from "./request.ts"
import type { Logger } from "hamur/server"
import type { PolarAccessGranted, PolarEvents } from "../events.ts"
import type { PolarServer } from "../types.ts"
import type { PolarCall } from "./request.ts"
import { benefitsOf, sellsSeats, type Names } from "./billing.ts"
import { endTelling, linkCustomer, readCopy, storeState, takeTelling } from "./copy.ts"
import { insertEvent, listValues, type NewEvent } from "./event-rows.ts"
import { linkTo } from "./links.ts"
import type { DatedState } from "./state.ts"

export interface EventsOptions {
  call?: PolarCall
  server: PolarServer
  names: Names
  database(): Database
  /** For how many milliseconds a benefit has to be gone before it is told. */
  settle: number
  emit(name: keyof PolarEvents, payload: unknown): Promise<void>
  /** Runs `work` once the answer of the request is sent, or at once where there is no request. */
  later(work: () => Promise<void>): Promise<void> | void
  log(): Logger
  now(): number
  /** For how many milliseconds the listeners of an event are waited for. */
  patience?: number
}

export interface Events {
  link(id: string, customer: string, polarId: string): Promise<boolean>
  /** Stores a state with the events of what it changes; `false` when the copy is as late or later. */
  store(id: string, state: DatedState, defer?: boolean): Promise<boolean>
  /** Writes the events that have no row yet, and tells them later; the IDs of those that are new. */
  write(events: NewEvent[], before?: ReturnType<Database["run"]>): Promise<string[]>
  /** Tells the events that are due, the oldest first. */
  tellDue(signal: AbortSignal): Promise<void>
}

/** How long a process has for the listeners of an event before another one may tell it. */
const CLAIM = 5 * 60_000
/** How long an event of access waits while another one of its customer is told. */
const TURN = 60_000
/** Longer than `CLAIM`, whose wait for the listeners starts a few queries later. */
const LEASE = CLAIM + TURN
const LONGEST_LIST = 100

export function createEvents({
  server,
  names,
  database,
  settle,
  emit,
  later,
  log,
  now,
  call,
  patience = CLAIM,
}: EventsOptions): Events {
  const seats = sellsSeats(names)
  let reported = false
  function onGrantFailure(error: unknown) {
    if (reported || !(error instanceof DiagnosticError || (error instanceof PolarRefusedError && error.status === 403)))
      return
    reported = true
    log().error(`polar: grant checks are incomplete and will be retried: ${error.message}`)
  }
  const tells = { benefits: benefitsOf(names), settle, now, seats, call, onGrantFailure }

  /** Whether the listeners are done in time; what one does after that is its own. */
  async function isHeard(work: Promise<void>): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<boolean>((resolve) => {
      timer = setTimeout(resolve, patience, false)
    })
    try {
      return await Promise.race([work.then(() => true), late])
    } finally {
      clearTimeout(timer)
    }
  }

  /** Whether the copy still says what an event of access does; `undefined` while a benefit is gone too short to know. */
  async function isStill(
    name: string,
    { customer, benefit: about, member }: PolarAccessGranted,
  ): Promise<boolean | undefined> {
    const { state } = await readCopy(database(), server, customer)
    if (state?.leaving?.some((mark) => mark.benefit === about && !mark.back && (mark.member ?? null) === member))
      return undefined
    let held =
      state?.benefits.some(
        (g) =>
          g.benefit === about &&
          (seats && g.to === "member" ? !g.ask && !!member && g.user === member : member === null),
      ) ?? false
    if (held && member) {
      const ids = new Set(
        state?.benefits
          .filter((g) => g.benefit === about && g.to === "member" && !g.ask && g.user === member)
          .map((g) => g.member),
      )
      const current = await database().sql<{
        member_id: string
      }>`select member_id from polar_members where server=${server} and customer_id=${customer} and user_id=${member} and ended_at is null`
      held = current.some((row) => ids.has(row.member_id))
    }
    return held === (name === "polar.access.granted")
  }

  /**
   * Tells an event unless another process has it. The one update compares `due_at`, so of those that claim it at once a single one
   * tells it. `false` when its listeners were not done in time.
   */
  async function tell(id: string): Promise<boolean> {
    const db = database()
    const at = new Date(now())
    const row = await db.first<{
      name: keyof PolarEvents
      payload: unknown
      recipient: string | null
      due_at: Date | string
    }>`select name, payload, recipient, due_at from polar_events where server = ${server} and id = ${id} and emitted_at is null and due_at <= ${at}`
    if (!row) return true
    const until = new Date(at.getTime() + CLAIM)
    const { changes } =
      await db.run`update polar_events set due_at = ${until} where server = ${server} and id = ${id} and emitted_at is null and due_at = ${row.due_at}`
    if (changes === 0) return true
    const payload: unknown = typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload
    // A listener can still be waiting on an event stored before duplicate detection.
    if (row.name === "polar.order.paid" && payload && typeof payload === "object") {
      if (!("duplicateOf" in payload)) Object.assign(payload, { duplicateOf: null })
      if (!("quantity" in payload)) Object.assign(payload, { quantity: null })
    }
    const access =
      row.name === "polar.access.granted" || row.name === "polar.access.revoked"
        ? (payload as PolarAccessGranted)
        : undefined
    if (access && access.member === undefined) access.member = null
    const free = new Date(at.getTime() + LEASE)
    if (access && !(await takeTelling(db, server, access.customer, at, free))) {
      await db.run`update polar_events set due_at = ${new Date(at.getTime() + TURN)} where server = ${server} and id = ${id} and emitted_at is null and due_at = ${until}`
      return true
    }
    let isOver = true
    try {
      // One that was told late would be the last word on access that has changed since.
      const { customer } = payload as { customer: string | null }
      const link = customer === null ? undefined : await linkTo(db, server, customer)
      const owner =
        link || row.recipient !== null
          ? link && !link.endedAt && link.id === row.recipient
            ? link.id
            : null
          : customer
      const still = !access ? true : owner === null ? false : await isStill(row.name, access)
      if (still === undefined) return true
      if (still) {
        try {
          isOver = await isHeard(
            emit(row.name, owner === customer ? payload : { ...(payload as object), customer: owner }),
          )
        } catch (error) {
          log().error(error, `polar: a listener of ${row.name} failed; polar:sync tells ${id} again`)
          return true
        }
        if (!isOver) {
          log().error(
            `polar: a listener of ${row.name} was not done after ${CLAIM / 60_000} minutes; polar:sync tells ${id} again`,
          )
          return false
        }
      }
    } finally {
      if (access && isOver) await endTelling(db, server, access.customer, free)
    }
    await db.run`update polar_events set emitted_at = ${new Date(now())}, payload = null, recipient = null where server = ${server} and id = ${id}`
    return true
  }

  const tellLater = async (ids: string[]): Promise<void> => {
    if (!ids.length) return
    await later(async () => {
      for (const id of ids) await tell(id)
    })
  }

  return {
    async link(id, customer, polarId) {
      const grants = await linkCustomer(database(), server, id, customer, polarId, tells)
      if (!grants) return false
      await tellLater(grants)
      return true
    },

    async store(id, state, defer) {
      const delayed = seats && defer
      const { stored, events } = await storeState(
        database(),
        server,
        id,
        state,
        delayed ? { ...tells, call: undefined } : tells,
      )
      await tellLater(events)
      if (stored && delayed && state.state.benefits.length)
        await later(async () => {
          const resolved = await storeState(database(), server, id, state, { ...tells, resolving: true })
          for (const key of resolved.events) await tell(key)
        })
      return stored
    },

    async write(events, before) {
      if (!events.length) return []
      const db = database()
      const due = new Date(now())
      const writes = events.map((event) => db.run`${insertEvent(server, event, due)}`)
      const written = before ? (await db.batch([before, ...writes])).slice(1) : await db.batch(writes)
      await tellLater(events.map(({ id }) => id))
      return events.flatMap(({ id }, index) => (written[index]!.changes > 0 ? id : []))
    },

    async tellDue(signal) {
      const due = new Date(now())
      // The other events of a listener that hangs would each be waited for as long.
      const hung = new Set<string>()
      for (;;) {
        const rows = await database().sql<{
          id: string
          name: string
        }>`select id, name from polar_events where server = ${server} and emitted_at is null and due_at <= ${due} and name not in (${listValues(["", ...hung])}) order by due_at limit ${LONGEST_LIST}`
        for (const { id, name } of rows) {
          if (signal.aborted) return
          if (!hung.has(name) && !(await tell(id))) hung.add(name)
        }
        if (rows.length < LONGEST_LIST) return
      }
    },
  }
}
