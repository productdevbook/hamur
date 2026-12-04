import { defineHandler, fail } from "hamur/server"
import { useDatabase } from "@hamur/db/server"

export interface Todo {
  id: number
  title: string
  done: number
}

export const listTodos = defineHandler({
  method: "GET",
  handler: () => useDatabase().sql<Todo>`select * from todos order by id`,
})

export const addTodo = defineHandler({
  async handler(input: { title?: string }) {
    const title = (input.title ?? "").trim()
    if (!title) return fail(422, { title: "Title is required" })
    await useDatabase().run`insert into todos (title) values (${title})`
    return `Added: ${title}`
  },
})

export const clearTodos = defineHandler({
  async handler() {
    await useDatabase().run`delete from todos`
    return "Cleared"
  },
})
