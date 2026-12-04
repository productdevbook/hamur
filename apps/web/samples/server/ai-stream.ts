import { createError, createEventStream, defineHandler, getQuery } from "hamur/server"
import type { HamurEvent } from "hamur/server"

interface Env {
  AI: {
    run(
      model: string,
      inputs: { messages: Array<{ role: "system" | "user"; content: string }>; stream: true },
    ): Promise<ReadableStream<Uint8Array>>
  }
}

const bindings = (event: HamurEvent): Env => {
  const env = event.runtime.env as unknown as Partial<Env> | undefined
  if (!env?.AI) throw createError({ status: 501, message: "The AI binding is not configured" })
  return env as Env
}

async function* tokens(body: ReadableStream<Uint8Array>, signal: AbortSignal): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let pending = ""
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read()
      if (done) return
      pending += decoder.decode(value, { stream: true })
      const lines = pending.split("\n")
      pending = lines.pop() ?? ""
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue
        const data = line.slice(6).trim()
        if (data === "[DONE]") return
        const { response } = JSON.parse(data) as { response?: string }
        if (response) yield response
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export const answer = defineHandler({
  route: "/api/answer",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const { AI } = bindings(event)
    const question = String(getQuery(event).q ?? "")
    const body = await AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: "Answer in two sentences." },
        { role: "user", content: question },
      ],
      stream: true,
    })
    return createEventStream(event, async function* (signal) {
      for await (const token of tokens(body, signal)) yield { data: token, event: "token" }
    })
  },
})
