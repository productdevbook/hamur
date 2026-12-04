import { createError, defineHandler } from "hamur/server"
import type { StandardSchemaV1 } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"
import type { Todo, TodosData } from "../shared/todo.ts"

function field<K extends string, V extends string | number>(
  key: K,
  kind: "string" | "number",
  message: string,
): StandardSchemaV1<unknown, Record<K, V>> {
  return {
    "~standard": {
      version: 1,
      vendor: "todo-db",
      validate: (value) => {
        const found = (value as Record<string, unknown> | undefined)?.[key]
        const given = kind === "number" && typeof found === "string" ? Number(found) : found
        return typeof given === kind && (kind === "string" || Number.isInteger(given))
          ? { value: { [key]: given } as Record<K, V> }
          : { issues: [{ message, path: [key] }] }
      },
    },
  }
}

const titleInput = field<"title", string>("title", "string", "A title is required")
const idInput = field<"id", number>("id", "number", "A todo id is required")

const toTodo = (row: Row<"todos">): Todo => ({ id: row.id, title: row.title, done: row.done === 1 })

export const loadTodos = defineHandler({
  method: "GET",
  async handler(): Promise<TodosData> {
    const rows = await useDatabase().sql<Row<"todos">>`select * from todos order by id`
    return { todos: rows.map(toTodo) }
  },
})

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  async handler(): Promise<Todo[]> {
    return (await loadTodos()).todos
  },
})

export const addTodo = defineHandler({
  route: "/api/todos",
  method: "POST",
  status: 201,
  input: titleInput,
  async handler({ title: text }): Promise<Todo> {
    const title = text.trim()
    if (!title || title.length > 200)
      throw createError({ status: 400, message: "A title of 1 to 200 characters is required" })
    const { lastInsertId } = await useDatabase().run`insert into todos (title) values (${title})`
    return { id: Number(lastInsertId), title, done: false }
  },
})

export const toggleTodo = defineHandler({
  route: "/api/todos/:id",
  method: "PATCH",
  input: idInput,
  async handler({ id }): Promise<Todo> {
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
