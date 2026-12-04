import { fail } from "hamur/app"
import { defineHandler } from "hamur/server"
import { rows, todos } from "../utils/todos.ts"

export const addTodo = defineHandler({
  async handler(input: string | { title: string }) {
    const title = typeof input === "string" ? input : input.title
    await new Promise((resolve) => setTimeout(resolve, 300))
    todos.push(title)
    return todos.length
  },
})

export const addTodoState = defineHandler({
  async handler({ title }: { title: string }) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    todos.push(title)
    return [...todos]
  },
})

export const getTime = defineHandler({ handler: () => new Date("2026-01-01T00:00:00.017Z") })

export const addRow = defineHandler({
  async handler(input: { title: string }) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    if (input.title === "fail") return fail(422, { error: "Refused" })
    rows.push(`Row ${rows.length + 1}`)
    return rows.length
  },
})
