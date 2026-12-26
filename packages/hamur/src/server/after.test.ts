import { diagnostic } from "../shared/diagnostic-link.ts"
import { describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"
import { defineEntities, getPrincipal, setAuthz } from "./authz/define.ts"
import { after, closeAfterTasks, endRequest, holdAfterWork, onDispose } from "./after.ts"
import { cachedHandler, defineCachedFunction, type CachedHandlerOptions } from "./cache.ts"
import { useEvent, type RequestStore } from "./context.ts"
import type { ErrorContext } from "./error-context.ts"
import { createEvent, useLogger, type HamurEvent } from "./event.ts"
import { eventHandler } from "./handler.ts"
import type { HamurServer } from "./plugin.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage } from "./storage/index.ts"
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

describe("the after work of a cache fill", () => {
  let mounts = 0
  const freshBase = () => {
    const base = `after-test-${++mounts}`
    mountStorage(base, memoryDriver())
    return base
  }
  function cachedApp(run: (event: HamurEvent) => unknown, options: Partial<CachedHandlerOptions> = {}) {
    const cached = cachedHandler(run, { maxAge: 60, base: freshBase(), ...options })
    return {
      ...app([{ name: "cached", path: "/api/cached", handler: async () => ({ default: cached }) }]),
      expire: () => cached.expire("http://localhost/api/cached"),
    }
  }
  /** Gives `a` at once, and `b` with the end once `hold` resolves. */
  const heldStream = (hold: Promise<void>) =>
    new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(new TextEncoder().encode("a")),
      async pull(controller) {
        await hold
        controller.enqueue(new TextEncoder().encode("b"))
        controller.close()
      },
    })

  test("a miss runs it once the answer is sent, and a hit has none", async () => {
    const log: string[] = []
    const ran = Promise.withResolvers<void>()
    const { get, handler } = cachedApp((event) => {
      after(event, () => {
        log.push(`after ${useEvent().url.pathname}`)
        ran.resolve()
      })
      onDispose(event, (...args) => void log.push(`dispose ${args.length}`))
      return "ok"
    })
    const response = await get("/api/cached")
    expect(log).toEqual([])
    expect(await response.text()).toBe("ok")
    await ran.promise
    expect(log).toEqual(["dispose 0", "after /api/cached"])
    expect(await (await get("/api/cached")).text()).toBe("ok")
    await handler.close()
    expect(log).toHaveLength(2)
  })

  test("a fill inside another fill runs it when the request ends, not when its own value is there", async () => {
    const log: string[] = []
    const filled = Promise.withResolvers<void>()
    const hold = Promise.withResolvers<void>()
    const ran = Promise.withResolvers<void>()
    const read = defineCachedFunction(
      async () => {
        onDispose(useEvent(), () => {
          log.push("dispose")
          ran.resolve()
        })
        return "value"
      },
      { maxAge: 60, base: freshBase() },
    )
    const { get } = cachedApp(async () => {
      const value = await read()
      filled.resolve()
      await hold.promise
      return value
    })
    const pending = get("/api/cached")
    await filled.promise
    expect(log).toEqual([])
    hold.resolve()
    const response = await pending
    expect(log).toEqual([])
    expect(await response.text()).toBe("value")
    await ran.promise
    expect(log).toEqual(["dispose"])
  })

  test("work on the event a cached function was given waits for its fill too", async () => {
    const log: string[] = []
    const started = Promise.withResolvers<void>()
    const hold = Promise.withResolvers<void>()
    const first = Promise.withResolvers<void>()
    let runs = 0
    const read = defineCachedFunction(
      async (event: HamurEvent) => {
        const run = ++runs
        after(event, () => {
          log.push(`after ${run}`)
          first.resolve()
        })
        onDispose(event, () => void log.push(`dispose ${run}`))
        if (run === 2) {
          started.resolve()
          await hold.promise
          log.push("filled 2")
        }
        return `run ${run}`
      },
      { maxAge: 60, base: freshBase(), getKey: () => "key" },
    )
    const { get, handler } = app([route("a", "/api/a", (event) => read(event))])
    expect(await (await get("/api/a")).text()).toBe("run 1")
    await read.expire(createEvent(new Request("http://localhost/")))
    expect(await (await get("/api/a")).text()).toBe("run 1")
    await started.promise
    await first.promise
    expect(log).toEqual(["dispose 1", "after 1"])
    const closed = handler.close()
    hold.resolve()
    await closed
    expect(log).toEqual(["dispose 1", "after 1", "filled 2", "dispose 2", "after 2"])
  })

  test("work a cached read of the principal registers leaves the request's own work free to ask for the principal", async () => {
    const ada = { type: "User", id: "ada" }
    const log: unknown[] = []
    const read = defineCachedFunction(
      async () => {
        onDispose(useEvent(), () => void log.push("dispose"))
        return ada
      },
      { maxAge: 60, base: freshBase() },
    )
    setAuthz({
      entities: async () => ({ default: defineEntities({ principal: () => read(), sources: {} }) }),
      policies: () => Promise.reject(new Error("no check runs")),
      engine: () => import("./authz/check.ts"),
    })
    try {
      const { get, handler, seen } = app([
        route("a", "/api/a", async (event) => {
          await getPrincipal(event)
          after(event, async () => void log.push(await getPrincipal(event)))
          return "ok"
        }),
      ])
      expect(await (await get("/api/a")).text()).toBe("ok")
      await handler.close()
      expect(seen).toEqual([])
      expect(log).toEqual(["dispose", ada])
    } finally {
      setAuthz(undefined)
    }
  })

  test.each([
    ["the drain", false],
    ["the platform's waitUntil", true],
  ])("a background refresh runs it when the fill settles, kept by %s", async (_name, platform) => {
    const log: string[] = []
    const waited: Promise<unknown>[] = []
    const started = Promise.withResolvers<void>()
    const hold = Promise.withResolvers<void>()
    let runs = 0
    const { get, handler, expire } = cachedApp(async (event) => {
      const run = ++runs
      after(event, () => void log.push(`after ${run}`))
      if (run === 2) {
        onDispose(event, (...args) => void log.push(`dispose ${args.length}`))
        started.resolve()
        await hold.promise
      }
      return `run ${run}`
    })
    expect(await (await get("/api/cached")).text()).toBe("run 1")
    await expire()
    const stale = await get("/api/cached", platform ? { waitUntil: (promise) => void waited.push(promise) } : undefined)
    expect(await stale.text()).toBe("run 1")
    await started.promise
    expect(log).toEqual(["after 1"])
    const kept = platform
      ? (async () => {
          while (waited.length) await Promise.all(waited.splice(0))
        })()
      : handler.close()
    hold.resolve()
    await kept
    expect(log).toEqual(["after 1", "dispose 0", "after 2"])
  })

  test("a fill that throws runs it too: with the request's end, or with the error where the request has ended", async () => {
    const error = new Error("fill failed")
    const calls: unknown[][] = []
    const disposed = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
    let runs = 0
    const { get, expire } = cachedApp((event) => {
      const run = ++runs
      if (run === 2) return "ok"
      onDispose(event, (...args) => {
        calls.push(args)
        disposed[run === 1 ? 0 : 1]!.resolve()
      })
      throw error
    })
    const failed = await get("/api/cached")
    expect(failed.status).toBe(500)
    expect(calls).toEqual([])
    await failed.text()
    await disposed[0]!.promise
    expect(calls).toEqual([[]])
    expect(await (await get("/api/cached")).text()).toBe("ok")
    await expire()
    expect(await (await get("/api/cached")).text()).toBe("ok")
    await disposed[1]!.promise
    expect(calls).toEqual([[], [error]])
  })

  test("a fill past its deadline runs it when the 504 is sent, although its handler still runs", async () => {
    const calls: unknown[][] = []
    const hold = Promise.withResolvers<void>()
    const ran = Promise.withResolvers<void>()
    const { get } = cachedApp(
      async (event) => {
        onDispose(event, (...args) => {
          calls.push(args)
          ran.resolve()
        })
        await hold.promise
        return "late"
      },
      { maxResolveTime: 0.01 },
    )
    expect((await get("/api/cached")).status).toBe(504)
    await ran.promise
    expect(calls).toEqual([[]])
    hold.resolve()
  })

  test("a client that leaves during a fill releases nothing the fill still uses", async () => {
    const calls: unknown[][] = []
    const hold = Promise.withResolvers<void>()
    const ran = Promise.withResolvers<void>()
    const { get } = cachedApp(
      (event) => {
        onDispose(event, (...args) => {
          calls.push(args)
          ran.resolve()
        })
        return heldStream(hold.promise)
      },
      { streamFill: true },
    )
    const reader = (await get("/api/cached")).body!.getReader()
    await reader.read()
    await reader.cancel("gone")
    expect(calls).toEqual([])
    hold.resolve()
    await ran.promise
    expect(calls).toEqual([["gone"]])
    expect(await (await get("/api/cached")).text()).toBe("ab")
  })

  test("an answer the cache does not store is sent to its last chunk first", async () => {
    const calls: unknown[][] = []
    const hold = Promise.withResolvers<void>()
    const ran = Promise.withResolvers<void>()
    const { get } = cachedApp((event) => {
      event.response.headers.set("cache-control", "no-store")
      onDispose(event, (...args) => {
        calls.push(args)
        ran.resolve()
      })
      return heldStream(hold.promise)
    })
    const reader = (await get("/api/cached")).body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("a")
    expect(calls).toEqual([])
    hold.resolve()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("b")
    expect((await reader.read()).done).toBe(true)
    await ran.promise
    expect(calls).toEqual([[]])
  })
})

test("after work added by a disposer follows earlier registrations", async () => {
  const event = createEvent(new Request("http://localhost/"))
  const log: string[] = []
  after(event, async () => {
    await Promise.resolve()
    log.push("first")
  })
  onDispose(event, () => {
    log.push("dispose")
    after(event, () => log.push("second"))
  })
  holdAfterWork(event, false)
  endRequest(event)
  await closeAfterTasks()
  expect(log).toEqual(["dispose", "first", "second"])
})
