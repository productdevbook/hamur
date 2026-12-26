import { describe, expect, spyOn, test } from "bun:test"
import { isHamurError } from "../app/error.ts"
import { createFetch } from "./fetch.ts"
import { FetchError, type ServerSentEvent } from "../shared/fetch.ts"

const encoder = new TextEncoder()

function body(
  chunks: string[],
  end: "close" | "error" | "hang" = "close",
  onCancel?: () => void,
): ReadableStream<Uint8Array<ArrayBuffer>> {
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      if (end === "close") controller.close()
    },
    // An error in start would drop the queued chunks, so the cut comes once they were read.
    pull:
      end === "error"
        ? async (controller) => (await Bun.sleep(10), controller.error(new TypeError("network")))
        : undefined,
    cancel: () => onCancel?.(),
  })
}

const sse = (stream: ReadableStream<Uint8Array<ArrayBuffer>>) =>
  new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8" } })

function client(answer: (request: Request, index: number) => Response | Promise<Response>) {
  const requests: Request[] = []
  const $fetch = createFetch({ local: () => async (request) => answer(request, requests.push(request) - 1) })
  return { $fetch, requests }
}

async function collect(events: AsyncIterable<ServerSentEvent>): Promise<ServerSentEvent[]> {
  const seen: ServerSentEvent[] = []
  for await (const event of events) seen.push(event)
  return seen
}

describe("$fetch.stream", () => {
  test("events arrive in order as { data, text, event, id }, until event: end; the request asks for text/event-stream", async () => {
    const { $fetch, requests } = client(() =>
      sse(
        body([
          'id: 1\ndata: {"n":1}\n\n: ping\n\nevent: note\ndata: plain\n\n',
          "event: end\ndata:\n\n",
          "data: after\n\n",
        ]),
      ),
    )
    expect(await collect($fetch.stream("/api/ticks"))).toEqual([
      { data: { n: 1 }, text: '{"n":1}', event: "message", id: "1" },
      { data: "plain", text: "plain", event: "note", id: "1" },
    ])
    expect(requests.map((request) => request.headers.get("accept"))).toEqual(["text/event-stream"])
  })

  test("a body that ends without event: end reconnects after retry with Last-Event-ID", async () => {
    const { $fetch, requests } = client((_, index) =>
      index === 0
        ? sse(body(["retry: 5\nid: 1\ndata: a\n\n"]))
        : sse(body(["id: 2\ndata: b\n\nevent: end\ndata:\n\n"])),
    )
    expect((await collect($fetch.stream("/api/ticks"))).map(({ data, id }) => [data, id])).toEqual([
      ["a", "1"],
      ["b", "2"],
    ])
    expect(requests.map((request) => request.headers.get("last-event-id"))).toEqual([null, "1"])
  })

  test("a network error after the first byte reconnects; the partial event is dropped", async () => {
    const { $fetch, requests } = client((_, index) =>
      index === 0
        ? sse(body(["retry: 1\nid: 5\ndata: a\n\ndata: cut"], "error"))
        : sse(body(["data: b\n\nevent: end\ndata:\n\n"])),
    )
    expect((await collect($fetch.stream("/api/ticks"))).map(({ text }) => text)).toEqual(["a", "b"])
    expect(requests.map((request) => request.headers.get("last-event-id"))).toEqual([null, "5"])
  })

  test("a server that goes away and refuses once is reconnected to, after a wait of at least 1000 ms, with Last-Event-ID", async () => {
    const { $fetch, requests } = client((_, index) => {
      if (index === 0) return sse(body(["retry: 0\nid: 1\ndata: a\n\n"]))
      if (index === 1) return Promise.reject(new TypeError("connection refused"))
      return sse(body(["id: 2\ndata: b\n\nevent: end\ndata:\n\n"]))
    })
    const waits: number[] = []
    const realSetTimeout = globalThis.setTimeout
    const timers = spyOn(globalThis, "setTimeout").mockImplementation(((handler: () => void, ms?: number) => {
      waits.push(ms ?? 0)
      return realSetTimeout(handler, 0)
    }) as unknown as typeof setTimeout)
    let seen: string[]
    try {
      seen = (await collect($fetch.stream("/api/ticks", { retry: 0 }))).map(({ text }) => text)
    } finally {
      timers.mockRestore()
    }
    expect(seen).toEqual(["a", "b"])
    expect(waits).toContain(1000)
    expect(requests.map((request) => request.headers.get("last-event-id"))).toEqual([null, "1", "1"])
  })

  test("a byte limit reached after a complete event stops the stream", async () => {
    const { $fetch, requests } = client((_, index) =>
      index ? new Response(null, { status: 204 }) : sse(body(["retry: 0\ndata: a\n\n", "x".repeat(32)])),
    )
    await expect(collect($fetch.stream("/feed", { maxBytes: 32 }))).rejects.toThrow("HAMUR_E3076")
    expect(requests).toHaveLength(1)
  })

  test("a declared length over the limit stops a reconnect", async () => {
    const { $fetch, requests } = client((_, index) => {
      if (!index) return sse(body(["retry: 0\ndata: a\n\n"]))
      if (index > 1) return new Response(null, { status: 204 })
      const response = sse(body(["x".repeat(33)]))
      response.headers.set("content-length", "33")
      return response
    })
    await expect(collect($fetch.stream("/feed", { maxBytes: 32 }))).rejects.toThrow("HAMUR_E3076")
    expect(requests).toHaveLength(2)
  })

  test("an empty id clears the initial cursor from call headers and client defaults", async () => {
    for (const inherited of [false, true]) {
      const { $fetch, requests } = client((_, index) =>
        index ? new Response(null, { status: 204 }) : sse(body(["retry: 0\ndata: a\n\nid:\ndata: b\n\n"])),
      )
      const options = { headers: { "Last-Event-ID": "41" } }
      const events = inherited ? $fetch.create(options).stream("/feed") : $fetch.stream("/feed", options)
      expect((await collect(events)).map(({ id }) => id)).toEqual(["41", undefined])
      expect(requests.map((request) => request.headers.get("last-event-id"))).toEqual(["41", null])
    }
  })

  test("a refused first connection throws", async () => {
    const { $fetch, requests } = client(() => Promise.reject(new TypeError("connection refused")))
    await expect(collect($fetch.stream("/api/ticks", { retry: 0 }))).rejects.toThrow("connection refused")
    expect(requests.length).toBe(1)
  })

  test("without retry the reconnect waits the default 3000 ms", async () => {
    const controller = new AbortController()
    const { $fetch, requests } = client(() => sse(body(["data: a\n\n"])))
    const seen: string[] = []
    const reading = (async () => {
      for await (const event of $fetch.stream("/api/ticks", { signal: controller.signal })) seen.push(event.text)
    })()
    await Bun.sleep(100)
    controller.abort(new Error("stop"))
    await expect(reading).rejects.toThrow("stop")
    expect([seen, requests.length]).toEqual([["a"], 1])
  })

  test("break cancels the body and does not reconnect", async () => {
    let cancelled = 0
    const { $fetch, requests } = client(() => sse(body(["data: a\n\ndata: b\n\n"], "hang", () => void cancelled++)))
    for await (const event of $fetch.stream("/api/ticks")) {
      expect(event.text).toBe("a")
      break
    }
    await Bun.sleep(10)
    expect([cancelled, requests.length]).toEqual([1, 1])
    expect(requests[0]!.signal.aborted).toBe(true)
  })

  test("options.signal rejects the pending step with its reason and cancels the body", async () => {
    let cancelled = 0
    const controller = new AbortController()
    const { $fetch } = client(() => sse(body(["data: a\n\n"], "hang", () => void cancelled++)))
    const iterator = $fetch.stream("/api/ticks", { signal: controller.signal })[Symbol.asyncIterator]()
    expect((await iterator.next()).value?.text).toBe("a")
    const pending = iterator.next()
    const reason = new Error("stop")
    controller.abort(reason)
    await expect(pending).rejects.toBe(reason)
    await Bun.sleep(10)
    expect(cancelled).toBe(1)
  })

  test("event: error throws the error it carries", async () => {
    const { $fetch } = client(() =>
      sse(body(['data: 1\n\nevent: error\ndata: {"status":409,"message":"Taken","data":{"field":"name"}}\n\n'])),
    )
    const seen: unknown[] = []
    let thrown: unknown
    try {
      for await (const event of $fetch.stream("/api/ticks")) seen.push(event.data)
    } catch (error) {
      thrown = error
    }
    expect(seen).toEqual([1])
    expect(isHamurError(thrown, 409)).toBe(true)
    expect([(thrown as Error).message, (thrown as { data: unknown }).data]).toEqual(["Taken", { field: "name" }])
  })

  test("an answer that is not text/event-stream throws a TypeError naming the URL and the type", async () => {
    const { $fetch } = client(() => Response.json({ ok: true }))
    await expect(collect($fetch.stream("/api/ticks"))).rejects.toThrow(
      new TypeError("$fetch.stream expected text/event-stream from /api/ticks, got application/json"),
    )
  })

  test("a status outside 2xx throws FetchError with the parsed body; 204 ends the loop", async () => {
    const { $fetch } = client(() => Response.json({ message: "nope" }, { status: 404 }))
    let thrown: unknown
    try {
      await collect($fetch.stream("/api/ticks"))
    } catch (error) {
      thrown = error
    }
    expect(thrown).toBeInstanceOf(FetchError)
    expect([(thrown as FetchError).status, (thrown as FetchError).data]).toEqual([404, { message: "nope" }])
    const empty = client(() => new Response(null, { status: 204 }))
    expect(await collect(empty.$fetch.stream("/api/ticks"))).toEqual([])
  })

  test("a reconnect answered with a status outside 2xx throws", async () => {
    const { $fetch } = client((_, index) =>
      index === 0 ? sse(body(["retry: 1\nid: 1\ndata: a\n\n"])) : Response.json({ message: "gone" }, { status: 410 }),
    )
    const seen: string[] = []
    let thrown: unknown
    try {
      for await (const event of $fetch.stream("/api/ticks")) seen.push(event.text)
    } catch (error) {
      thrown = error
    }
    expect(seen).toEqual(["a"])
    expect((thrown as FetchError).status).toBe(410)
  })

  test("a client made with create streams with its defaults", async () => {
    const { $fetch, requests } = client(() => sse(body(["event: end\ndata:\n\n"])))
    await collect($fetch.create({ headers: { "x-token": "t" } }).stream("/api/ticks"))
    expect(requests[0]!.headers.get("x-token")).toBe("t")
  })
})
