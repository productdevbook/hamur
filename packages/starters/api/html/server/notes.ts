import { createError, defineHandler, getRouterParam } from "hamur/server"
import type { StandardSchemaV1 } from "hamur/server"
import type { Note } from "../shared/note.ts"

const notes = new Map<string, Note>()

const noteInput: StandardSchemaV1<unknown, { text: string }> = {
  "~standard": {
    version: 1,
    vendor: "{{name}}",
    validate: (value) => {
      const text = (value as { text?: unknown } | undefined)?.text
      if (typeof text !== "string" || !text.trim()) return { issues: [{ message: "text is required", path: ["text"] }] }
      if (text.length > 500) return { issues: [{ message: "text is longer than 500 characters", path: ["text"] }] }
      return { value: { text: text.trim() } }
    },
  },
}

export const listNotes = defineHandler({
  route: "/api/notes",
  method: "GET",
  handler: (): Note[] => [...notes.values()].sort((a, b) => b.createdAt - a.createdAt),
})

export const getNote = defineHandler({
  route: "/api/notes/:id",
  method: "GET",
  handler(_, { event }): Note {
    const id = getRouterParam(event, "id")
    const note = typeof id === "string" ? notes.get(id) : undefined
    if (!note) throw createError({ status: 404, message: "Note not found" })
    return note
  },
})

export const addNote = defineHandler({
  route: "/api/notes",
  method: "POST",
  status: 201,
  input: noteInput,
  handler({ text }): Note {
    const note: Note = { id: crypto.randomUUID(), text, createdAt: Date.now() }
    notes.set(note.id, note)
    return note
  },
})
