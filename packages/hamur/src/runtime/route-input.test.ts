import { expect, test } from "bun:test"
import { createEvent } from "../server/event.ts"
import { routeReader } from "./function-route.ts"

test("route input groups decoded query names in order and preserves own properties", async () => {
  const request = new Request(
    "http://localhost/user/1?tag=&__proto__=x&t%61g=a+b&constructor=c&tag=%3F#ignored?tag=other",
  )
  const { input, source } = await routeReader("/user/:id", false)(createEvent(request), { id: "1" })
  expect(input).toEqual({ id: "1", tag: ["", "a b", "?"], ["__proto__"]: "x", constructor: "c" })
  expect(Object.getPrototypeOf(input)).toBe(Object.prototype)
  expect(source("tag")).toBe("query")
  expect(source("id")).toBe("params")
})

test("a route without a query keeps path parameters and body input separate", async () => {
  const request = new Request("http://localhost/user/1", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: '{"name":"Ada"}',
  })
  const { input, source } = await routeReader("/user/:id", false)(createEvent(request), { id: "1" })
  expect(input).toEqual({ id: "1", name: "Ada" })
  expect(source("name")).toBe("body")
  expect(source("id")).toBe("params")
})

test("a request without a body gives the path alone, whatever its headers say of one", async () => {
  for (const headers of [
    {},
    { "content-type": "application/json" },
    { "content-type": "text/plain" },
    { "content-type": "application/json", "content-length": "0" },
    { "content-type": "application/json", "content-length": "14" },
    { "content-type": "application/json", "content-length": "99999999" },
    { "content-type": "text/plain", "content-length": "14" },
  ] as Record<string, string>[]) {
    const request = new Request("http://localhost/user/1", { method: "POST", headers })
    const { input } = await routeReader("/user/:id", false)(createEvent(request), { id: "1" })
    expect(input).toEqual({ id: "1" })
  }
})

test("a JSON body of a declared length is read without making its stream", async () => {
  const body = '{"name":"Ada"}'
  const request = new Request("http://localhost/user/1", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": String(body.length) },
    body,
  })
  let streams = 0
  Object.defineProperty(request, "body", { get: () => (streams++, null) })
  const { input } = await routeReader("/user/:id", false)(createEvent(request), { id: "1" })
  expect(input).toEqual({ id: "1", name: "Ada" })
  expect(streams).toBe(0)
})
