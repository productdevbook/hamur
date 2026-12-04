import { defineHandler, readBody, revalidatePath } from "hamur/server"

let headline = "first"

export const loadNews = defineHandler({
  method: "GET",
  handler() {
    return { headline }
  },
})

export const postHeadline = defineHandler({
  route: "/api/headline",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    headline = ((await readBody(event)) as { headline: string }).headline
    return { headline }
  },
})

export const postRevalidate = defineHandler({
  route: "/api/revalidate",
  method: "POST",
  raw: true,
  async handler() {
    await revalidatePath("/news")
    return { revalidated: "/news" }
  },
})
