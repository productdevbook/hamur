import { defineTool } from "hamur/app"

export default defineTool<{ query: string }>({
  description: "Search the posts by a word in the title",
  annotations: { readOnlyHint: true },
  inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  execute: ({ query }) => `Posts about ${query}`,
})
