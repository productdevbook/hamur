import { defineTask } from "hamur/server"
import { factory, useDatabase } from "@hamur/db/server"

export default defineTask({
  description: "Fill an empty dev database with sample todos",
  async run() {
    const existing = await useDatabase().first<{ n: number }>`select count(*) as n from todos`
    if (existing && existing.n > 0) return { seeded: 0 }
    const todos = await factory("todos").create(25)
    return { seeded: todos.length }
  },
})
