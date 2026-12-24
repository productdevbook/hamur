import { defineHandler } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"

export const getTodo = defineHandler({
  method: "GET",
  handler: ({ id }: { id: number }) =>
    useDatabase().first<Row<"todos">>`
      select * from todos
      where id = ${id}`,
})
