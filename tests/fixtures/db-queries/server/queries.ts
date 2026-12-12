import { useDatabase, type Row } from "@hamur/db/server"

const db = () => useDatabase()
const analytics = () => useDatabase("analytics")

export const everything = () => db().sql<Row<"todos">>`select * from todos`
export const titles = () => db().sql<Pick<Row<"todos">, "id" | "title">>`select id, title from todos where done = ${0}`
export const labelled = () =>
  db().first<{
    id: number
    label: string | null
  }>`select t.id, g.label from todos t left join tags g on g.todo_id = t.id`
export const created = () => db().first<Row<"todos">>`insert into todos (title) values (${"milk"}) returning *`
export const events = () => analytics().sql<Row<"events", "analytics">>`select * from events`
export const counts = () => db().sql<{ n: number; total: number }>`select count(*) as n, sum(done) as total from todos`

export const missingColumn = () => db().sql<Row<"todos">>`select id, title from todos`
export const extraColumn = () => db().sql<Pick<Row<"todos">, "id">>`select id, title from todos`
export const wrongType = () => db().sql<{ id: number; title: number }>`select id, title from todos`
export const leftJoinNotNull = () =>
  db().sql<{ id: number; label: string }>`select t.id, g.label from todos t left join tags g on g.todo_id = t.id`

export const subquery = () => db().sql<Row<"todos">>`select * from (select * from todos) t`
export const unknownTable = () => db().sql<{ n: string }>`select count(*) as n from events`
