import { defineHandler, setHeader } from "hamur/server"

export const loadBlogSlug = defineHandler({
  method: "GET",
  handler(
    { params }: { params: Record<string, string | string[]>; query: Record<string, string | string[]> },
    { event },
  ) {
    setHeader(event, "x-words", "3")
    return { slug: String(params.slug), words: 3 }
  },
})
