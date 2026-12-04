import { useDatabase, type Insert, type Row } from "@hamur/db/server"

export async function addTodo(todo: Insert<"todos">): Promise<Row<"todos">> {
  const [row] = await useDatabase().sql<Row<"todos">>`
    insert into todos (title, done) values (${todo.title}, ${todo.done ?? 0}) returning *`
  return row!
}

export async function examples(): Promise<void> {
  await addTodo({ title: "Buy milk" })
  await addTodo({ title: "Call Ada", done: 1 })
  // @ts-expect-error title is NOT NULL and has no default, so it is required
  await addTodo({ done: 1 })
}
