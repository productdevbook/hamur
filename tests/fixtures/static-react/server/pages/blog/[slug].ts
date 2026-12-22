import { defineHandler, std } from "hamur/server"

export const loadBlogSlug = defineHandler({
  method: "GET",
  input: std.object({ slug: std.string() }),
  handler({ slug }) {
    return { title: `Post ${slug}` }
  },
})
