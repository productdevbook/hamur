import type { Load } from "hamur/app"

interface TodoPage {
  items: Array<{ id: number; title: string }>
  nextCursor: string | null
}

export const load = (async ({ query, fetch }) => {
  const cursor = typeof query.cursor === "string" ? query.cursor : undefined
  return fetch<TodoPage>("/api/todos", { query: { cursor, limit: 10 } })
}) satisfies Load
