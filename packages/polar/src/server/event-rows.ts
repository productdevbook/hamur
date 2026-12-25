import type { Database } from "@hamur/db"
import type { SqlFragment } from "hamur/server"
import { createSqlFragment } from "hamur/server/internal"
import type { PolarEvents } from "../events.ts"
import type { PolarServer } from "../types.ts"

type Dialect = Database["dialect"]

/** An event to tell. Its `id` is made from the fact, so a fact that is heard of twice is one row. */
export type NewEvent = {
  [N in keyof PolarEvents]: { id: string; name: N; payload: PolarEvents[N]; orderedAt?: Date }
}[keyof PolarEvents]

/** A text for a JSON column. MariaDB, which has the dialect of MySQL, has no cast to JSON; both take a text. */
const jsonText = (dialect: Dialect, placeholder: string): string =>
  dialect === "postgres"
    ? `cast(cast(${placeholder} as text) as jsonb)`
    : dialect === "mysql"
      ? `convert(${placeholder} using utf8mb4)`
      : placeholder

export const jsonValue = (text: string): SqlFragment =>
  createSqlFragment((dialect, index) => ({
    text: jsonText(dialect, dialect === "postgres" ? `$${index}` : "?"),
    values: [text],
  }))

/** Sets when a customer is read again after a state of `asOf` is stored: at `next`, but for a buyer who is due later than `asOf`. */
export const checkAfter = (asOf: Date, next: Date | null): SqlFragment =>
  createSqlFragment((dialect, first) => {
    const bound = (at: number) => (dialect === "postgres" ? `cast($${first + at} as timestamptz)` : "?")
    // MySQL gives the second one the `waiting` that the first has set, which changes nothing.
    return {
      text: `waiting = case when waiting = 1 and check_at > ${bound(0)} then 1 else 0 end, check_at = case when waiting = 1 and check_at > ${bound(1)} then check_at else ${bound(2)} end`,
      values: [asOf, asOf, next],
    }
  })

/** The values of an `in (…)`, at least one. */
export const listValues = (values: string[]): SqlFragment =>
  createSqlFragment((dialect, index) => ({
    text: values.map((_, at) => (dialect === "postgres" ? `$${index + at}` : "?")).join(", "),
    values,
  }))

/** The rows of a `values …`, at least one. */
export const listedRows = (rows: string[][]): SqlFragment =>
  createSqlFragment((dialect, index) => {
    let at = index
    const text = rows.map((row) => `(${row.map(() => (dialect === "postgres" ? `$${at++}` : "?")).join(", ")})`)
    return { text: text.join(", "), values: rows.flat() }
  })

/** The statement that writes an event that is due at `due`, unless its row is there; with `state` only where that state of the customer was stored. */
export const insertEvent = (
  server: PolarServer,
  { id, name, payload, orderedAt }: NewEvent,
  due: Date,
  state?: { customer: string; version: string; recipient?: string },
): SqlFragment =>
  createSqlFragment((dialect, first) => {
    const values: Array<string | Date> = []
    const bind = (value: string | Date): string => {
      values.push(value)
      if (dialect !== "postgres") return "?"
      return `cast($${first + values.length - 1} as ${typeof value === "string" ? "text" : "timestamptz"})`
    }
    const row = [bind(server), bind(id), bind(name), jsonText(dialect, bind(JSON.stringify(payload))), bind(due)]
    // A listener can be retried after the link has ended. Remember whose event it was in the same statement.
    if (payload.customer === null) row.push("null")
    else {
      let owner = `select id from polar_links where server = ${bind(server)} and customer = ${bind(payload.customer)}`
      if (state)
        owner += ` and polar_id = (select polar_id from polar_customers where server = ${bind(server)} and id = ${bind(state.customer)})`
      if (orderedAt) owner += ` and (orders_from is null or orders_from <= ${bind(orderedAt)})`
      row.push(`(${owner})`)
    }
    let where = state
      ? `exists (select 1 from polar_customers where server = ${bind(server)} and id = ${bind(state.customer)} and version = ${bind(state.version)})`
      : "1 = 1"
    if (name === "polar.order.disputed")
      where += ` and exists(select 1 from polar_disputes where server=${bind(server)} and dispute_id=${bind(payload.dispute)} and status=${bind(payload.status)})`
    if (state?.recipient !== undefined)
      where += ` and exists (select 1 from polar_links where server = ${bind(server)} and id = ${bind(state.recipient)} and customer = ${bind(state.customer)} and ended_at is null)`
    const [from, twice] =
      dialect === "mysql" ? [" from dual", "on duplicate key update id = values(id)"] : ["", "on conflict do nothing"]
    return {
      text: `insert into polar_events (server, id, name, payload, due_at, recipient) select ${row.join(", ")}${from} where ${where} ${twice}`,
      values,
    }
  })
