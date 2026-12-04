import { appendHeader, defineHandler, sendRedirect, setHeader, setHeaders, setResponseStatus } from "hamur/server"

export const queueJob = defineHandler({
  route: "/api/jobs",
  method: "POST",
  raw: true,
  handler(_, { event }) {
    setHeader(event, "cache-control", "no-store")
    setHeaders(event, { "x-a": 1, "x-b": "two" })
    appendHeader(event, "vary", "accept")
    if (event.url.searchParams.has("old")) return sendRedirect(event, "/new", 301)
    if (event.url.searchParams.has("docs")) return sendRedirect(event, "https://docs.example.com/", { external: true })
    setResponseStatus(event, 202, "Accepted")
    return { queued: true }
  },
})
