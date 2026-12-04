import { createError, defineHandler, getQuery } from "hamur/server"
import type { HamurEvent } from "hamur/server"

interface Env {
  AI: { run(model: string, inputs: { text: string[] }): Promise<{ data: number[][] }> }
  VECTORIZE: {
    query(
      vector: number[],
      options?: { topK?: number; returnMetadata?: "none" | "indexed" | "all" },
    ): Promise<{ matches: Array<{ id: string; score: number; metadata?: Record<string, unknown> }>; count: number }>
  }
}

const bindings = (event: HamurEvent): Env => {
  const env = event.runtime.env as unknown as Partial<Env> | undefined
  if (!env?.AI || !env.VECTORIZE)
    throw createError({ status: 501, message: "The AI and VECTORIZE bindings are not configured" })
  return env as Env
}

export const search = defineHandler({
  route: "/api/search",
  method: "GET",
  async handler(_, { event }) {
    const { AI, VECTORIZE } = bindings(event)
    const q = String(getQuery(event).q ?? "")
    const { data } = await AI.run("@cf/baai/bge-base-en-v1.5", { text: [q] })
    const { matches } = await VECTORIZE.query(data[0]!, { topK: 3, returnMetadata: "all" })
    return matches.map((match) => ({ id: match.id, score: match.score, title: String(match.metadata?.title ?? "") }))
  },
})
