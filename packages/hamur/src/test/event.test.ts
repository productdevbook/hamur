import { afterAll, describe, expect, test } from "bun:test"
import { fail } from "../app/action.ts"
import { createError } from "../app/error.ts"
import { defineHandler, lazyFunction } from "../runtime/function.ts"
import { readBody } from "../server/body.ts"
import { useRuntimeConfig } from "../server/config.ts"
import { getQuery, getRouterParam } from "../server/utils.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { useStorage } from "../server/storage/index.ts"
import type { HamurEvent } from "../server/event.ts"
import { callHandler, mockEvent } from "./event.ts"
import { dropFileMounts } from "./mounts.ts"

afterAll(dropFileMounts)

const named: StandardSchemaV1<unknown, { name: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as { name?: unknown } | undefined)?.name === "string"
        ? { value: value as { name: string } }
        : { issues: [{ message: "name must be a string", path: ["name"] }] },
  },
}

const withId: StandardSchemaV1<unknown, { id: string }> = {
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value: value as { id: string } }) },
}

describe("mockEvent", () => {
  test("reads the query, the params and the context off a real event", () => {
    const event = mockEvent("/x?a=1&b=2&b=3", { params: { id: "7" }, context: { user: "ada" } })
    expect(event.method).toBe("GET")
    expect(getQuery(event)).toEqual({ a: "1", b: ["2", "3"] })
    expect(getRouterParam(event, "id")).toBe("7")
    expect(event.context.user).toBe("ada")
    expect(event.url.href).toBe("http://localhost/x?a=1&b=2&b=3")
  })

  test("a body makes the method POST, and an object is sent as JSON", async () => {
    const event = mockEvent("/x", { body: { name: "Ada" } })
    expect(event.method).toBe("POST")
    expect(event.request.headers.get("content-type")).toBe("application/json")
    expect(await readBody(event)).toEqual({ name: "Ada" })
    expect(
      mockEvent("/x", {
        body: [1, 2],
        method: "put",
        headers: { "content-type": "application/vnd.test+json" },
      }).request.headers.get("content-type"),
    ).toBe("application/vnd.test+json")
    expect(mockEvent("/x", { body: "raw", method: "PUT" }).method).toBe("PUT")
  })

  test("takes a Request as it is", () => {
    const request = new Request("http://localhost/y?q=1", { headers: { "x-t": "1" } })
    const event = mockEvent(request)
    expect(event.request).toBe(request)
    expect(mockEvent(request, { headers: { "x-u": "2" } }).request.headers.get("x-t")).toBe("1")
  })

  test("merges runtimeConfig over the base", () => {
    const event = mockEvent("/x", { runtimeConfig: { secret: "s", public: { site: "t" } } })
    expect(useRuntimeConfig(event)).toEqual({ secret: "s", public: { site: "t" } })
  })

  test("refuses a path without a slash and a body with GET", () => {
    expect(() => mockEvent("api/x")).toThrow(
      `HAMUR_E1340 hamur/test: mockEvent needs a path such as "/api/x" or a Request (got "api/x")`,
    )
    expect(() => mockEvent("/x", { method: "GET", body: { a: 1 } })).toThrow(
      "HAMUR_E1340 hamur/test: mockEvent cannot send a body with GET",
    )
  })
})

describe("callHandler", () => {
  const greet = defineHandler({
    route: "/api/greet",
    method: "POST",
    input: named,
    handler: ({ name }) => ({ hello: name }),
  })

  test("answers a route's JSON for a good body and 400 with the issue for a bad one", async () => {
    const good = await callHandler(greet, mockEvent("/api/greet", { body: { name: "Ada" } }))
    expect(good.status).toBe(200)
    expect(await good.json()).toEqual({ hello: "Ada" })
    const bad = await callHandler(greet, mockEvent("/api/greet", { body: { name: 1 } }))
    expect(bad.status).toBe(400)
    const answer = (await bad.json()) as {
      status: number
      data: { issues: Array<{ in: string; message: string; path: Array<string | number> }> }
    }
    expect(answer.data.issues).toEqual([{ in: "body", path: ["name"], message: "name must be a string" }])
  })

  test("a route reads its path parameters from params and its query", async () => {
    const item = defineHandler({
      route: "/api/items/:id",
      method: "GET",
      input: withId,
      handler: ({ id }, { event }) => ({ id, same: getRouterParam(event, "id"), q: getQuery(event).q }),
    })
    const response = await callHandler(item, mockEvent("/api/items/9?q=z", { params: { id: "9" } }))
    expect(await response.json()).toEqual({ id: "9", same: "9", q: "z" })
  })

  test("a handler without a route reads its input as the function endpoint does", async () => {
    const add = defineHandler({ input: named, handler: ({ name }) => ({ added: name }) })
    const response = await callHandler(add, mockEvent("/_hamur/fn/add", { body: { name: "Bo" } }))
    expect(await response.json()).toEqual({ added: "Bo" })
  })

  test("a thrown HTTP error answers its status, fail() its data, any other throw the masked 500", async () => {
    const teapot = defineHandler({
      route: "/api/t",
      method: "GET",
      handler: () => Promise.reject(createError({ status: 418, message: "teapot" })),
    })
    const refused = defineHandler({ route: "/api/f", method: "POST", handler: () => fail(422, { field: "x" }) })
    const broken = defineHandler({
      route: "/api/b",
      method: "GET",
      handler: () => {
        throw new Error("secret detail")
      },
    })
    const first = await callHandler(teapot, mockEvent("/api/t"))
    expect(first.status).toBe(418)
    expect(((await first.json()) as { message: string }).message).toBe("teapot")
    const second = await callHandler(refused, mockEvent("/api/f", { method: "POST" }))
    expect(second.status).toBe(422)
    expect(await second.json()).toEqual({ field: "x" })
    const third = await callHandler(broken, mockEvent("/api/b"))
    expect(third.status).toBe(500)
    expect(await third.text()).not.toContain("secret detail")
  })

  test("a function of the event runs through eventHandler, and its throw is answered too", async () => {
    const echo = await callHandler((event: HamurEvent) => ({ path: event.url.pathname }), mockEvent("/p"))
    expect(await echo.json()).toEqual({ path: "/p" })
    const gone = await callHandler(() => {
      throw createError({ status: 404 })
    }, mockEvent("/p"))
    expect(gone.status).toBe(404)
  })

  test("useStorage is shared by every call of the file", async () => {
    const put = (event: ReturnType<typeof mockEvent>) =>
      readBody<{ v: string }>(event).then(
        async (body) => (await useStorage("data").setItem("k", body!.v), { ok: true }),
      )
    await callHandler(put, mockEvent("/s", { body: { v: "kept" } }))
    const read = await callHandler(async () => ({ v: await useStorage("data").getItem("k") }), mockEvent("/s"))
    expect(await read.json()).toEqual({ v: "kept" })
    await dropFileMounts()
    const dropped = await callHandler(
      async () => ({ v: (await useStorage("data").getItem("k")) ?? null }),
      mockEvent("/s"),
    )
    expect(await dropped.json()).toEqual({ v: null })
  })

  test("refuses what is not a handler, and a websocket handler", async () => {
    await expect(callHandler({} as never, mockEvent("/x"))).rejects.toThrow(
      "HAMUR_E1340 hamur/test: callHandler needs a handler of defineHandler or a function of the event (got object)",
    )
    const socket = defineHandler({ route: "/ws", websocket: { message() {} } })
    await expect(callHandler(socket, mockEvent("/ws"))).rejects.toThrow(
      "HAMUR_E1340 hamur/test: callHandler cannot call the websocket handler /ws; test it against setup with a WebSocket",
    )
  })

  test("answers a door's lazy reference as the definition behind it", async () => {
    const greet = defineHandler({
      route: "/api/greet",
      method: "GET",
      raw: true,
      handler: (_, { event }) => ({ hello: getQuery(event).name }),
    })
    const lazy = lazyFunction(
      { id: "abc", label: "greet.ts#greet", url: "/_hamur/fn/abc", method: "GET" },
      async () => greet,
    )
    const response = await callHandler(lazy, mockEvent("/api/greet?name=Ada"))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ hello: "Ada" })
  })

  test("refuses a server function stub that has no definition here", async () => {
    const stub = Object.defineProperty(async () => 1, Symbol.for("hamur.function"), { value: true })
    await expect(callHandler(stub as never, mockEvent("/x"))).rejects.toThrow(
      "HAMUR_E1340 hamur/test: callHandler needs a handler made by defineHandler (got a server function stub with no definition here)",
    )
  })
})
