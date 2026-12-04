import { expect, test } from "bun:test"
import { appendSetCookie, createForwardedCookies, withSetCookies } from "./cookie.ts"
import { createEvent } from "./event.ts"

test("appendSetCookie replaces an earlier line of the same name, Domain and Path and keeps the others", () => {
  const event = createEvent(new Request("http://localhost/"))
  appendSetCookie(event, "a=1; Path=/")
  appendSetCookie(event, "a=1; Path=/admin")
  appendSetCookie(event, "a=1; Domain=example.com; Path=/")
  appendSetCookie(event, "b=1; Path=/")
  appendSetCookie(event, "a=2; Path=/; HttpOnly")
  expect(event.response.headers.getSetCookie()).toEqual([
    "a=1; Path=/admin",
    "a=1; Domain=example.com; Path=/",
    "b=1; Path=/",
    "a=2; Path=/; HttpOnly",
  ])
})

test("forwarded cookies reach the response and the cookie header of a later call; Max-Age=0 and a past Expires remove one", () => {
  const event = createEvent(new Request("http://localhost/", { headers: { cookie: "keep=1; gone=2; old=3" } }))
  const cookies = createForwardedCookies(event)
  expect(cookies.header()).toBe("keep=1; gone=2; old=3")
  cookies.forward(
    [
      "fresh=a; Path=/",
      "gone=; Max-Age=0; Path=/",
      "old=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/",
      "keep=9; Path=/",
    ],
    "/api/x",
    "GET",
  )
  expect(cookies.header()).toBe("keep=9; fresh=a")
  expect(event.response.headers.getSetCookie()).toHaveLength(4)
})

test("a cookie one answer sets and deletes under another Domain is kept; a later answer deletes it", () => {
  const set = "s=new; Path=/"
  const legacy = "s=; Max-Age=0; Path=/; Domain=example.com"
  expect(withSetCookies("s=old", [set, legacy])).toBe("s=new")
  expect(withSetCookies("s=old", [legacy, set])).toBe("s=new")
  const cookies = createForwardedCookies(createEvent(new Request("http://localhost/")))
  cookies.forward([set], "/login", "POST")
  cookies.forward(["s=; Max-Age=0; Path=/"], "/logout", "POST")
  expect(cookies.header()).toBeNull()
})

test("a call the accept callback refuses adds nothing", () => {
  const event = createEvent(new Request("http://localhost/"))
  const seen: string[] = []
  const cookies = createForwardedCookies(event, (url, method) => (seen.push(`${method} ${url}`), false))
  cookies.forward(["a=1; Path=/"], "/api/late", "POST")
  expect(seen).toEqual(["POST /api/late"])
  expect(event.response.headers.has("set-cookie")).toBe(false)
  expect(cookies.header()).toBeNull()
})
