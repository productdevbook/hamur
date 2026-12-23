import { defineHandler } from "hamur/server"
import { deletePost, getPost, reviewPost, searchPosts } from "./mcp-posts.ts"
import { requireToken } from "./mcp-token.ts"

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
