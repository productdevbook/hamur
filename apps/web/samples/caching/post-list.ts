import { defineHandler, revalidateTag } from "hamur/server"

const posts = ["First post"]

export const listPosts = defineHandler({
  method: "GET",
  cache: { maxAge: 3600, tags: ["posts"] },
  handler: () => posts,
})

export const addPost = defineHandler({
  async handler({ title }: { title: string }) {
    posts.push(title)
    await revalidateTag("posts")
  },
})
