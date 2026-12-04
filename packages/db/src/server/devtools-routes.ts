import { defineHandler } from "hamur/server"
import { answerMigrations, answerQuery, answerRows, answerTables } from "./devtools.ts"

export const devtoolsDbTables = defineHandler({
  route: "/_hamur/devtools/api/db/tables",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerTables(event.request),
})

export const devtoolsDbRows = defineHandler({
  route: "/_hamur/devtools/api/db/rows",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerRows(event.request),
})

export const devtoolsDbQuery = defineHandler({
  route: "/_hamur/devtools/api/db/query",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerQuery(event.request),
})

export const devtoolsDbMigrations = defineHandler({
  route: "/_hamur/devtools/api/db/migrations",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => answerMigrations(event.request),
})
