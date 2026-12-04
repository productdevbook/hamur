import { defineHandler, feed } from "hamur/server"

interface Post {
  slug: string
  title: string
  summary: string
  date: Date
}

async function listPosts(): Promise<Post[]> {
  return [{ slug: "hello", title: "Hello", summary: "First post", date: new Date("2026-03-07") }]
}

export const rss = defineHandler({
  route: "/feed.xml",
  method: "GET",
  raw: true,
  handler: feed(async () => ({
    title: "Example blog",
    items: (await listPosts()).map((post) => ({
      title: post.title,
      link: `/blog/${post.slug}`,
      published: post.date,
      description: post.summary,
    })),
  })),
})

export const atom = defineHandler({
  route: "/feed.atom",
  method: "GET",
  raw: true,
  handler: feed(async () => ({
    format: "atom",
    title: "Example blog",
    updated: new Date("2026-03-07"),
    items: [],
  })),
})
