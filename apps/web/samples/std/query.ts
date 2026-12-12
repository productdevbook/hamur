import { defineHandler, std } from "hamur/server"

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  input: std.object({
    page: std.optional(std.integer({ min: 1, coerce: true })),
    done: std.optional(std.boolean({ coerce: true })),
    tag: std.optional(std.array(std.string(), { coerce: true })),
  }),
  handler({ page = 1, done, tag = [] }) {
    // GET /api/todos?page=2&done=on&tag=a  ->  { page: 2, done: true, tag: ["a"] }
    return { page, done, tag }
  },
})
