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
      const url = escapeHtml(origin + path)
      const at = new Date(date)
      const published = Number.isNaN(at.getTime()) ? "" : "<pubDate>" + at.toUTCString() + "</pubDate>"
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
      escapeHtml(origin + "/") +
      "</link><description>Posts of {{name}}</description>" +
      items.join("") +
      "</channel></rss>"
    return new Response(body, { headers: { "content-type": "application/rss+xml; charset=utf-8" } })
  },
})
