import { cursorInput, cursorPage, defineHandler } from "hamur/server"
import { cursorQuery, useDatabase, type Row } from "@hamur/db/server"
import { todo } from "./pagination-todo.ts"

export const openTodos = defineHandler({
  route: "/api/todos/open",
  method: "GET",
  input: cursorInput({ limit: { default: 10, max: 50 } }),
  output: cursorPage(todo),
  async handler(input) {
    const page = cursorQuery<Row<"todos">>(input, { orderBy: [["id", "desc"]] })
    const rows = await useDatabase().sql<Row<"todos">>`
      select * from todos
      where done = ${0} and ${page.where}
      order by ${page.orderBy}
      limit ${page.limit}`
    return page.page(rows)
  },
})
