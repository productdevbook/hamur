import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { calledNoStore } from "./cache.ts"
import { endRun, sharedRequestContext, startRun, withEvent, withinPageRead, type RequestStore } from "./context.ts"
import { createEvent } from "./event.ts"
import { guardReadHeaders } from "./read-headers.ts"

test("sharing a response after the first read keeps the first event's header guard", () => {
  sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())
  const first = createEvent(new Request("https://example.test/first"))
  const second = createEvent(new Request("https://example.test/second"))
  withEvent(first, () => guardReadHeaders(first))
  const run = startRun(first, true)
  try {
    second.response = first.response
    withEvent(second, () => guardReadHeaders(second))
    withinPageRead(run, false, () => {
      first.response.headers.set("etag", "handler")
      first.response.headers.set("cache-control", "private")
    })
    expect(first.response.headers.get("etag")).toBeNull()
    expect(calledNoStore(first)).toBe(true)
    expect(calledNoStore(second)).toBe(false)
    withEvent(second, () => second.response.headers.set("etag", "document"))
    expect(first.response.headers.get("etag")).toBe("document")
  } finally {
    endRun(run)
  }
})

test("without a request store, a private write counts for both active pages sharing headers", () => {
  const first = createEvent(new Request("https://example.test/first"))
  const second = createEvent(new Request("https://example.test/second"))
  const a = startRun(first, true)
  const b = startRun(second, true)
  try {
    guardReadHeaders(first)
    second.response.headers = first.response.headers
    guardReadHeaders(second)
    first.response.headers.set("cache-control", "private")
    expect(calledNoStore(first)).toBe(true)
    expect(calledNoStore(second)).toBe(true)
  } finally {
    endRun(a)
    endRun(b)
  }
})
