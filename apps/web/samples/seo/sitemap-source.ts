import type { SitemapEntry } from "@hamur/seo"
import { defineHandler } from "hamur/server"

interface Post {
  slug: string
  updatedAt: string
}

async function listPosts(): Promise<Post[]> {
  return [{ slug: "hello", updatedAt: "2026-03-07" }]
}

export const postEntries = defineHandler({
  route: "/_sitemap/posts",
  method: "GET",
  async handler() {
    const posts = await listPosts()
    return posts.map((post): SitemapEntry => ({
      loc: `/blog/${post.slug}`,
      lastmod: post.updatedAt,
      changefreq: "weekly",
    }))
  },
})
