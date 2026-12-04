import { defineHandler } from "hamur/server"

export const getFeedXml = defineHandler({
  route: "/feed.xml",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    event.response.headers.set("content-type", "application/xml")
    return "<feed/>"
  },
})
