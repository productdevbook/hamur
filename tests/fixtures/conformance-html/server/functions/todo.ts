import { defineHandler } from "hamur/server"
import { todos } from "../utils/todos.ts"

export const addTodo = defineHandler({
  async handler(input: string | { title: string }) {
    const title = typeof input === "string" ? input : input.title
    await new Promise((resolve) => setTimeout(resolve, 300))
    todos.push(title)
    return todos.length
  },
})

export const getTime = defineHandler({ handler: () => new Date("2026-01-01T00:00:00.017Z") })
