import { defineHandler } from "hamur/server"

export const loadBlogSlug = defineHandler({
  method: "GET",
  handler({ params }: { params: Record<string, string | string[]>; query: Record<string, string | string[]> }) {
    return { title: `Post ${params.slug}` }
  },
})
