import { defineHandler, authorizedWhere } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"

export const listDocuments = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    const allowed = await authorizedWhere(event, "view", "Document", { alias: "d" })
    return useDatabase().sql<Row<"documents">>`
      select d.id, d.title from documents d
      where ${allowed}
      order by d.id
      limit ${50}`
  },
})
