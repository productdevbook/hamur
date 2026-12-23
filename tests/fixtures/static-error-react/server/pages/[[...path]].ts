import { createError } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const pages: Record<string, string> = { "/": "Home", "/about": "About" }

export const loadPath = defineHandler({
  method: "GET",
  input: std.object({ path: std.array(std.string()) }),
  handler({ path: segments }) {
    const path = segments.length ? `/${segments.join("/")}` : "/"
    const title = pages[path]
    if (!title) throw createError({ status: 404, message: `No page at ${path}` })
    return { title }
  },
})
