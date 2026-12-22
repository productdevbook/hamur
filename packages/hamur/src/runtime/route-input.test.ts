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
