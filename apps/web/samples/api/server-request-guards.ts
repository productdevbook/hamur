import {
  accepts,
  assertMethod,
  defineHandler,
  joinSafe,
  readBody,
  redirectBack,
  requireContentType,
} from "hamur/server"

export const upload = defineHandler({
  route: "/files/:name",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    assertMethod(event, ["GET", "POST"])
    if (event.method === "GET") {
      const type = accepts(event, "type", ["application/json", "text/html"], "application/json")
      return { type, path: joinSafe("/srv/files", String(event.params.name)) }
    }
    requireContentType(event, ["application/json", "text/plain"])
    await readBody(event)
    return redirectBack(event, { fallback: "/files" })
  },
})
