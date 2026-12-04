import { cursorInput, cursorPage, defineHandler } from "hamur/server"
import { cursorQuery, useDatabase, type Row } from "@hamur/db/server"
import { todo } from "./pagination-todo.ts"

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  input: cursorInput(),
  output: cursorPage(todo),
  async handler(input) {
    const page = cursorQuery<Row<"todos">>(input, {
      orderBy: [
        ["created_at", "desc"],
        ["id", "asc"],
      ],
    })
    const rows = await useDatabase().sql<Row<"todos">>`
      select * from todos
      where ${page.where}
      order by ${page.orderBy}
      limit ${page.limit}`
    return page.page(rows)
  },
})
