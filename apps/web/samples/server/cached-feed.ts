import { cacheTag, defineHandler } from "hamur/server"

declare function renderFeed(): Promise<string>

export const feed = defineHandler({
  route: "/feed.xml",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    await cacheTag(event, "posts")
    return new Response(await renderFeed(), { headers: { "content-type": "application/rss+xml" } })
  },
})
