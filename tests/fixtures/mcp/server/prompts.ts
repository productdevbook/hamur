import { defineHandler, type McpPromptMessage } from "hamur/server"
import { schema } from "./schema.ts"

const reviewInput = schema<{ id: string; tone?: string }>(
  {
    type: "object",
    properties: { id: { type: "string", description: "The post id" }, tone: { type: "string" } },
    required: ["id"],
  },
  (value) => {
    const { id, tone } = (value ?? {}) as { id?: unknown; tone?: unknown }
    if (typeof id !== "string") return { issues: [{ message: "Required", path: ["id"] }] }
    if (tone !== undefined && typeof tone !== "string")
      return { issues: [{ message: "Expected a string", path: ["tone"] }] }
    return { value: { id, ...(tone !== undefined ? { tone } : {}) } }
  },
)

export const review = defineHandler({
  meta: { summary: "Review", description: "Ask for a review of a draft" },
  input: reviewInput,
  handler: ({ id, tone }) => "Review post " + id + (tone ? " in a " + tone + " tone" : "") + ".",
})

export const chat = defineHandler({
  meta: { description: "Starts a conversation" },
  handler: (): McpPromptMessage[] => [
    { role: "user", content: "Hello" },
    { role: "assistant", content: { type: "text", text: "Hi, which post?" } },
  ],
})

export const broken = defineHandler({
  meta: { description: "Returns a number" },
  handler: () => 42 as unknown as string,
})
