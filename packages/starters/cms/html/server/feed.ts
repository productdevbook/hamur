import { withBase } from "hamur/app"
import { defineHandler, getRequestURL, useSiteConfig } from "hamur/server"
import { escapeHtml } from "../shared/html.ts"
import { listPosts } from "../shared/posts.ts"

export const feed = defineHandler({
  route: "/feed.xml",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const { origin } = new URL(useSiteConfig(event).url || getRequestURL(event))
    const items = (await listPosts()).map(({ title, description, path, date }) => {
      const url = escapeHtml(origin + withBase(path, import.meta.env.BASE_URL))
      const at = new Date(date)
      // Date reads February 30 as March 2
      const isDay = !Number.isNaN(at.getTime()) && at.toISOString().startsWith(date)
      const published = isDay ? "<pubDate>" + at.toUTCString() + "</pubDate>" : ""
      return (
        "<item><title>" +
        escapeHtml(title) +
        "</title><link>" +
        url +
        "</link><guid>" +
        url +
        "</guid><description>" +
        escapeHtml(description) +
        "</description>" +
        published +
        "</item>"
      )
    })
    const body =
      '<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>{{name}}</title><link>' +
      escapeHtml(origin + withBase("/", import.meta.env.BASE_URL)) +
      "</link><description>Posts of {{name}}</description>" +
      items.join("") +
      "</channel></rss>"
    return new Response(body, { headers: { "content-type": "application/rss+xml; charset=utf-8" } })
  },
})
