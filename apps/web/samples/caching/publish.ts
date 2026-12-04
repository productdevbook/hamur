import { defineHandler, revalidatePath, revalidateTag } from "hamur/server"

declare const db: {
  posts: { publish(slug: string): Promise<{ author: string }> }
}

export const publishPost = defineHandler({
  async handler(input: { slug: string }) {
    const post = await db.posts.publish(input.slug)
    await revalidateTag(`author:${post.author}`)
    await revalidateTag("posts", { mode: "stale" })
    await revalidatePath(`/blog/${input.slug}`)
    await revalidatePath("/blog/[slug]", "page")
    await revalidatePath("/blog", "layout")
  },
})
