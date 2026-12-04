import { factory } from "@hamur/db/server"

export async function examples() {
  const todos = factory("todos")
  const drafts = todos.make(3)
  const rows = await todos.create(5, { done: 1 })
  const numbered = await todos.create(2, (n) => ({ title: `Task ${n}` }))
  return { drafts, rows, numbered }
}
