import type { Database } from "@hamur/db"
import { createSqlFragment } from "hamur/server/internal"
import type { PolarEvents } from "../events.ts"
import type { PolarServer } from "../types.ts"

type Dialect = Database["dialect"]

/** An event to tell. Its `id` is made from the fact, so a fact that is heard of twice is one row. */
export type NewEvent = {
  [N in keyof PolarEvents]: { id: string; name: N; payload: PolarEvents[N] }
}[keyof PolarEvents]

/** A text for a JSON column. MariaDB, which has the dialect of MySQL, has no cast to JSON; both take a text. */
const jsonText = (dialect: Dialect, placeholder: string): string =>
  dialect === "postgres"
    ? `cast(cast(${placeholder} as text) as jsonb)`
    : dialect === "mysql"
      ? `convert(${placeholder} using utf8mb4)`
      : placeholder

export const jsonValue = (text: string) =>
  createSqlFragment((dialect, index) => ({
    text: jsonText(dialect, dialect === "postgres" ? `$${index}` : "?"),
    values: [text],
  }))

/** The values of an `in (…)`, at least one. */
export const listValues = (values: string[]) =>
  createSqlFragment((dialect, index) => ({
    text: values.map((_, at) => (dialect === "postgres" ? `$${index + at}` : "?")).join(", "),
    values,
  }))

/** The statement that writes an event that is due at `due`, unless its row is there; with `state` only where that state of the customer was stored. */
export const insertEvent = (
  server: PolarServer,
  { id, name, payload }: NewEvent,
  due: Date,
  state?: { customer: string; version: string },
) =>
  createSqlFragment((dialect, first) => {
    const values: Array<string | Date> = []
    const bind = (value: string | Date): string => {
      values.push(value)
      if (dialect !== "postgres") return "?"
      return `cast($${first + values.length - 1} as ${typeof value === "string" ? "text" : "timestamptz"})`
    }
    const row = [bind(server), bind(id), bind(name), jsonText(dialect, bind(JSON.stringify(payload))), bind(due)]
    const where = state
      ? `exists (select 1 from polar_customers where server = ${bind(server)} and id = ${bind(state.customer)} and version = ${bind(state.version)})`
      : "1 = 1"
    const [from, twice] =
      dialect === "mysql" ? [" from dual", "on duplicate key update id = values(id)"] : ["", "on conflict do nothing"]
    return {
      text: `insert into polar_events (server, id, name, payload, due_at) select ${row.join(", ")}${from} where ${where} ${twice}`,
      values,
    }
  })
