import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { Server } from "node:http"
import { freePort } from "../../../../tests/utils/app.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import type { HamurEvent } from "../server/event.ts"
import { publish, subscribe } from "../server/websocket.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { bunServe } from "./bun-sockets.ts"
import { listenNode, nodeListener } from "./node.ts"

const ID = "0123456789c20350"

const docEvents = defineHandler({
  live: true,
  async *handler(input: { topic: string }, { signal }) {
    const messages = subscribe(input.topic, { signal })
    yield "ready"
    for await (const message of messages) yield message
  },
})

function app() {
  return createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverFunctions: new Map([
      [
        ID,
        { name: "docs.docEvents", label: "docs.ts#docEvents", method: docEvents.method, load: async () => docEvents },
      ],
    ]),
    serverRoutes: rawRoutes([
      {
        name: "say",
        path: "/say",
        handler: async () => ({
          default: async (event: HamurEvent) => {
            const query = event.url.searchParams
            await publish(query.get("t")!, JSON.parse(query.get("m")!))
            return "sent"
          },
        }),
      },
    ]),
    server: { logLevel: "silent" },
  })
}

/** The live handler's event stream for `topic`: `next()` resolves with the next value it yields. */
async function listen(origin: string, topic: string) {
  const stop = new AbortController()
  const response = await fetch(`${origin}/_hamur/fn/${ID}?input=${encodeURIComponent(stringify({ topic }, "input"))}`, {
    signal: stop.signal,
  })
  expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  const next = async (): Promise<unknown> => {
    for (;;) {
      const end = buffer.indexOf("\n\n")
      if (end >= 0) {
        const frame = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        const data = frame.split("\n").find((line) => line.startsWith("data: "))
        if (data !== undefined) return parse(data.slice(6))
        continue
      }
      const { done, value } = await reader.read()
      if (done) throw new Error(`the stream of ${topic} ended`)
      buffer += decoder.decode(value, { stream: true })
    }
  }
  return { next, stop: () => stop.abort() }
}

const say = (origin: string, topic: string, message: unknown) =>
  fetch(`${origin}/say?t=${encodeURIComponent(topic)}&m=${encodeURIComponent(JSON.stringify(message))}`).then(
    (response) => response.text(),
  )

for (const runtime of ["bun", "node"] as const) {
  describe(`a live handler on ${runtime} yields what another request publishes`, () => {
    const handler = app()
    let origin = ""
    let stopServer: () => Promise<void> = async () => {}

    beforeAll(async () => {
      if (runtime === "bun") {
        const server = Bun.serve({ port: 0, hostname: "127.0.0.1", ...bunServe(handler, { maxPayloadLength: 1024 }) })
        origin = `http://127.0.0.1:${server.port}`
        stopServer = () => server.stop(true)
        return
      }
      const port = freePort()
      const server: Server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
      await new Promise((resolve) => server.once("listening", resolve))
      origin = `http://127.0.0.1:${port}`
      stopServer = () => new Promise<void>((resolve) => server.close(() => resolve()))
    })

    afterAll(async () => {
      await stopServer()
      await handler.close()
    })

    test("two readers of one topic each get the value, the text and the next value in order; another topic's reader gets none", async () => {
      const topic = `doc:${runtime}`
      const [first, second, other] = await Promise.all([
        listen(origin, topic),
        listen(origin, topic),
        listen(origin, `${topic}:other`),
      ])
      try {
        for (const live of [first, second, other]) expect(await live.next()).toBe("ready")
        expect(await say(origin, topic, { kind: "renamed", title: "B" })).toBe("sent")
        expect(await say(origin, topic, "plain")).toBe("sent")
        expect(await say(origin, `${topic}:other`, 2)).toBe("sent")
        for (const live of [first, second]) {
          expect(await live.next()).toEqual({ kind: "renamed", title: "B" })
          expect(await live.next()).toBe("plain")
        }
        expect(await other.next()).toBe(2)
      } finally {
        for (const live of [first, second, other]) live.stop()
      }
    })
  })
}
