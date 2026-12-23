import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import type { PolarEvents } from "../events.ts"
import type { PolarServer } from "../types.ts"
import { benefitsOf, type Names } from "./billing.ts"
import { storeState } from "./copy.ts"
import { insertEvent, type NewEvent } from "./event-rows.ts"
import type { DatedState } from "./state.ts"

export interface EventsOptions {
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
}

export interface Events {
  /** Stores a state with the events of what it changes; `false` when the copy is as late or later. */
  store(id: string, state: DatedState): Promise<boolean>
  /** Writes the events that have no row yet, and tells them later. */
  write(events: NewEvent[]): Promise<void>
  /** Tells the events that are due, the oldest first. */
  tellDue(signal: AbortSignal): Promise<void>
}

/** How long a process has for the listeners of an event before another one may tell it. */
const CLAIM = 5 * 60_000
const LONGEST_LIST = 100

export function createEvents({ server, names, database, settle, emit, later, log, now }: EventsOptions): Events {
  const tells = { benefits: benefitsOf(names), settle, now }

  /** Tells an event unless another process has it. The one update compares `due_at`, so of those that claim it at once a single one tells it. */
  async function tell(id: string): Promise<void> {
    const db = database()
    const at = new Date(now())
    const row = await db.first<{
      name: keyof PolarEvents
      payload: unknown
      due_at: Date | string
    }>`select name, payload, due_at from polar_events where server = ${server} and id = ${id} and emitted_at is null and due_at <= ${at}`
    if (!row) return
    const { changes } =
      await db.run`update polar_events set due_at = ${new Date(at.getTime() + CLAIM)} where server = ${server} and id = ${id} and emitted_at is null and due_at = ${row.due_at}`
    if (changes === 0) return
    try {
      await emit(row.name, typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload)
    } catch (error) {
      log().error(error, `polar: a listener of ${row.name} failed; polar:sync tells ${id} again`)
      return
    }
    await db.run`update polar_events set emitted_at = ${new Date(now())}, payload = null where server = ${server} and id = ${id}`
  }

  const tellLater = async (ids: string[]): Promise<void> => {
    if (!ids.length) return
    await later(async () => {
      for (const id of ids) await tell(id)
    })
  }

  return {
    async store(id, state) {
      const { stored, events } = await storeState(database(), server, id, state, tells)
      await tellLater(events)
      return stored
    },

    async write(events) {
      if (!events.length) return
      const db = database()
      const due = new Date(now())
      await db.batch(events.map((event) => db.run`${insertEvent(server, event, due)}`))
      await tellLater(events.map(({ id }) => id))
    },

    async tellDue(signal) {
      for (;;) {
        const rows = await database().sql<{
          id: string
        }>`select id from polar_events where server = ${server} and emitted_at is null and due_at <= ${new Date(now())} order by due_at limit ${LONGEST_LIST}`
        for (const { id } of rows) {
          if (signal.aborted) return
          await tell(id)
        }
        if (rows.length < LONGEST_LIST) return
      }
    },
  }
}
