import { diagnostic } from "../shared/diagnostic-link.ts"
import { describe, expect, test } from "bun:test"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createError } from "../app/error.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { createEvent } from "./event.ts"
import {
  acceptsHtml,
  drainIfReady,
  eventHandler,
  errorJson,
  handlerAnswer,
  heldBody,
  holdBody,
  isBufferedBody,
  isReadyBody,
  markReadyBody,
  prefersHtml,
  runHandler,
  toEventHandler,
  toResponse,
  type EventHandler,
} from "./handler.ts"
import { setResponseStatus } from "./utils.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"

const event = (init?: RequestInit, url = "http://localhost/api/x") => createEvent(new Request(url, init))

describe("createEvent", () => {
  test("fills every field of the handler options", () => {
    const e = createEvent(new Request("http://localhost/a?b=1", { method: "POST", body: "x" }), {
      params: { id: "1" },
      runtime: { name: "bun", env: { KEY: 1 } },
    })
    expect(e.url.href).toBe("http://localhost/a?b=1")
    expect(e.method).toBe("POST")
    expect(e.params).toEqual({ id: "1" })
    expect(e.context).toEqual({})
    expect(e.response.status).toBe(200)
    expect([...e.response.headers]).toEqual([])
    expect(e.runtime).toEqual({ name: "bun", env: { KEY: 1 } })
  })

  test("waitUntil uses the preset's function when given", () => {
    const seen: Promise<unknown>[] = []
    const e = createEvent(new Request("http://localhost/"), { waitUntil: (p) => seen.push(p) })
    const promise = Promise.resolve()
    e.waitUntil(promise)
    expect(seen).toEqual([promise])
  })
})

describe("toResponse: every row of the return table", () => {
  test("prepared JSON headers stay off other bodies, empty answers and HEAD", () => {
    const prepared = new Headers({ "x-prepared": "1" })
    for (const value of [
      "text",
      null,
      undefined,
      new Response("own"),
      new Blob(),
      new Uint8Array(),
      Symbol(),
      new ReadableStream(),
    ]) {
      const route = { prepared, made: undefined }
      expect(toResponse(value, event(), route).headers.has("x-prepared")).toBe(false)
      expect(route.made).toBeUndefined()
    }
    const empty = event()
    empty.response.status = 204
    for (const e of [empty, event({ method: "HEAD" })]) {
      expect(toResponse({}, e, { prepared }).headers.has("x-prepared")).toBe(false)
    }
  })

  test("Response is sent as is with event headers merged in", async () => {
    const e = event()
    e.response.headers.set("x-from-event", "1")
    e.response.headers.append("set-cookie", "a=1")
    const original = new Response("hi", { status: 201, headers: { "x-own": "2", "set-cookie": "b=2" } })
    const response = toResponse(original, e)
    expect(response.status).toBe(201)
    expect(await response.text()).toBe("hi")
    expect(response.headers.get("x-from-event")).toBe("1")
    expect(response.headers.get("x-own")).toBe("2")
    expect(response.headers.getSetCookie()).toEqual(["a=1", "b=2"])
  })

  test.each([
    ["a string", () => "Not found", "text/plain;charset=utf-8"],
    ["URLSearchParams", () => new URLSearchParams("a=1"), "application/x-www-form-urlencoded;charset=UTF-8"],
    ["FormData", () => new FormData(), "multipart/form-data; boundary="],
    ["a Blob", () => new Blob(["x"], { type: "text/x-own" }), "text/x-own"],
  ])(
    "a Response with %s as its body keeps its content type when the event headers are merged in",
    async (_, body, type) => {
      const e = event()
      e.response.headers.set("x-from-event", "1")
      e.response.headers.append("set-cookie", "a=1")
      const answer = toResponse(new Response(body() as BodyInit, { headers: { "set-cookie": "b=2" } }), e)
      using server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => answer })
      const sent = await fetch(`http://127.0.0.1:${server.port}/`)
      expect(sent.headers.get("content-type")?.startsWith(type)).toBe(true)
      expect(sent.headers.get("x-from-event")).toBe("1")
      expect(sent.headers.getSetCookie()).toEqual(["a=1", "b=2"])
    },
  )

  test.each([
    ["Accept-Language", "Origin, Accept-Language"],
    ["origin, Cookie", "Origin, Cookie"],
    ["*", "*"],
  ])("the Vary of a Response, %p, joins the event's instead of replacing it", (own, both) => {
    const e = event()
    e.response.headers.set("vary", "Origin")
    expect(toResponse(new Response("x", { headers: { vary: own } }), e).headers.get("vary")).toBe(both)
  })

  test("merging event headers again keeps the answer, joins Vary and preserves cookie order and duplicates", () => {
    const e = event()
    const { headers } = e.response
    headers.set("x-own", "event")
    headers.set("vary", "Origin, Cookie")
    headers.append("set-cookie", "a=1")
    headers.append("set-cookie", "a=1")
    const answer = new Response("hi", { headers: { "x-own": "answer", vary: "origin, Accept" } })
    answer.headers.append("set-cookie", "a=1")
    answer.headers.append("set-cookie", "b=2")
    answer.headers.append("set-cookie", "b=2")
    expect(toResponse(answer, e)).toBe(answer)
    headers.set("x-late", "added")
    expect(toResponse(answer, e)).toBe(answer)
    expect(answer.headers.get("x-own")).toBe("answer")
    expect(answer.headers.get("x-late")).toBe("added")
    expect(answer.headers.get("vary")).toBe("Origin, Cookie, Accept")
    expect(answer.headers.getSetCookie()).toEqual(["a=1", "a=1", "b=2", "b=2"])
    expect(headers.getSetCookie()).toEqual(["a=1", "a=1"])
  })

  test("only a nonempty event normalizes the answer's Vary, even when the event supplies no Vary", () => {
    const e = event()
    const headers = e.response.headers
    const answer = new Response(null, { headers: { vary: "Accept, accept" } })
    expect(toResponse(answer, e).headers.get("vary")).toBe("Accept, accept")
    headers.set("x-new", "1")
    expect(toResponse(answer, e).headers.get("vary")).toBe("Accept")
  })

  test("Response with immutable headers (Response.redirect) still gets event headers", () => {
    const e = event()
    e.response.headers.set("x-a", "1")
    const response = toResponse(Response.redirect("http://localhost/b", 307), e)
    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe("http://localhost/b")
    expect(response.headers.get("x-a")).toBe("1")
  })

  test.each([[{ a: 1 }], [[1, 2]], [42], [true], [false], [0]])("%p → JSON", async (value) => {
    const response = toResponse(value, event())
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await response.json()).toEqual(value)
  })

  test("string → text/html unless a content type was set", async () => {
    const html = toResponse("<p>x</p>", event())
    expect(html.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect(await html.text()).toBe("<p>x</p>")
    const e = event()
    e.response.headers.set("content-type", "text/plain")
    expect(toResponse("x", e).headers.get("content-type")).toBe("text/plain")
  })

  test("Uint8Array, ArrayBuffer and Blob → octet-stream unless set", async () => {
    for (const value of [new Uint8Array([1, 2]), new Uint8Array([1, 2]).buffer, new Blob([new Uint8Array([1, 2])])]) {
      const response = toResponse(value, event())
      expect(response.headers.get("content-type")).toBe("application/octet-stream")
      expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([1, 2])
    }
    expect(toResponse(new Blob(["x"], { type: "image/png" }), event()).headers.get("content-type")).toBe("image/png")
    const e = event()
    e.response.headers.set("content-type", "image/gif")
    expect(toResponse(new Uint8Array([1]), e).headers.get("content-type")).toBe("image/gif")
  })

  test("ReadableStream is streamed", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("a"))
        controller.enqueue(new TextEncoder().encode("b"))
        controller.close()
      },
    })
    const response = toResponse(stream, event())
    expect(response.body).toBe(stream)
    expect(await response.text()).toBe("ab")
  })

  test("null and undefined → 204 with no body, or the status set", async () => {
    for (const value of [null, undefined]) {
      const response = toResponse(value, event())
      expect(response.status).toBe(204)
      expect(response.body).toBeNull()
    }
    const e = event()
    e.response.status = 202
    expect(toResponse(null, e).status).toBe(202)
  })

  test("101, 204, 205 and 304 give a null body whatever the handler returned, keeping the headers", async () => {
    for (const status of [204, 205, 304]) {
      for (const value of [{ ok: true }, "", "x", new Uint8Array([1]), new Blob(["x"])]) {
        const e = event()
        e.response.status = status
        e.response.headers.set("x-a", "1")
        const response = toResponse(value, e)
        expect(response.status).toBe(status)
        expect(response.body).toBeNull()
        expect(response.headers.get("x-a")).toBe("1")
      }
    }
    const e = event()
    e.response.status = 204
    expect(toResponse({ ok: true }, e).headers.get("content-type")).toBe("application/json; charset=utf-8")
  })

  test("HEAD keeps the content type and sends no body; a ReadableStream is cancelled", async () => {
    const head = toResponse({ a: 1 }, event({ method: "HEAD" }))
    expect(head.status).toBe(200)
    expect(head.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(head.body).toBeNull()
    let cancelled = false
    const stream = new ReadableStream({ cancel: () => void (cancelled = true) })
    expect(toResponse(stream, event({ method: "HEAD" })).body).toBeNull()
    await Promise.resolve()
    expect(cancelled).toBe(true)
  })

  test("status, statusText and headers set on the event apply", () => {
    const e = event()
    e.response.status = 201
    e.response.statusText = "Made"
    e.response.headers.set("x-a", "1")
    const response = toResponse({ ok: true }, e)
    expect(response.status).toBe(201)
    expect(response.statusText).toBe("Made")
    expect(response.headers.get("x-a")).toBe("1")
  })
})

describe("eventHandler", () => {
  test("function form", async () => {
    const handler = eventHandler((e) => ({ method: e.method }))
    expect(await (await runHandler(handler, event({ method: "PUT" })))!.json()).toEqual({ method: "PUT" })
  })

  test("object form runs onRequest, handler and onBeforeResponse in order", async () => {
    const order: string[] = []
    const handler = eventHandler({
      onRequest: (e) => {
        order.push("onRequest")
        e.context.user = "ada"
      },
      handler: (e) => {
        order.push("handler")
        return { user: e.context.user }
      },
      onBeforeResponse: (_e, response) => {
        order.push("onBeforeResponse")
        response.headers.set("x-seen", "1")
      },
    })
    const response = (await runHandler(handler, event()))!
    expect(order).toEqual(["onRequest", "handler", "onBeforeResponse"])
    expect(await response.json()).toEqual({ user: "ada" })
    expect(response.headers.get("x-seen")).toBe("1")
  })

  test("onRequest returning a value ends the request; onBeforeResponse can replace the response", async () => {
    let ran = false
    const early = eventHandler({ onRequest: () => "stop", handler: () => (ran = true) })
    expect(await (await runHandler(early, event()))!.text()).toBe("stop")
    expect(ran).toBe(false)
    const replaced = eventHandler({ handler: () => "a", onBeforeResponse: () => new Response("b") })
    expect(await (await runHandler(replaced, event()))!.text()).toBe("b")
  })

  test("next mode lets undefined through for middleware", async () => {
    expect(
      await runHandler(
        eventHandler(() => undefined),
        event(),
        "next",
      ),
    ).toBeUndefined()
    expect(
      (await runHandler(
        eventHandler(() => undefined),
        event(),
      ))!.status,
    ).toBe(204)
  })

  test("errors reach the caller", async () => {
    const handler = eventHandler(() => {
      throw createError({ status: 418 })
    })
    await expect(runHandler(handler, event())).rejects.toMatchObject({ status: 418 })
  })

  test("handlerAnswer gives a ready answer without a promise and waits for any hook that is not", async () => {
    const waits = async () => {}
    expect(
      handlerAnswer(
        eventHandler(() => "a"),
        event(),
      ),
    ).toBeInstanceOf(Response)
    for (const handler of [
      eventHandler(async () => "a"),
      eventHandler({ onRequest: waits, handler: () => "a" }),
      eventHandler({ handler: () => "a", onBeforeResponse: waits }),
      eventHandler(() => ({ then: (done: (value: string) => void) => done("a") }) as unknown as Promise<string>),
    ]) {
      const answer = handlerAnswer(handler, event())
      expect(answer).toBeInstanceOf(Promise)
      expect(await (await answer).text()).toBe("a")
    }
  })

  test("toEventHandler accepts a plain function and rejects anything else", async () => {
    expect(
      await (await runHandler(
        toEventHandler(() => "x", "x"),
        event(),
      ))!.text(),
    ).toBe("x")
    expect(() => toEventHandler({}, "server/api/x.ts")).toThrow(
      diagnostic(
        "HAMUR_E2434",
        "The default export of server/api/x.ts is not a handler; give it a function of the event",
      ),
    )
    expect(() => eventHandler({} as never)).toThrow(
      diagnostic("HAMUR_E2433", "a handler needs a function or an object with a `handler` function"),
    )
  })
})

describe("HamurError by Accept", () => {
  test("errorJson is { status, message, data } with the status", async () => {
    const response = errorJson(createError({ status: 422, message: "Bad name", data: { field: "name" } }))
    expect(response.status).toBe(422)
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await response.json()).toEqual({ status: 422, message: "Bad name", data: { field: "name" } })
  })

  test("errorJson answers the status text and a body with statusText; the default text is not repeated", async () => {
    const custom = errorJson(createError({ status: 404, statusText: "Gone" }))
    expect(custom.status).toBe(404)
    expect(custom.statusText).toBe("Gone")
    expect(await custom.json()).toEqual({ status: 404, statusText: "Gone", message: "Gone" })
    const plain = errorJson(createError({ status: 404 }))
    expect(plain.statusText).toBe("Not Found")
    expect(await plain.json()).toEqual({ status: 404, message: "Not Found" })
  })

  test("errorJson of createError({ status: 404 }) answers 404", () => {
    expect(errorJson(createError({ status: 404 })).status).toBe(404)
  })

  test.each([
    ["text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", true],
    ["text/html", true],
    ["text/*", true],
    ["application/json", false],
    ["*/*", false],
    ["application/json, text/html;q=0.5", false],
    ["text/html;q=0", false],
    ["", false],
  ])("prefersHtml(%p) = %p", (accept, expected) => {
    expect(prefersHtml(new Request("http://localhost/", { headers: accept ? { accept } : {} }))).toBe(expected)
  })

  test.each([
    ["text/html,*/*;q=0.8", true],
    ["application/json, text/html;q=0.1", true],
    ["text/html;q=0", false],
    ["*/*", false],
    ["application/json", false],
  ])("acceptsHtml(%p) = %p", (accept, expected) => {
    expect(acceptsHtml(new Request("http://localhost/", { headers: { accept } }))).toBe(expected)
  })
})

const adapter: AdapterServerEntry = { render: async () => ({ body: "" }) }

function serve(handler: EventHandler, path = "/api/posts/:id", maxBodySize?: number) {
  return createAppHandler({
    routes: [],
    adapter,
    rootId: "r",
    serverRoutes: rawRoutes([{ name: "api-posts-id", path, handler: async () => ({ default: handler }) }]),
    server: { maxBodySize },
  })
}

describe("error answers keep the event's headers", () => {
  const tag = (event: { response: { headers: Headers } }) => {
    event.response.headers.append("set-cookie", "visitor=abc; Path=/")
    event.response.headers.set("x-request-id", "r1")
  }
  const expectTagged = (response: Response) => {
    expect(response.headers.getSetCookie()).toEqual(["visitor=abc; Path=/"])
    expect(response.headers.get("x-request-id")).toBe("r1")
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
  }

  test("a route that sets headers and throws keeps them; the error's content type wins", async () => {
    const handler = eventHandler((event) => {
      tag(event)
      event.response.headers.set("content-type", "text/plain")
      throw createError({ status: 401, message: "Sign in" })
    })
    const response = await serve(handler).fetch(new Request("http://localhost/api/posts/1"))
    expect(response.status).toBe(401)
    expectTagged(response)
    expect(await response.json()).toEqual({ status: 401, message: "Sign in" })
  })

  test("errors from onRequest and onBeforeResponse keep them", async () => {
    const early = eventHandler({
      onRequest: (event) => {
        tag(event)
        throw createError({ status: 403 })
      },
      handler: () => "x",
    })
    const late = eventHandler({
      onBeforeResponse: (event) => {
        tag(event)
        throw createError({ status: 502 })
      },
      handler: () => "x",
    })
    for (const [handler, status] of [
      [early, 403],
      [late, 502],
    ] as const) {
      const response = await serve(handler).fetch(new Request("http://localhost/api/posts/1"))
      expect(response.status).toBe(status)
      expectTagged(response)
    }
  })

  test("headers set by server middleware survive its own error", async () => {
    const middleware = {
      name: "tag",
      handler: async () => ({
        default: eventHandler((event) => {
          tag(event)
          throw createError({ status: 429 })
        }),
      }),
    }
    const handler = createAppHandler({ routes: [], adapter, rootId: "r", serverMiddleware: [middleware] })
    const limited = await handler.fetch(new Request("http://localhost/api/posts/1"))
    expect(limited.status).toBe(429)
    expectTagged(limited)
  })
})

describe("status range and null bodies", () => {
  const request = (accept = "application/json") => new Request("http://localhost/api/posts/1", { headers: { accept } })

  test("a route throwing createError({ status: 999 }) answers 500 JSON with the event's headers", async () => {
    const handler = eventHandler((event) => {
      event.response.headers.set("x-request-id", "r1")
      throw createError({ status: 999 })
    })
    const server = serve(handler)
    const response = await server.fetch(request())
    expect(response.status).toBe(500)
    expect(response.headers.get("x-request-id")).toBe("r1")
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await response.json()).toEqual({ status: 500, message: "Internal Server Error" })
    expect((await server.fetch(request("text/html"))).status).toBe(500)
  })

  test("setResponseStatus(event, 204) with a body, setResponseStatus(event, 304) with an empty string, and HEAD through the handler", async () => {
    const no204 = eventHandler((event) => {
      setResponseStatus(event, 204)
      return { ok: true }
    })
    const no304 = eventHandler((event) => {
      setResponseStatus(event, 304)
      return ""
    })
    const json = eventHandler(() => ({ ok: true }))
    const a = await serve(no204).fetch(request())
    expect(a.status).toBe(204)
    expect(a.body).toBeNull()
    const b = await serve(no304).fetch(request())
    expect(b.status).toBe(304)
    expect(b.body).toBeNull()
    const head = await serve(json).fetch(new Request("http://localhost/api/posts/1", { method: "HEAD" }))
    expect(head.status).toBe(200)
    expect(head.headers.get("content-type")).toBe("application/json; charset=utf-8")
    expect(await head.text()).toBe("")
  })
})

describe("drainIfReady", () => {
  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  const textOf = async (stream: ReadableStream<Uint8Array>) => await new Response(stream).text()

  test("a stream that ends within the turn comes back as its chunks, in order", async () => {
    const drained = await drainIfReady(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode("a"))
          await Promise.resolve()
          controller.enqueue(encoder.encode("b"))
          controller.enqueue(encoder.encode("c"))
          controller.close()
        },
      }),
    )
    expect("chunks" in drained).toBe(true)
    if (!("chunks" in drained)) return
    expect(drained.chunks.map((chunk) => decoder.decode(chunk))).toEqual(["a", "b", "c"])
  })

  test("a stream with a gap is handed on after the turn, first chunk first, and keeps its order", async () => {
    let release!: () => void
    const gap = new Promise<void>((resolve) => (release = resolve))
    const drained = await drainIfReady(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode("one"))
          controller.enqueue(encoder.encode("two"))
          await gap
          controller.enqueue(encoder.encode("three"))
          controller.close()
        },
      }),
    )
    expect("stream" in drained).toBe(true)
    if (!("stream" in drained)) return
    const reader = drained.stream.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("one")
    expect(decoder.decode((await reader.read()).value)).toBe("two")
    release()
    expect(decoder.decode((await reader.read()).value)).toBe("three")
    expect((await reader.read()).done).toBe(true)
  })

  test("a stream that never sends is handed on without waiting for it", async () => {
    const drained = await drainIfReady(new ReadableStream<Uint8Array>({ pull: () => new Promise(() => {}) }))
    expect("stream" in drained).toBe(true)
  })

  test("a failure within the turn gives the chunks read, then the failure", async () => {
    const reason = new Error("broke")
    const drained = await drainIfReady(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode("kept"))
          await Promise.resolve()
          controller.error(reason)
        },
      }),
    )
    expect("stream" in drained).toBe(true)
    if (!("stream" in drained)) return
    const reader = drained.stream.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("kept")
    await expect(reader.read()).rejects.toBe(reason)
  })

  test("a failure after the turn reaches the reader of the handed-on stream", async () => {
    const gap = Promise.withResolvers<void>()
    const drained = await drainIfReady(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode("kept"))
          await gap.promise
          controller.error("late")
        },
      }),
    )
    if (!("stream" in drained)) throw new Error("expected a stream")
    gap.resolve()
    const reader = drained.stream.getReader()
    expect(decoder.decode((await reader.read()).value)).toBe("kept")
    await expect(reader.read()).rejects.toBe("late")
  })

  test("cancelling the handed-on stream cancels the source with the reason", async () => {
    const cancelled = Promise.withResolvers<unknown>()
    const drained = await drainIfReady(
      new ReadableStream<Uint8Array>({
        pull: () => new Promise(() => {}),
        cancel: (reason) => cancelled.resolve(reason),
      }),
    )
    if (!("stream" in drained)) throw new Error("expected a stream")
    await drained.stream.cancel("left")
    expect(await cancelled.promise).toBe("left")
  })

  test("the bytes of a handed-on stream are the source's", async () => {
    let release!: () => void
    const gap = new Promise<void>((resolve) => (release = resolve))
    const drained = await drainIfReady(
      new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode("<p>é"))
          await gap
          controller.enqueue(encoder.encode("😀</p>"))
          controller.close()
        },
      }),
    )
    if (!("stream" in drained)) throw new Error("expected a stream")
    release()
    expect(await textOf(drained.stream)).toBe("<p>é😀</p>")
  })
})

describe("a held body", () => {
  test("is the text toResponse and errorJson built the answer from", () => {
    expect(heldBody(toResponse({ a: "é" }, event()))).toBe('{"a":"é"}')
    expect(heldBody(toResponse("<p>x</p>", event()))).toBe("<p>x</p>")
    const error = errorJson(createError({ status: 404 }))
    expect(heldBody(error)).toBe(JSON.stringify(createError({ status: 404 })))
    expect(heldBody(toResponse(new Response("own"), event()))).toBeUndefined()
  })

  test("is gone once the body is read, locked or absent", async () => {
    const read = toResponse("x", event())
    await read.text()
    expect(heldBody(read)).toBeUndefined()
    const locked = toResponse("x", event())
    locked.body!.getReader()
    expect(heldBody(locked)).toBeUndefined()
    expect(heldBody(holdBody(new Response(null), "x"))).toBeUndefined()
    const cloned = toResponse("x", event())
    expect(await cloned.clone().text()).toBe("x")
    expect(heldBody(cloned)).toBe("x")
  })
})

describe("the ready-body mark", () => {
  test("is neither the buffered-body mark nor lost when toResponse adds the event's headers", () => {
    const e = event()
    e.response.headers.set("x-added", "1")
    const answer = markReadyBody(new Response("<p>x</p>", { headers: { "content-type": "text/html" } }))
    expect(isBufferedBody(answer)).toBe(false)
    const copy = toResponse(answer, e)
    expect(copy).toBe(answer)
    expect(copy.headers.get("x-added")).toBe("1")
    expect(isReadyBody(copy)).toBe(true)
    expect(isReadyBody(toResponse("<p>x</p>", e))).toBe(false)
  })
})

test("a route that answers at once is answered without a promise once it has loaded", async () => {
  const { answer } = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "now",
        path: "/now",
        handler: async () => ({ default: defineHandler({ raw: true, handler: () => new Response("x") }) }),
      },
    ]),
  })
  const asked = () => answer(new Request("http://localhost/now"))
  expect(await (await asked()).text()).toBe("x")
  const ready = asked()
  expect(ready).toBeInstanceOf(Response)
  expect(await (await ready).text()).toBe("x")
})
