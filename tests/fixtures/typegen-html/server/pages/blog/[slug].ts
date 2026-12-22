import { defineHandler, setHeader, std } from "hamur/server"

export const loadBlogSlug = defineHandler({
  method: "GET",
  input: std.object({ slug: std.string() }),
  handler({ slug }, { event }) {
    setHeader(event, "x-words", "3")
    return { slug, words: 3 }
  },
})
