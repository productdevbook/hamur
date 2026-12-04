import { createError, defineHandler } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  handler: () => useDatabase().sql<Row<"todos">>`select * from todos where done = ${0} order by id`,
})

export const finish = defineHandler({
  route: "/api/todos/:id/finish",
  method: "POST",
  async handler({ id }: { id: string }) {
    const db = useDatabase()
    return db.transaction(async (tx) => {
      const todo = await tx.first<Row<"todos">>`select * from todos where id = ${Number(id)}`
      if (!todo) throw createError({ status: 404, message: "Todo not found" })
      const { changes } = await tx.run`update todos set done = 1 where id = ${todo.id}`
      await tx.run`insert into audit (todo_id, action) values (${todo.id}, ${"finish"})`
      return { changes }
    })
  },
})

export const reset = defineHandler({
  route: "/api/todos/reset",
  method: "POST",
  async handler() {
    const db = useDatabase()
    const [, count] = await db.batch([
      db.run`delete from audit`,
      db.first<{ n: number }>`select count(*) as n from todos`,
    ])
    return { todos: count?.n ?? 0 }
  },
})
