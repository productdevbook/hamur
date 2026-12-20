import { defineHandler } from "hamur/server"

export const getPost = defineHandler({
  method: "GET",
  handler: ({ slug }: { slug: string }) => ({
    title: `Post ${slug}`,
    loadedAt: new Date().toISOString(),
  }),
})
