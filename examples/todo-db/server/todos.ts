import { createError, defineHandler, std } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"

const titleInput = std.object({ title: std.string({ min: 1, max: 200 }) })
const idInput = std.object({ id: std.integer({ coerce: true }) })

const toTodo = (row: Row<"todos">) => ({ id: row.id, title: row.title, done: row.done === 1 })

export const loadTodos = defineHandler({
  method: "GET",
  async handler() {
    const rows = await useDatabase().sql<Row<"todos">>`select * from todos order by id`
    return { todos: rows.map(toTodo) }
  },
})

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  async handler() {
    return (await loadTodos()).todos
  },
})

export const addTodo = defineHandler({
  route: "/api/todos",
  method: "POST",
  status: 201,
  input: titleInput,
  async handler({ title: text }) {
    const title = text.trim()
    if (!title) throw createError({ status: 400, message: "A title of 1 to 200 characters is required" })
    const { lastInsertId } = await useDatabase().run`insert into todos (title) values (${title})`
    return { id: Number(lastInsertId), title, done: false }
  },
})

export const toggleTodo = defineHandler({
  route: "/api/todos/:id",
  method: "PATCH",
  input: idInput,
  async handler({ id }) {
    const db = useDatabase()
    return db.transaction(async (tx) => {
      const { changes } = await tx.run`update todos set done = 1 - done where id = ${id}`
      if (!changes) throw createError({ status: 404, message: "Todo not found" })
      const row = await tx.first<Row<"todos">>`select * from todos where id = ${id}`
      return toTodo(row!)
    })
  },
})

export const removeTodo = defineHandler({
  route: "/api/todos/:id",
  method: "DELETE",
  input: idInput,
  async handler({ id }) {
    const { changes } = await useDatabase().run`delete from todos where id = ${id}`
    if (!changes) throw createError({ status: 404, message: "Todo not found" })
    return { id }
  },
})
