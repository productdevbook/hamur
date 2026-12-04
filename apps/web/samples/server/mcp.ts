import { createError, defineHandler, defineMiddleware, useRuntimeConfig } from "hamur/server"
import { deletePost, getPost, reviewPost, searchPosts } from "./mcp-posts.ts"

const requireToken = defineMiddleware(({ event, next }) => {
  const token = useRuntimeConfig(event).mcpToken as string | undefined
  if (!token || event.request.headers.get("authorization") !== `Bearer ${token}`) throw createError({ status: 401 })
  return next()
})

export const mcp = defineHandler({
  route: "/mcp",
  middleware: [requireToken],
  mcp: {
    instructions: "Tools for the blog's posts.",
    tools: { searchPosts, deletePost: { handler: deletePost, annotations: { destructiveHint: true } } },
    resources: { post: { uriTemplate: "posts://{id}", mimeType: "application/json", handler: getPost } },
    prompts: { review: reviewPost },
    resourceMetadata: { authorizationServers: ["https://auth.example.com"] },
  },
})
