import { defineHandler, offsetInput, offsetPage } from "hamur/server"
import { offsetQuery, useDatabase, type Row } from "@hamur/db/server"
import { todo } from "./pagination-todo.ts"

export const pagedTodos = defineHandler({
  route: "/api/todos/paged",
  method: "GET",
  input: offsetInput(),
  output: offsetPage(todo),
  async handler(input) {
    const db = useDatabase()
    const page = offsetQuery<Row<"todos">>(input)
    const [rows, count] = await db.batch([
      db.sql<Row<"todos">>`select * from todos order by id limit ${page.limit} offset ${page.offset}`,
      db.first<{ n: number }>`select count(*) as n from todos`,
    ])
    return page.page(rows, count?.n ?? 0)
  },
})
