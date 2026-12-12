import { defineHandler } from "hamur/server"
import { useDatabase, type Row } from "@hamur/db/server"

export const listPosts = defineHandler({
  route: "/api/posts",
  method: "GET",
  async handler() {
    const db = useDatabase("blog")
    const posts = await db.sql<Row<"posts", "blog">>`select * from posts order by id desc limit 20`
    const ids = [...new Set(posts.map((post) => post.author_id))]
    const authors = await db.sql<Row<"users", "blog">>`select * from users where id = any(${ids})`
    const byId = new Map(authors.map((author) => [author.id, author]))
    return posts.map((post) => ({ ...post, author: byId.get(post.author_id) }))
  },
})

export function usersOfSqlite(ids: number[]) {
  const json = JSON.stringify(ids)
  return useDatabase("blog").sql<Row<"users", "blog">>`
    select * from users where id in (select value from json_each(${json}))`
}

export function usersOfMysql(ids: number[]) {
  const json = JSON.stringify(ids)
  return useDatabase("blog").sql<Row<"users", "blog">>`
    select * from users where id in (
      select id from json_table(${json}, '$[*]' columns (id bigint path '$')) as parents)`
}
