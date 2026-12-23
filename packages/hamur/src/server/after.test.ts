import { diagnostic } from "../shared/diagnostic-link.ts"
import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"
import { after, closeAfterTasks, endRequest, holdAfterWork, onDispose } from "./after.ts"
import { useEvent, type RequestStore } from "./context.ts"
import type { ErrorContext } from "./error-context.ts"
import { createEvent, useLogger, type HamurEvent } from "./event.ts"
import { eventHandler } from "./handler.ts"
import type { HamurServer } from "./plugin.ts"
import { createStream } from "./stream.ts"

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const until = async (done: () => boolean, ms = 10_000) => {
  const end = Date.now() + ms
  while (!done() && Date.now() < end) await sleep(5)
}
const route = (name: string, path: string, run: (event: HamurEvent) => unknown) => ({
  name,
  path,
  handler: async () => ({ default: eventHandler(run) }),
})

function app(routes: ReturnType<typeof route>[], options: Partial<AppHandlerOptions> = {}) {
  const seen: Array<{ error: unknown; ctx: ErrorContext }> = []
  const reporter = {
    load: async () => ({
      default: (server: HamurServer) =>
        void server.hooks.hook("error", (error, _event, ctx) => void seen.push({ error, ctx })),
    }),
  }
  const handler = createAppHandler({
    routes: [] as LazyRoute[],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    writeLine: () => {},
    server: { logLevel: "silent" },
    serverRoutes: rawRoutes(routes),
    serverRoot: rootPlugins([reporter]),
    ...options,
  })
  const get = (path: string, platform?: Parameters<typeof handler.fetch>[1]) =>
    handler.fetch(new Request(`http://localhost${path}`), platform)
  return { handler, seen, get }
}

test("after tasks run after the answer, in order with each awaited, and see the request's event through useEvent()", async () => {
  const log: string[] = []
  const { get } = app([
    route("a", "/api/a", (event) => {
      after(event, async () => {
        await sleep(20)
        log.push(`one ${useEvent().url.pathname}`)
      })
      after(event, () => void log.push(`two ${useEvent().url.pathname}`))
      return "ok"
    }),
  ])
  const response = await get("/api/a")
  expect(log).toEqual([])
  expect(await response.text()).toBe("ok")
  await until(() => log.length >= 2)
  await sleep(60)
  expect(log).toEqual(["one /api/a", "two /api/a"])
})

test("a first after called while a stream body is still sending waits for its last chunk", async () => {
  const log: string[] = []
  const { get } = app([
    route("s", "/api/s", (event) =>
      createStream(event, async (s) => {
        await s.write("a")
        after(event, () => void log.push("after"))
        await s.write("b")
      }),
    ),
  ])
  const reader = (await get("/api/s")).body!.getReader()
  await reader.read()
  await sleep(20)
  expect(log).toEqual([])
  while (!(await reader.read()).done);
  await until(() => log.length >= 1)
  await sleep(20)
  expect(log).toEqual(["after"])
})

test("a client that leaves while the handler runs, or while an idle stream waits, gives onDispose the abort reason", async () => {
  const calls: unknown[][] = []
  const { handler } = app([
    route("slow", "/api/slow", async (event) => {
      onDispose(event, (...args) => void calls.push(["slow", ...args]))
      await sleep(30)
      return "ok"
    }),
    route("idle", "/api/idle", (event) => {
      onDispose(event, (...args) => void calls.push(["idle", ...args]))
      return createStream(event, async (s) => {
        await s.write("a")
        await new Promise(() => {})
      })
    }),
  ])
  const early = new AbortController()
  const pending = handler.fetch(new Request("http://localhost/api/slow", { signal: early.signal }))
  await sleep(10)
  early.abort("left early")
  await pending.catch(() => {})
  await sleep(5)
  expect(calls).toEqual([["slow", "left early"]])
  const idle = new AbortController()
  const reader = (
    await handler.fetch(new Request("http://localhost/api/idle", { signal: idle.signal }))
  ).body!.getReader()
  await reader.read()
  idle.abort("left idle")
  await sleep(5)
  expect(calls).toEqual([
    ["slow", "left early"],
    ["idle", "left idle"],
  ])
})

test("a reporter that rejects stops none of the later tasks", async () => {
  const log: string[] = []
  const event = createEvent(new Request("http://localhost/"), {
    telemetry: {
      logger: useLogger(),
      requestIdHeader: "x-request-id",
      report: () => Promise.reject(new Error("reporter down")),
    },
  })
  after(event, () => {
    throw new Error("task failed")
  })
  after(event, () => void log.push("ran"))
  expect(holdAfterWork(event, false)).toBe(true)
  endRequest(event)
  await sleep(5)
  expect(log).toEqual(["ran"])
  await closeAfterTasks()
})

test("a task that throws or rejects goes to the error hook with phase after and stops none of the others", async () => {
  const log: string[] = []
  const thrown = new Error("after threw")
  const rejected = new Error("after rejected")
  const { get, seen } = app([
    route("t", "/api/t", (event) => {
      after(event, () => {
        throw thrown
      })
      after(event, async () => {
        await sleep(1)
        throw rejected
      })
      after(event, () => void log.push("ran"))
      return "ok"
    }),
  ])
  expect(await (await get("/api/t")).text()).toBe("ok")
  await until(() => log.length === 1 && seen.length === 2)
  expect(log).toEqual(["ran"])
  expect(seen.map(({ error, ctx }) => [error, ctx.phase, ctx.handled, ctx.route])).toEqual([
    [thrown, "after", false, "/api/t"],
    [rejected, "after", false, "/api/t"],
  ])
})

test("after called once the answer was sent runs at once, behind the tasks already queued", async () => {
  const log: string[] = []
  let kept: HamurEvent | undefined
  let bare: HamurEvent | undefined
  const { get } = app([
    route("late", "/api/late", (event) => {
      kept = event
      after(event, async () => {
        await sleep(20)
        log.push("queued")
      })
      return "ok"
    }),
    route("bare", "/api/bare", (event) => ((bare = event), "ok")),
  ])
  await (await get("/api/late")).text()
  after(kept!, () => void log.push("late"))
  await until(() => log.length >= 2)
  expect(log).toEqual(["queued", "late"])
  await get("/api/bare")
  after(bare!, () => void log.push("bare"))
  await until(() => log.length >= 3)
  expect(log).toEqual(["queued", "late", "bare"])
})

test("a handler's own streamed Response keeps its resources until the last read or cancellation", async () => {
  const calls: unknown[] = []
  const { get } = app([
    route("own", "/api/own", (event) => {
      onDispose(event, (reason) => void calls.push(reason ?? "done"))
      after(event, () => void calls.push("after"))
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("first"))
            controller.enqueue(new TextEncoder().encode("last"))
            controller.close()
          },
        }),
        { headers: { "content-type": "text/event-stream" } },
      )
    }),
  ])
  const full = await get("/api/own")
  await sleep(20)
  expect(calls).toEqual([])
  expect(await full.text()).toBe("firstlast")
  await until(() => calls.length >= 2)
  expect(calls).toEqual(["done", "after"])
  const reader = (await get("/api/own")).body!.getReader()
  await reader.read()
  await sleep(20)
  expect(calls).toEqual(["done", "after"])
  await reader.cancel("left")
  await until(() => calls.length >= 4)
  expect(calls).toEqual(["done", "after", "left", "after"])
})

test("onDispose runs once after the last chunk with no argument, and once with the reason when the body is cancelled", async () => {
  const calls: unknown[][] = []
  const { get } = app([
    route("full", "/api/full", (event) => {
      onDispose(event, (...args) => void calls.push(["full", ...args]))
      return createStream(event, async (s) => {
        await s.write("a")
        await s.write("b")
      })
    }),
    route("cut", "/api/cut", (event) => {
      onDispose(event, (...args) => void calls.push(["cut", ...args]))
      return createStream(event, async (s) => {
        await s.write("a")
        await s.sleep(5000)
      })
    }),
  ])
  expect(await (await get("/api/full")).text()).toBe("ab")
  await sleep(5)
  expect(calls).toEqual([["full"]])
  const reader = (await get("/api/cut")).body!.getReader()
  await reader.read()
  await reader.cancel("gone")
  await sleep(5)
  expect(calls).toEqual([["full"], ["cut", "gone"]])
})

test("with a platform waitUntil the after tasks and an async disposer are handed to it", async () => {
  const log: string[] = []
  const waited: Promise<unknown>[] = []
  const { get } = app([
    route("w", "/api/w", (event) => {
      after(event, async () => {
        await sleep(20)
        log.push("after")
      })
      onDispose(event, async () => {
        await sleep(10)
        log.push("disposed")
      })
      return "ok"
    }),
  ])
  const response = await get("/api/w", { waitUntil: (promise) => void waited.push(promise) })
  expect(await response.text()).toBe("ok")
  while (waited.length) await Promise.all(waited.splice(0))
  expect(log.sort()).toEqual(["after", "disposed"])
})

test("after and onDispose take a function", () => {
  const event = createEvent(new Request("http://localhost/"))
  expect(() => after(event, "x" as never)).toThrow(diagnostic("HAMUR_E2394", "after takes a function"))
  expect(() => onDispose(event, 1 as never)).toThrow(diagnostic("HAMUR_E2394", "onDispose takes a function"))
})

test("an open stream of a request without after work does not delay the handler's close", async () => {
  let ended = false
  const { get, handler } = app([
    route("open", "/api/open", (event) =>
      createStream(event, async (s) => {
        await s.write("a")
        await s.sleep(10_000)
        ended = true
      }),
    ),
  ])
  const reader = (await get("/api/open")).body!.getReader()
  await reader.read()
  await handler.close()
  expect(ended).toBe(false)
  await reader.cancel()
})

test("the handler's close, which the drain awaits, waits for pending after tasks", async () => {
  const log: string[] = []
  const { get, handler } = app([
    route("d", "/api/d", (event) => {
      after(event, async () => {
        await sleep(50)
        log.push("flushed")
      })
      return "ok"
    }),
  ])
  await (await get("/api/d")).text()
  await handler.close()
  expect(log).toEqual(["flushed"])
})
