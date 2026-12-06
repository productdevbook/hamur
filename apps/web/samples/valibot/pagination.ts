import { cursorInput, cursorPage, defineHandler } from "hamur/server"
import { toStandardJsonSchema } from "@valibot/to-json-schema"
import * as v from "valibot"

const todo = toStandardJsonSchema(v.object({ id: v.number(), title: v.string() }))

const todos = [
  { id: 1, title: "Write the page" },
  { id: 2, title: "Ship it" },
]

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  input: cursorInput(),
  output: cursorPage(todo),
  handler: ({ limit }) => ({ items: todos.slice(0, limit), nextCursor: null }),
})
