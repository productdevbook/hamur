import { useComments } from "@hamur/cms/server"
import { queryCollection } from "@hamur/content/server"
import { defineHandler, std } from "hamur/server"

export const postComments = defineHandler({
  method: "GET",
  input: std.object({ slug: std.array(std.string()), cursor: std.optional(std.string()) }),
  cache: { maxAge: 3600 },
  handler: async ({ slug, cursor }, { event }) => {
    const post = await queryCollection(event, "posts")
      .where("path", "=", `/${slug.join("/")}`)
      .first()
    return post ? useComments(event, { collection: "posts", id: post.id }, { cursor }) : { count: 0, items: [] }
  },
})
