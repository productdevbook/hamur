// app/pages/posts/[id].tsx
import { defineTool } from "hamur/app"

export const tools = [
  defineTool<{ length: "short" | "long" }>({
    name: "summarize-post",
    description: "Summarize the post on screen",
    inputSchema: { type: "object", properties: { length: { enum: ["short", "long"] } }, required: ["length"] },
    execute: ({ length }) => `A ${length} summary`,
  }),
]
