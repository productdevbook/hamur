import { defineHandler } from "hamur/server"

export const loadBlogSlug = defineHandler({
  method: "GET",
  handler({ slug }: { slug: string }) {
    return { title: `Loaded ${slug}`, at: Date.now() }
  },
})
