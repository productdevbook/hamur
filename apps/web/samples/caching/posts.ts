import { cacheTag, defineHandler, noStore } from "hamur/server"

interface Post {
  slug: string
  title: string
  author: string
  draft: boolean
}

declare const db: {
  posts: { list(): Promise<Post[]>; get(slug: string): Promise<Post> }
}

export const listPosts = defineHandler({
  route: "/api/posts",
  method: "GET",
  cache: { maxAge: 3600, tags: ["posts"] },
  handler: () => db.posts.list(),
})

export const getPost = defineHandler({
  route: "/api/post",
  method: "GET",
  cache: { maxAge: 3600 },
  async handler(input: { slug: string }, { event }) {
    await cacheTag(event, "posts")
    const post = await db.posts.get(input.slug)
    await cacheTag(event, `author:${post.author}`)
    if (post.draft) noStore(event)
    return post
  },
})
