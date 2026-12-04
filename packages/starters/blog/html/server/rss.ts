import { defineHandler } from "hamur/server"
import { listPosts } from "../shared/posts.ts"

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => "&#" + char.charCodeAt(0) + ";")

export const rss = defineHandler({
  route: "/rss.xml",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const origin = new URL(event.request.url).origin
    const items = (await listPosts()).map(
      (post) =>
        "<item><title>" +
        escape(post.title) +
        "</title><link>" +
        escape(origin + post.path) +
        "</link><guid>" +
        escape(origin + post.path) +
        "</guid><description>" +
        escape(post.description) +
        "</description><pubDate>" +
        new Date(post.date).toUTCString() +
        "</pubDate></item>",
    )
    const feed =
      '<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>{{name}}</title><link>' +
      escape(origin + "/") +
      "</link><description>Posts of {{name}}</description>" +
      items.join("") +
      "</channel></rss>"
    return new Response(feed, { headers: { "content-type": "application/rss+xml; charset=utf-8" } })
  },
})
