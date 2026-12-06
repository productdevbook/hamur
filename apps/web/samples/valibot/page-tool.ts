import { defineTool } from "hamur/app"
import { toStandardJsonSchema } from "@valibot/to-json-schema"
import * as v from "valibot"

export const tools = [
  defineTool({
    name: "summarize-post",
    description: "Summarize the post on screen",
    inputSchema: toStandardJsonSchema(v.object({ length: v.picklist(["short", "long"]) })),
    execute: ({ length }) => `A ${length} summary`,
  }),
]
