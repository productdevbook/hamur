import { defineHandler, fromWebHandler } from "hamur/server"

const legacy = {
  fetch(request: Request): Response {
    const { pathname, searchParams } = new URL(request.url)
    if (pathname === "/hello") return Response.json({ hello: searchParams.get("name") ?? "world" })
    return new Response("Not found", { status: 404 })
  },
}

export const legacyApi = defineHandler({
  route: "/api/legacy/**:path",
  method: "*",
  raw: true,
  handler: (_, { event }) => fromWebHandler(legacy)(event),
})
