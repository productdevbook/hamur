import { createError, defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

export const getPost = defineHandler({
  method: "GET",
  route: "/api/posts/:id",
  input: schema<{ id: string }>(),
  handler: ({ id }) => ({ id, title: "Hello", publishedAt: new Date("2026-01-01") }),
})

export const createPost = defineHandler({
  method: "POST",
  route: "/api/posts",
  input: schema<{ title: string; draft: boolean }, { title: string; draft?: boolean }>(),
  errors: { 409: schema<{ existing: string }>() },
  handler: ({ title, draft }) => {
    if (title === "taken") throw createError({ status: 409, data: { existing: "taken" } })
    return { id: "1", title, draft }
  },
})
