import { useDatabase } from "@hamur/db/server"
import { defineHandler, type StandardSchemaV1 } from "hamur/server"
import { addNote, listNotes, removeNote } from "./database-notes.ts"

const bodyInput: StandardSchemaV1<unknown, { body: string }> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate(value) {
      const body = (value as { body?: unknown } | undefined)?.body
      return typeof body === "string" && body.trim()
        ? { value: { body: body.trim() } }
        : { issues: [{ message: "Write something", path: ["body"] }] }
    },
  },
}

export const notes = defineHandler({
  route: "/api/notes",
  method: "GET",
  handler: () => listNotes(useDatabase()),
})

export const createNote = defineHandler({
  route: "/api/notes",
  method: "POST",
  input: bodyInput,
  handler: ({ body }: { body: string }) => addNote(useDatabase(), body),
})

export const deleteNote = defineHandler({
  route: "/api/notes/:id",
  method: "DELETE",
  async handler({ id }: { id: string }) {
    await removeNote(useDatabase(), Number(id))
    return { ok: true }
  },
})
