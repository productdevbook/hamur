import { defineHandler } from "hamur/server"
import { useDatabase } from "@hamur/db/server"
import { schema } from "./schema.ts"

export const shareDocument = defineHandler({
  input: schema<{ id: string; userId: string }>(),
  authorize: {
    action: "share",
    resource: (input) => ({ type: "Document", id: input.id }),
  },
  async handler({ id, userId }) {
    await useDatabase().run`insert into shares (document_id, user_id) values (${id}, ${userId})`
  },
})
