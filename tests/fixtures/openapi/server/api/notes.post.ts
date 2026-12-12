import { defineHandler, std } from "hamur/server"

export const postApiNotes = defineHandler({
  route: "/api/notes",
  method: "POST",
  status: 201,
  meta: { summary: "Create a note" },
  input: std.object({
    title: std.string({ min: 1, max: 80 }),
    priority: std.optional(std.integer({ min: 1, max: 5 })),
    tags: std.optional(std.array(std.string({ pattern: /^[a-z]+$/ }), { max: 3 })),
    kind: std.enum(["memo", "todo"]),
    parent: std.nullable(std.string()),
  }),
  output: std.object({ id: std.integer(), title: std.string() }),
  handler(note) {
    return { id: 1, title: note.title }
  },
})
