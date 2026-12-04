import { defineTool } from "hamur/app"

export default defineTool<{ query: string }>({
  title: "Search posts",
  description: "Searches the posts of the site by a text query",
  inputSchema: {
    type: "object",
    properties: { query: { type: "string", description: "Words to look for" } },
    required: ["query"],
  },
  execute: ({ query }) => ({ query, posts: [] }),
})
