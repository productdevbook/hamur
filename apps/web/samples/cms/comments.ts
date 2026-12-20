import { useComments } from "@hamur/cms/server"
import { queryCollection } from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const postComments = defineHandler({
  route: "/api/post-comments",
  method: "GET",
  cache: { maxAge: 3600 },
  handler: async (_, { event }) => {
    const { searchParams } = event.url
    const post = await queryCollection(event, "posts")
      .where("path", "=", searchParams.get("path") ?? "")
      .first()
    return post
      ? useComments(event, { collection: "posts", id: post.id }, { cursor: searchParams.get("cursor") })
      : { count: 0, items: [] }
  },
})
