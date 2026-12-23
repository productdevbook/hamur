import { consoleToStderr } from "../log/index.ts"
import { lazyRan } from "../runtime/lazy-styles.ts"
import { settlePrerenderRuns } from "../shared/prerender.ts"
import {
  answer,
  loadServer,
  recordedCalls,
  type PrerenderFetch,
  type WorkerMessage,
  type WorkerReply,
} from "./prerender-server.ts"

declare var self: Worker

let serverFetch: PrerenderFetch | undefined
let base = ""

async function reply(message: WorkerMessage): Promise<unknown> {
  switch (message.type) {
    case "start":
      if (message.consoleToStderr) consoleToStderr()
      ;(globalThis as Record<string, unknown>)[message.flag] = true
      serverFetch = await loadServer(message.entry)
      base = message.entry.base
      return undefined
    case "ask":
      return answer(serverFetch!, base, message.ask)
    case "calls":
      return [...recordedCalls()]
    case "settle":
      return settlePrerenderRuns()
    case "lazy":
      return [...lazyRan()]
  }
}

self.addEventListener("message", (event: MessageEvent<WorkerMessage>) => {
  const { id } = event.data
  reply(event.data).then(
    (value) => {
      const body = (value as { body?: unknown } | undefined)?.body
      self.postMessage(
        { id, value } satisfies WorkerReply,
        body instanceof Uint8Array ? [body.buffer as ArrayBuffer] : [],
      )
    },
    (error: unknown) => {
      const { name, message } = error instanceof Error ? error : { name: "Error", message: String(error) }
      self.postMessage({ id, error: { name, message } } satisfies WorkerReply)
    },
  )
})
