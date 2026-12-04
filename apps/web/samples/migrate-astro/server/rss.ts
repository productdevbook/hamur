import { defineHandler } from "hamur/server"

export const rss = defineHandler({
  route: "/rss.xml",
  method: "GET",
  raw: true,
  handler: () => new Response('<rss version="2.0"></rss>', { headers: { "content-type": "application/xml" } }),
})
