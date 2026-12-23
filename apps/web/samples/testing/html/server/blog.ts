import { defineHandler, std } from "hamur/server"

export const getArticle = defineHandler({
  method: "GET",
  input: std.object({ slug: std.string() }),
  handler: ({ slug }) => ({ title: `Post ${slug}`, readAt: new Date().toISOString() }),
})
