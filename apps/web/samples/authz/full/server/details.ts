import { createError, defineHandler, redact } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"
import { schema } from "./schema.ts"

export const getDetails = defineHandler({
  method: "GET",
  input: schema<{ id: string }>(),
  authorize: { action: "view", resource: (input) => ({ type: "Document", id: input.id }) },
  async handler({ id }, { event }) {
    const row = await useDatabase().first<Row<"documents">>`select id, title, note from documents where id = ${id}`
    if (!row) throw createError({ status: 404 })
    return redact(event, row, { type: "Document", id }, { note: "viewNote" })
  },
})
