import { defineHandler, fail } from "hamur/server"
import { db } from "./utils/todos.ts"
import { idInput, schema } from "./utils/schema.ts"

const newTodo = schema<{ title: string }>(
  { type: "object", properties: { title: { type: "string", minLength: 1 } }, required: ["title"] },
  (value) => {
    const title = (value as { title?: unknown } | undefined)?.title
    return typeof title === "string" && title
      ? { value: { title } }
      : { issues: [{ message: "A todo needs a title", path: ["title"] }] }
  },
)

export const listTodos = defineHandler({
  method: "GET",
  handler: () => db.all(),
})

export const addTodo = defineHandler({
  input: newTodo,
  handler: ({ title }) => db.add(title),
})

export const removeTodo = defineHandler({
  input: idInput,
  handler({ id }) {
    if (!db.remove(Number(id))) return fail(404, { message: "That todo is already gone" })
    return { removed: Number(id) }
  },
})
