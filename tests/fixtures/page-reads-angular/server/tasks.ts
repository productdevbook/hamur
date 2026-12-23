import { defineHandler, refresh, std } from "hamur/server"

const tasks = ["first"]

export const listTasks = defineHandler({
  method: "GET",
  input: std.object({ list: std.string() }),
  handler: () => [...tasks],
})

export const addTask = defineHandler({
  async handler(input: { text?: string }, { event }) {
    tasks.push(String(input.text))
    await refresh(event, listTasks, { list: "all" })
    return tasks.length
  },
})
