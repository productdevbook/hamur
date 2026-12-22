import { defineHandler, getCookie } from "hamur/server"
import { schema } from "./schema.ts"

export const getBlog = defineHandler({
  method: "GET",
  handler: () => ({ section: "Posts", updatedAt: new Date("2026-01-01") }),
})

export const getMe = defineHandler({
  method: "GET",
  handler: (_input: unknown, { event }) => ({ name: getCookie(event, "name") ?? "Guest" }),
})

export const searchPosts = defineHandler({
  method: "GET",
  input: schema<{ page: number }>(),
  handler: ({ page }) => ({ page, titles: ["Hello"] }),
})
