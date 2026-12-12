import { defineHandler, std } from "hamur/server"

export const addTodo = defineHandler({
  route: "/api/todos",
  method: "POST",
  status: 201,
  input: std.object({ title: std.string({ min: 1, max: 200 }), done: std.optional(std.boolean()) }),
  handler({ title, done }) {
    // title: string, done: boolean | undefined
    return { id: crypto.randomUUID(), title, done: done ?? false }
  },
})
