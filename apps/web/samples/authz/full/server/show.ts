import { createError, defineHandler, exposeDecisions } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"
import { schema } from "./schema.ts"

export const getDocument = defineHandler({
  method: "GET",
  input: schema<{ id: string }>(),
  authorize: {
    action: "view",
    resource: (input) => ({ type: "Document", id: input.id }),
    denyStatus: 404,
  },
  async handler({ id }, { event }) {
    await exposeDecisions(event, ["update", "share"], [{ type: "Document", id }])
    const document = await useDatabase().first<Row<"documents">>`select id, title from documents where id = ${id}`
    if (!document) throw createError({ status: 404 })
    return document
  },
})
