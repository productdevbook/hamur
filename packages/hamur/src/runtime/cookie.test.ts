import { expect, test } from "bun:test"
import type { AppContext } from "../app/app.ts"
import { setCookieJar, useCookie } from "../app/cookie.ts"
import { createEvent } from "../server/event.ts"
import { createDocumentCookieJar } from "../app/cookie.ts"
import { createServerCookieJar } from "./cookie.ts"
import { createAppHandler } from "./handler.ts"

const event = (cookie?: string) => createEvent(new Request("http://localhost/", cookie ? { headers: { cookie } } : {}))

test("the server jar reads the request cookie and reads back its own write", () => {
  const e = event("theme=dark; n=%C3%A7")
  const jar = createServerCookieJar(e)
  expect(jar.get("theme")).toBe("dark")
  expect(jar.get("n")).toBe("ç")
  expect(jar.get("missing")).toBeUndefined()
  jar.set("theme", "light", { httpOnly: true })
  expect(jar.get("theme")).toBe("light")
  expect(e.response.headers.getSetCookie()).toEqual(["theme=light; Path=/; HttpOnly"])
  jar.set("theme", undefined)
  expect(jar.get("theme")).toBeUndefined()
  expect(e.response.headers.getSetCookie()).toEqual([
    "theme=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/",
  ])
})

test("names like constructor and __proto__ are cookies, not Object.prototype members", () => {
  const jar = createServerCookieJar(event("__proto__=p"))
  expect(jar.get("__proto__")).toBe("p")
  expect(jar.get("constructor")).toBeUndefined()
  expect(jar.get("toString")).toBeUndefined()
})

test("useCookie on the server uses the app's jar and notifies subscribers", () => {
  const app = { cookies: createServerCookieJar(event("a=1")) }
  const ref = useCookie("a", { app, maxAge: 60, encode: String, decode: String })
  const seen: Array<string | undefined> = []
  const stop = ref.subscribe((value) => seen.push(value))
  expect(ref.get()).toBe("1")
  ref.set("2")
  stop()
  ref.set("3")
  expect(seen).toEqual(["2"])
  expect(useCookie("a", { app, decode: String }).get()).toBe("3")
})

test("useCookie without an app context throws on the server", () => {
  setCookieJar(undefined)
  expect(() => useCookie("a")).toThrow("needs the app context")
})

test("the document jar reads and writes document.cookie and is the client default", () => {
  const writes: string[] = []
  let current = "x=1; y=two"
  const doc = {
    get cookie() {
      return current
    },
    set cookie(value: string) {
      writes.push(value)
    },
  }
  setCookieJar(createDocumentCookieJar(doc))
  const ref = useCookie("y", { sameSite: "lax" })
  expect(ref.get()).toBe("two")
  ref.set("three")
  ref.set(undefined)
  expect(writes).toEqual([
    "y=%22three%22; Path=/; SameSite=Lax",
    "y=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax",
  ])
  current = ""
  expect(ref.get()).toBeUndefined()
  setCookieJar(undefined)
})

test("a cookie set while rendering reaches the response's set-cookie and the request cookie is read", async () => {
  const seen: Array<string | undefined> = []
  const handler = createAppHandler({
    routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "x" }) }],
    adapter: {
      render: async (ctx) => {
        const visits = useCookie("visits", { app: ctx.app as AppContext, encode: String, decode: String })
        seen.push(visits.get())
        visits.set(String(Number(visits.get() ?? 0) + 1))
        return { body: "" }
      },
    },
    rootId: "r",
    errorPage: "E",
  })
  const first = await handler.fetch(new Request("http://localhost/"))
  const second = await handler.fetch(new Request("http://localhost/", { headers: { cookie: "visits=4" } }))
  expect(seen).toEqual([undefined, "4"])
  expect(first.headers.getSetCookie()).toEqual(["visits=1; Path=/"])
  expect(second.headers.getSetCookie()).toEqual(["visits=5; Path=/"])
})
