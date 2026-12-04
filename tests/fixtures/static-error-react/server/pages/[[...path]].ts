import { createError } from "hamur/app"
import { defineHandler } from "hamur/server"

const pages: Record<string, string> = { "/": "Home", "/about": "About" }

export const loadPath = defineHandler({
  method: "GET",
  handler({ params }: { params: Record<string, string | string[]>; query: Record<string, string | string[]> }) {
    const segments = (params.path ?? []) as string[]
    const path = segments.length ? `/${segments.join("/")}` : "/"
    const title = pages[path]
    if (!title) throw createError({ status: 404, message: `No page at ${path}` })
    return { title }
  },
})
