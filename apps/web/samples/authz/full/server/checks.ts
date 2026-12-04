import { canEach, defineHandler } from "hamur/server"
import { useDatabase } from "@hamur/db/server"
import { schema } from "./schema.ts"

export const lockDocuments = defineHandler({
  input: schema<{ ids: string[] }>(),
  async handler({ ids }, { event }) {
    const allowed = await canEach(
      event,
      "update",
      ids.map((id) => ({ type: "Document" as const, id })),
    )
    const mine = ids.filter((_, index) => allowed[index])
    for (const id of mine) await useDatabase().run`update documents set locked = ${1} where id = ${id}`
    return { locked: mine.length, skipped: ids.length - mine.length }
  },
})
