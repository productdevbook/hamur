import { afterEach, describe, expect, test } from "bun:test"
import { DiagnosticError } from "./diagnostic-link.ts"
import { createFetchLoop, withStream } from "./fetch.ts"

const real = globalThis.fetch
afterEach(() => {
  globalThis.fetch = real
})

function answers(chunks: number[], headers: HeadersInit = {}, init: ResponseInit = {}) {
  const state = { pulled: 0, cancelled: false }
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const size = chunks[state.pulled++]
      if (size === undefined) controller.close()
      else controller.enqueue(new Uint8Array(size).fill(97))
    },
    cancel() {
      state.cancelled = true
    },
  })
  globalThis.fetch = (async () => new Response(body, { headers, ...init })) as unknown as typeof fetch
  return state
}

const failure = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => undefined,
    (error) => error,
  )

describe("$fetch maxBytes", () => {
  const $fetch = createFetchLoop()

  test("a Content-Length above the cap throws before a byte is read and cancels the body", async () => {
    const state = answers([100], { "content-length": "100" })
    const error = await failure($fetch("/x", { maxBytes: 10 }))
    expect(error).toBeInstanceOf(DiagnosticError)
    expect((error as DiagnosticError).code).toBe("HAMUR_E3076")
    expect((error as Error).message).toContain("GET /x: Content-Length 100 is over maxBytes (10 bytes)")
    expect(state.pulled).toBeLessThanOrEqual(1)
    expect(state.cancelled).toBe(true)
  })

  test("a body that passes the cap while it is read throws and stops the source", async () => {
    const state = answers([5, 5, 5, 5, 5, 5, 5, 5])
    const error = await failure($fetch("/x", { maxBytes: 12 }))
    expect((error as DiagnosticError).code).toBe("HAMUR_E3076")
    expect((error as Error).message).toContain("GET /x: the response is over maxBytes (12 bytes)")
    expect(state.pulled).toBeLessThan(8)
    expect(state.cancelled).toBe(true)
  })

  test.each(["json", "text", "blob", "arrayBuffer"] as const)("responseType %s fails over the cap", async (type) => {
    answers([4, 4, 4], { "content-type": "application/json" })
    const error = await failure($fetch("/x", { maxBytes: 8, responseType: type }))
    expect((error as DiagnosticError).code).toBe("HAMUR_E3076")
  })

  test("responseType stream errors when the cap is passed, after the bytes within it", async () => {
    answers([4, 4, 4])
    const stream = (await $fetch("/x", { maxBytes: 8, responseType: "stream" })) as ReadableStream<Uint8Array>
    const reader = stream.getReader()
    expect((await reader.read()).value?.byteLength).toBe(4)
    expect((await reader.read()).value?.byteLength).toBe(4)
    expect(((await failure(reader.read())) as DiagnosticError).code).toBe("HAMUR_E3076")
  })

  test("a body of exactly the cap, and a call without maxBytes, are read whole", async () => {
    answers([4, 4], { "content-type": "text/plain", "content-length": "8" })
    expect(await $fetch("/x", { maxBytes: 8 })).toBe("aaaaaaaa")
    answers([4, 4, 4], { "content-type": "text/plain" })
    expect(await $fetch("/x")).toBe("aaaaaaaaaaaa")
  })

  test("a compressed body is counted as it is read, not by its Content-Length", async () => {
    answers([4, 4], { "content-type": "text/plain", "content-length": "99", "content-encoding": "gzip" })
    expect(await $fetch("/x", { maxBytes: 8 })).toBe("aaaaaaaa")
  })

  test("the body of an error status is limited too", async () => {
    answers([4, 4, 4], { "content-type": "text/plain" }, { status: 500 })
    const error = await failure($fetch("/x", { maxBytes: 8, retry: 0 }))
    expect((error as DiagnosticError).code).toBe("HAMUR_E3076")
  })

  test("a HEAD call and a 204 answer have no body to limit", async () => {
    globalThis.fetch = (async () =>
      new Response(null, { status: 204, headers: { "content-length": "100" } })) as unknown as typeof fetch
    expect(await $fetch("/x", { maxBytes: 0 })).toBeUndefined()
    expect(await $fetch("/x", { method: "HEAD", maxBytes: 0 })).toBeUndefined()
  })
})

describe("$fetch.stream loads its reader at the first next()", () => {
  test("a load that rejects makes the first next() reject with its error and sends no request", async () => {
    let sent = 0
    globalThis.fetch = (async () => (sent++, new Response(null, { status: 204 }))) as unknown as typeof fetch
    const failed = new Error("Failed to fetch dynamically imported module")
    const client = withStream(createFetchLoop(), () => Promise.reject(failed))
    const iterator = client.stream("/events")[Symbol.asyncIterator]()
    expect(await failure(iterator.next())).toBe(failed)
    expect(sent).toBe(0)
  })

  test("the load runs once the generator is first read, not when stream is called", async () => {
    let loads = 0
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as unknown as typeof fetch
    const client = withStream(createFetchLoop(), () => (loads++, import("./fetch-stream.ts")))
    const events = client.stream("/events")
    expect(loads).toBe(0)
    expect(await events[Symbol.asyncIterator]().next()).toEqual({ done: true, value: undefined })
    expect(loads).toBe(1)
  })

  test("a client made with create reads through the load of the client it is built on", async () => {
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as unknown as typeof fetch
    const failed = new Error("Importing a module script failed")
    const base = withStream(createFetchLoop(), () => Promise.reject(failed))
    const derived = base.create({ baseURL: "/api" }, { fetch: base })
    expect(await failure(derived.stream("/events")[Symbol.asyncIterator]().next())).toBe(failed)
  })
})
