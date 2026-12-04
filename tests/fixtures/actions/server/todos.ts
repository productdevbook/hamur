import { redirect } from "hamur/app"
import { defineHandler, refresh } from "hamur/server"
import { todos } from "./utils/todos.ts"

export const loadTodos = defineHandler({
  method: "GET",
  handler() {
    return { todos: todos.all() }
  },
})

export const addTodo = defineHandler({
  handler(input: { title?: string }) {
    todos.add(String(input.title ?? ""))
    throw redirect("/todos")
  },
})

export const removeTodo = defineHandler({
  handler(input: { title?: string }) {
    todos.remove(String(input.title ?? ""))
    return "ACTION_BODY_MARKER"
  },
})

export const addRefreshed = defineHandler({
  async handler(input: { title?: string }, { event }) {
    todos.add(String(input.title ?? ""))
    await refresh(event, loadTodos)
  },
})
