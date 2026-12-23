import { expect, test } from "bun:test"
import { reconnect } from "./fetch.ts"

const reset = new TypeError("fetch failed", { cause: { code: "ECONNRESET" } })

test("a lost connection gets one retry for a replayable storage request", async () => {
  for (const method of ["GET", "HEAD", "PUT", "DELETE"]) {
    let calls = 0
    const body = method === "PUT" ? new Uint8Array([1, 2]) : undefined
    await expect(
      reconnect({ method, body }, async () => {
        calls++
        throw reset
      }),
    ).rejects.toBe(reset)
    expect(calls).toBe(2)
  }
})

test("no replay of POSTs, streams, timeouts, aborts, other fetch errors or HTTP responses", async () => {
  for (const [init, error] of [
    [{ method: "POST" }, reset],
    [{ method: "PUT", body: new ReadableStream() }, reset],
    [{ signal: AbortSignal.abort() }, reset],
    [{}, new DOMException("timeout", "TimeoutError")],
    [{}, new TypeError("fetch failed", { cause: { code: "UND_ERR_HEADERS_TIMEOUT" } })],
    [{}, new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } })],
  ] as const) {
    let calls = 0
    await expect(
      reconnect(init, async () => {
        calls++
        throw error
      }),
    ).rejects.toBe(error)
    expect(calls).toBe(1)
  }
  let answers = 0
  const response = await reconnect({}, async () => {
    answers++
    return new Response(null, { status: 503 })
  })
  expect(response.status).toBe(503)
  expect(answers).toBe(1)
})
