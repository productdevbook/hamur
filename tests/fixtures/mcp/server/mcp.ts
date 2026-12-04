import { defineHandler, taint } from "hamur/server"
import { token } from "./deny.ts"
import { broken, chat, review } from "./prompts.ts"
import { about, getPost } from "./resources.ts"
import { listPosts, runQuery } from "./tools.ts"

export const mcp = defineHandler({
  route: "/mcp",
  middleware: [token],
  mcp: {
    instructions: "Tools for the fixture's posts.",
    tools: { runQuery: { handler: runQuery, annotations: { openWorldHint: false } }, listPosts },
    resources: {
      about: { uri: "fixture://about", handler: about },
      post: { uriTemplate: "posts://{id}", mimeType: "application/json", handler: getPost },
    },
    prompts: { review, chat, broken },
    resourceMetadata: { authorizationServers: ["https://auth.example.com"], scopesSupported: ["posts:read"] },
  },
})

const apiKey = { value: "sk-live-0123456789" }
taint(apiKey, "The API key")

const leak = defineHandler({
  meta: { description: "Returns a tainted value inside an object" },
  handler: () => ({ user: "ada", key: apiKey }),
})

export const leaky = defineHandler({ route: "/mcp-leak", mcp: { tools: { leak } } })
