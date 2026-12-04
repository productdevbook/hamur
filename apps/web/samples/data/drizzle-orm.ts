import { eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/node-postgres"
import { boolean, integer, pgTable, text } from "drizzle-orm/pg-core"
import { defineHandler } from "hamur/server"
import { pool } from "./drizzle-pool.ts"

export const todos = pgTable("todos", {
  id: integer("id").primaryKey(),
  title: text("title").notNull(),
  done: boolean("done").notNull().default(false),
})

const orm = drizzle({ client: pool })

export const openTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  handler: () => orm.select().from(todos).where(eq(todos.done, false)),
})
