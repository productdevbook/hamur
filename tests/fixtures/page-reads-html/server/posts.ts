import { createError, defineMiddleware, redirect } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const byId = std.object({ id: std.string() })

export const getPost = defineHandler({
  method: "GET",
  input: std.object({ id: std.string(), view: std.optional(std.string()) }),
  handler({ id, view }) {
    if (id === "gone") throw createError({ status: 404, message: "No such post" })
    if (id === "moved") throw redirect("/posts/hello", 301)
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

const signedIn = defineMiddleware({
  async server({ event, next }) {
    const user = event.request.headers.get("x-user")
    if (!user) throw createError({ status: 401, message: "Sign in" })
    return next({ context: { user } })
  },
})

export const getMe = defineHandler({
  method: "GET",
  middleware: [signedIn],
  handler: (_input, { context }) => ({ user: context.user }),
})
