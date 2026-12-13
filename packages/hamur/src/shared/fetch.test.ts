import { afterEach, describe, expect, test } from "bun:test"
import { DiagnosticError } from "./diagnostic-link.ts"
import { createFetchLoop } from "./fetch.ts"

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
