import { defineSitemapSource } from "@hamur/seo/server"
import { cacheTag, useSiteConfig } from "hamur/server"

interface Post {
  slug: string
  updatedAt: string
}

async function listPosts(tenant: string): Promise<Post[]> {
  return [{ slug: `hello-from-${tenant}`, updatedAt: "2026-03-07" }]
}

export default defineSitemapSource(async (event) => {
  const { tenant } = useSiteConfig(event)
  await cacheTag(event, `posts:${tenant}`)
  const posts = await listPosts(tenant)
  return posts.map((post) => ({ loc: `/blog/${post.slug}`, lastmod: post.updatedAt }))
})
