import { createError, defineHandler, getQuery } from "hamur/server"
import type { HamurEvent } from "hamur/server"

interface Env {
  AI: { run(model: string, inputs: { prompt: string; max_tokens?: number }): Promise<{ response?: string }> }
}

const bindings = (event: HamurEvent): Env => {
  const env = event.runtime.env as unknown as Partial<Env> | undefined
  if (!env?.AI) throw createError({ status: 501, message: "The AI binding is not configured" })
  return env as Env
}

export const summarize = defineHandler({
  route: "/api/summarize",
  method: "GET",
  async handler(_, { event }) {
    const { AI } = bindings(event)
    const text = String(getQuery(event).text ?? "")
    const { response } = await AI.run("@cf/meta/llama-3.1-8b-instruct", {
      prompt: `Summarize in one sentence: ${text}`,
      max_tokens: 100,
    })
    return { summary: response ?? "" }
  },
})
