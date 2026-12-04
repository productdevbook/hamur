import { expect, test } from "bun:test"
import { refreshCookie, setCookieJar, useCookie } from "../app/cookie.ts"
import { createEvent } from "../server/event.ts"
import { createDocumentCookieJar } from "../app/cookie.ts"
import { createServerCookieJar } from "./cookie.ts"

type ChangeEvent = { changed?: Array<{ name: string }>; deleted?: Array<{ name: string }> }

function browserDoc(initial: Record<string, string> = {}, httpOnly: string[] = []) {
  const all = new Map(Object.entries(initial))
  return {
    all,
    get cookie() {
      return [...all]
        .filter(([name]) => !httpOnly.includes(name))
        .map(([name, value]) => `${name}=${value}`)
        .join("; ")
    },
    set cookie(line: string) {
      const [pair] = line.split(";")
      const [name, ...rest] = pair!.split("=")
      if (/Max-Age=0/.test(line)) all.delete(name!)
      else all.set(name!, rest.join("="))
    },
  }
}

function fakeCookieStore() {
  const listeners = new Set<(event: ChangeEvent) => void>()
  return {
    listeners,
    addEventListener: (_type: "change", listener: (event: ChangeEvent) => void) => void listeners.add(listener),
    fire: (event: ChangeEvent) => listeners.forEach((listener) => listener(event)),
  }
}

test("refreshCookie re-reads document.cookie and notifies the subscribers of a changed name only", () => {
  const doc = browserDoc({ a: "1", b: "1" })
  const app = { cookies: createDocumentCookieJar(doc) }
  const a = useCookie("a", { app, decode: String })
  const seenA: Array<string | undefined> = []
  const seenB: Array<string | undefined> = []
  a.subscribe((value) => seenA.push(value))
  useCookie("b", { app, decode: String }).subscribe((value) => seenB.push(value))
  doc.cookie = "a=2"
  expect(seenA).toEqual([])
  refreshCookie("a", { app })
  refreshCookie("a", { app })
  refreshCookie("b", { app })
  expect(seenA).toEqual(["2"])
  expect(seenB).toEqual([])
  expect(a.get()).toBe("2")
})

test("refreshCookie without an app uses the active jar, and does nothing on the server or without a jar", () => {
  const doc = browserDoc({ a: "1" })
  setCookieJar(createDocumentCookieJar(doc))
  const seen: Array<string | undefined> = []
  useCookie("a", { decode: String }).subscribe((value) => seen.push(value))
  doc.cookie = "a=2"
  refreshCookie("a")
  expect(seen).toEqual(["2"])
  setCookieJar(undefined)
  expect(() => refreshCookie("a")).not.toThrow()
  const server = {
    cookies: createServerCookieJar(createEvent(new Request("http://localhost/", { headers: { cookie: "a=1" } }))),
  }
  const onServer: Array<string | undefined> = []
  useCookie("a", { app: server, decode: String }).subscribe((value) => onServer.push(value))
  refreshCookie("a", { app: server })
  expect(onServer).toEqual([])
})

test("a cookie deleted outside the app notifies undefined", () => {
  const doc = browserDoc({ a: "1" })
  const app = { cookies: createDocumentCookieJar(doc) }
  const seen: Array<string | undefined> = []
  useCookie("a", { app, decode: String }).subscribe((value) => seen.push(value))
  doc.all.delete("a")
  refreshCookie("a", { app })
  expect(seen).toEqual([undefined])
})

test("an HttpOnly cookie is invisible to the client jar; refreshCookie and cookieStore events cannot expose it", () => {
  const doc = browserDoc({ sid: "secret", a: "1" }, ["sid"])
  const store = fakeCookieStore()
  const app = { cookies: createDocumentCookieJar(doc, store) }
  const sid = useCookie("sid", { app, decode: String })
  const seen: Array<string | undefined> = []
  sid.subscribe((value) => seen.push(value))
  expect(sid.get()).toBeUndefined()
  doc.all.set("sid", "rotated")
  refreshCookie("sid", { app })
  store.fire({ changed: [{ name: "sid" }] })
  expect(sid.get()).toBeUndefined()
  expect(seen).toEqual([])
})

test("the server request jar reads an HttpOnly cookie of the request and has no refresh", () => {
  const jar = createServerCookieJar(
    createEvent(new Request("http://localhost/", { headers: { cookie: "sid=secret" } })),
  )
  expect(jar.get("sid")).toBe("secret")
  expect(jar.refresh).toBeUndefined()
})

test("cookieStore change events reach useCookie subscribers for a change from another tab", () => {
  const doc = browserDoc({ theme: "light", other: "x" })
  const store = fakeCookieStore()
  const app = { cookies: createDocumentCookieJar(doc, store) }
  const seen: Array<string | undefined> = []
  useCookie("theme", { app, decode: String }).subscribe((value) => seen.push(value))
  doc.cookie = "theme=dark"
  store.fire({ changed: [{ name: "theme" }] })
  doc.all.delete("theme")
  store.fire({ deleted: [{ name: "theme" }] })
  store.fire({ changed: [{ name: "other" }] })
  expect(seen).toEqual(["dark", undefined])
})

test("the app's own write does not loop back through the cookieStore event", () => {
  const doc = browserDoc()
  const store = fakeCookieStore()
  const app = { cookies: createDocumentCookieJar(doc, store) }
  const theme = useCookie("theme", { app, decode: String, encode: String })
  const seen: Array<string | undefined> = []
  theme.subscribe((value) => seen.push(value))
  theme.set("dark")
  store.fire({ changed: [{ name: "theme" }] })
  store.fire({ changed: [{ name: "theme" }] })
  theme.set(undefined)
  store.fire({ deleted: [{ name: "theme" }] })
  expect(seen).toEqual(["dark", undefined])
})

test("without a cookieStore the jar still works and refreshCookie is the way in", () => {
  const doc = browserDoc({ a: "1" })
  const jar = createDocumentCookieJar(doc, undefined)
  const seen: Array<string | undefined> = []
  jar.subscribe("a", (value) => seen.push(value))
  doc.cookie = "a=2"
  expect(seen).toEqual([])
  jar.refresh!("a")
  expect(seen).toEqual(["2"])
})

test("the cookieStore listener is added once, and an unsubscribed name is never notified or kept", () => {
  const doc = browserDoc({ a: "1" })
  const store = fakeCookieStore()
  const jar = createDocumentCookieJar(doc, store)
  for (let i = 0; i < 50; i++) jar.subscribe("a", () => {})()
  expect(store.listeners.size).toBe(1)
  const seen: unknown[] = []
  jar.subscribe("a", (value) => seen.push(value))()
  doc.cookie = "a=2"
  jar.refresh!("a")
  store.fire({ changed: [{ name: "a" }] })
  expect(seen).toEqual([])
  const late: unknown[] = []
  jar.subscribe("a", (value) => late.push(value))
  jar.refresh!("a")
  expect(late).toEqual([])
  doc.cookie = "a=3"
  jar.refresh!("a")
  expect(late).toEqual(["3"])
})
