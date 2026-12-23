import { defineHandler, std } from "hamur/server"
import { useDatabase } from "@hamur/db/server"

export const renameDocument = defineHandler({
  input: std.object({ id: std.string(), title: std.string() }),
  authorize: {
    action: "update",
    resource: (input) => ({ type: "Document", id: input.id }),
  },
  async handler({ id, title }) {
    await useDatabase().run`update documents set title = ${title} where id = ${id}`
  },
})
