import { expect, test } from "bun:test"
import type { IncomingMessage } from "node:http"
import { Readable } from "node:stream"
import edgeone from "./edgeone.ts"
import { platformCalls } from "./lambda-shared.ts"
import stormkit from "./stormkit.ts"

test("settle drains work registered during a wait before flushing", async () => {
  const log: string[] = []
  const first = Promise.withResolvers<void>()
  const call = platformCalls(
    {
      async fetch(_, platform) {
        platform!.waitUntil!(
          first.promise.then(() => {
            platform!.waitUntil!(Bun.sleep(0).then(() => log.push("nested")))
          }),
        )
        return new Response()
      },
      async flush() {
        log.push("flush")
      },
    },
    new Request("https://example.org"),
    undefined,
  )
  await call.response
  const done = call.settle()
  first.resolve()
  await done
  expect(log).toEqual(["nested", "flush"])
})

test("a failed answer still flushes and keeps its error if flushing fails", async () => {
  const failure = new Error("answer")
  let flushed = false
  const { handler } = stormkit({
    async fetch() {
      throw failure
    },
    async flush() {
      flushed = true
      throw new Error("flush")
    },
  })
  await expect(handler({})).rejects.toBe(failure)
  expect(flushed).toBe(true)
})

function incoming() {
  return Object.assign(Readable.from([Buffer.from("ab")]), {
    method: "POST",
    headers: {},
    rawHeaders: [],
    socket: {},
  }) as unknown as IncomingMessage
}

test("EdgeOne sends the size error before work finishes and flushes before the stream ends", async () => {
  const work = Promise.withResolvers<void>()
  let flushed = false
  const { handler } = edgeone(
    {
      async fetch(request, platform) {
        platform!.waitUntil!(work.promise)
        return new Response(await request.text())
      },
      async flush() {
        flushed = true
      },
    },
    { maxRequestBodySize: 1 },
  )
  const response = await handler(incoming())
  expect(response.status).toBe(413)
  const reader = response.body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toBe("Payload Too Large")
  expect(flushed).toBe(false)
  work.resolve()
  expect((await reader.read()).done).toBe(true)
  expect(flushed).toBe(true)
})

test("EdgeOne flushes even when cancelling the response rejects", async () => {
  let flushed = false
  const failure = new Error("cancel")
  const { handler } = edgeone({
    async fetch() {
      return new Response(
        new ReadableStream<Uint8Array>({
          cancel() {
            throw failure
          },
        }),
      )
    },
    async flush() {
      flushed = true
    },
  })
  const response = await handler(incoming())
  await expect(response.body!.cancel()).rejects.toBe(failure)
  expect(flushed).toBe(true)
})
