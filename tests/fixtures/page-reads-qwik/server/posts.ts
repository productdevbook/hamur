import { createError, redirect } from "hamur/app"
import { defineHandler, std } from "hamur/server"
import { signedIn } from "./signed-in.ts"

const byId = std.object({ id: std.string() })

export const getPost = defineHandler({
  method: "GET",
  input: std.object({ id: std.string(), view: std.optional(std.string()) }),
  handler({ id, view }) {
    if (id === "gone") throw createError({ status: 404, message: "No such post" })
    if (id === "moved") throw redirect("/posts/hello", 301)
    if (id === "away") throw redirect("/articles/one")
    return { title: `Post ${id}`, view: view ?? "none" }
  },
})

export const getSection = defineHandler({
  method: "GET",
  input: byId,
  handler: ({ id }) => ({ name: `Section of ${id}` }),
})

let visits = 0

export const getVisit = defineHandler({ method: "GET", handler: () => ({ run: ++visits }) })

export const listComments = defineHandler({
  method: "GET",
  input: byId,
  async handler({ id }) {
    await new Promise((resolve) => setTimeout(resolve, 200))
    return [`Comment on ${id}`]
  },
})

export const getMe = defineHandler({
  method: "GET",
  middleware: [signedIn],
  handler: (_input, { context }) => ({ user: context.user }),
})

export const getRate = defineHandler({
  method: "GET",
  input: byId,
  handler: ({ id }) => ({ title: `Rate of ${id}`, maxAge: id === "gold" ? 60 : 300 }),
})

export const listArchive = defineHandler({
  method: "GET",
  input: std.object({ year: std.string(), page: std.optional(std.string()) }),
  handler: ({ year, page }) => ({ title: `Page ${page ?? "1"} of ${year}` }),
})
