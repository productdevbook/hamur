import { defineHandler } from "hamur/server"
import { useDatabase } from "@hamur/db/server"
import { schema } from "./schema.ts"

export const renameDocument = defineHandler({
  input: schema<{ id: string; title: string }>(),
  authorize: {
    action: "update",
    resource: (input) => ({ type: "Document", id: input.id }),
  },
  async handler({ id, title }) {
    await useDatabase().run`update documents set title = ${title} where id = ${id}`
  },
})
