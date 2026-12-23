import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"
import { listCustomers, type ListedCustomer } from "./copy.ts"
import { refused, unreadable, type PolarCall } from "./request.ts"
import { fieldsOf, isObject, orNull, readable, text } from "./state.ts"

export interface FillOptions {
  server: PolarServer
  database(): Database
  call: PolarCall
  now(): number
}

/** Where the list of all customers is: at a page of those with a subscription, then of all, then at an end while they are read. */
type Part = "active" | "all" | "read"

interface Place {
  part: Part
  page: number
  /** The key of its row, which moves with it. */
  name: string
  /** When the list was begun: who was read after that need not be read again. */
  since: Date
  /** `due_at` as the database gave it, or as it was set. */
  read: Date | string
}

const CUSTOMERS = "/v1/customers/"
const PAGE = 100
const MOST_PAGES = 10
/** How long a run has the list to itself. */
const CLAIM = 10 * 60_000

const nameOf = (part: Part, page: number): string => `fill:${part}:${page}`

/** Lists every customer Polar has, so that `polar:sync` reads them: those with a subscription first, over as many runs as it takes. */
export function createFill({ server, database, call, now }: FillOptions) {
  const at = (ms = 0) => new Date(now() + ms)

  async function place(): Promise<(Place & { due: boolean }) | undefined> {
    const row = await database().first<{
      name: string
      since: Date | string
      due_at: Date | string
    }>`select name, since, due_at from polar_sync where server = ${server} and name like 'fill:%' order by name limit 1`
    if (!row) return undefined
    const [, part, page] = row.name.split(":")
    return {
      part: part as Part,
      page: Number(page),
      name: row.name,
      since: new Date(row.since),
      read: row.due_at,
      due: new Date(row.due_at) <= at(),
    }
  }

  /** Moves the list on; `undefined` when another run has done so. */
  async function move(from: Place, part: Part, page: number, due: Date): Promise<Place | undefined> {
    const name = nameOf(part, page)
    const { changes } = await database()
      .run`update polar_sync set name = ${name}, due_at = ${due} where server = ${server} and name = ${from.name} and due_at = ${from.read}`
    return changes > 0 ? { ...from, part, page, name, read: due } : undefined
  }

  async function read(part: Part, page: number): Promise<{ customers: ListedCustomer[]; last: boolean }> {
    const active = part === "active"
    const query = { ...(active ? { active } : {}), sorting: "created_at", page, limit: PAGE }
    const answer = await call("GET", CUSTOMERS, { query })
    if (!answer.ok) throw refused("GET", CUSTOMERS, answer)
    const items: unknown = isObject(answer.data) ? answer.data.items : undefined
    const customers = Array.isArray(items)
      ? readable(() => items.map(fieldsOf).map((row) => ({ id: orNull(row.external_id, text), polarId: text(row.id) })))
      : undefined
    if (!customers) throw unreadable(`answered GET ${CUSTOMERS} without a list of customers`)
    return {
      customers: customers.flatMap(({ id, polarId }) => (id === null ? [] : [{ id, polarId }])),
      last: customers.length < PAGE,
    }
  }

  return {
    /** Begins the list, or has one that was stopped go on now. */
    async start(): Promise<void> {
      const db = database()
      const held = await place()
      if (held) await move(held, held.part, held.page, at())
      else if (db.dialect === "mysql")
        await db.run`insert into polar_sync (server, name, due_at, since) values (${server}, ${nameOf("active", 1)}, ${at()}, ${at()}) on duplicate key update name = values(name)`
      else
        await db.run`insert into polar_sync (server, name, due_at, since) values (${server}, ${nameOf("active", 1)}, ${at()}, ${at()}) on conflict do nothing`
    },

    /** Lists some pages. `heard` runs after each answer, and `goesOn` says whether to ask for another. */
    async list({ heard, goesOn }: { heard(): void; goesOn(): boolean }): Promise<void> {
      const held = await place()
      if (!held?.due || held.part === "read") return
      // Who left the list since the last run moved the others a place forward, perhaps to the page before.
      let next = await move(held, held.part, Math.max(1, held.page - 1), at(CLAIM))
      try {
        for (let pages = 0; next && next.part !== "read" && pages < MOST_PAGES && goesOn(); pages++) {
          const { part, page, since }: Place = next
          const { customers, last } = await read(part, page)
          heard()
          // Those with a subscription are due before the list began, and so before all others of it.
          await listCustomers(database(), server, customers, {
            since,
            due: part === "active" ? new Date(since.getTime() - 1) : at(),
          })
          const following: Part = part === "active" ? "all" : "read"
          next = await move(next, last ? following : part, last ? 1 : page + 1, at(CLAIM))
        }
      } finally {
        if (next) await move(next, next.part, next.page, at())
      }
    },

    /** Forgets a list that is at its end, once nobody of it waits. */
    async finish(waits: () => Promise<boolean>): Promise<void> {
      const held = await place()
      if (held?.part !== "read" || (await waits())) return
      await database()
        .run`delete from polar_sync where server = ${server} and name = ${held.name} and due_at = ${held.read}`
    },

    /** Whether pages of the list are left. */
    async isLeft(): Promise<boolean> {
      const held = await place()
      return held !== undefined && held.part !== "read"
    },
  }
}
