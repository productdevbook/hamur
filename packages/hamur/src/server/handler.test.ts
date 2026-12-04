import { describe, expect, test } from "bun:test"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createError } from "../app/error.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { createEvent } from "./event.ts"
import {
  acceptsHtml,
  eventHandler,
  errorJson,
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

  test("toEventHandler accepts a plain function and rejects anything else", async () => {
    expect(
      await (await runHandler(
        toEventHandler(() => "x", "x"),
        event(),
      ))!.text(),
    ).toBe("x")
    expect(() => toEventHandler({}, "server/api/x.ts")).toThrow("server/api/x.ts")
    expect(() => eventHandler({} as never)).toThrow(TypeError)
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
