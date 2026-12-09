import { redirect } from "hamur/app"
import { defineHandler, fail } from "hamur/server"

const todos: string[] = []

export const loadTodos = defineHandler({
  method: "GET",
  handler() {
    return { todos: [...todos] }
  },
})

export const createTodo = defineHandler({
  async handler(input: { title?: string }) {
    await new Promise((resolve) => setTimeout(resolve, 500))
    const title = (input.title ?? "").trim()
    if (!title) return fail(422, { errors: { title: "Title is required" } })
    todos.push(title)
    throw redirect("/todos")
  },
})

export const removeTodo = defineHandler({
  handler(input: { title?: string }) {
    const title = input.title ?? ""
    const at = todos.indexOf(title)
    if (at >= 0) todos.splice(at, 1)
    return { removed: title }
  },
})
