import { expect, test } from "bun:test"
import { createDocumentCookieJar, useCookie } from "./cookie.ts"

function jarOf(cookie = "") {
  const doc = { cookie }
  return { doc, app: { cookies: createDocumentCookieJar(doc) } }
}

test("an object is written as URI-encoded JSON and read back", () => {
  const { doc, app } = jarOf()
  const prefs = useCookie<{ theme: string }>("prefs", { app })
  prefs.set({ theme: "dark" })
  expect(doc.cookie).toContain("prefs=%7B%22theme%22%3A%22dark%22%7D")
  expect(prefs.get()).toEqual({ theme: "dark" })
})

test("a raw cookie that is not JSON reads as its string", () => {
  const { app } = jarOf("a=abc")
  expect(useCookie("a", { app }).get()).toBe("abc")
})

test("a string is written as a JSON string and reads back", () => {
  const { doc, app } = jarOf()
  const a = useCookie("a", { app })
  a.set("abc")
  expect(doc.cookie).toContain("a=%22abc%22")
  expect(a.get()).toBe("abc")
})

test("a malformed JSON value reads as the string", () => {
  const { app } = jarOf(`a=${encodeURIComponent("{")}`)
  expect(useCookie("a", { app }).get()).toBe("{")
})

test("default is returned when the cookie is absent and nothing is written until set", () => {
  const { doc, app } = jarOf()
  const counter = useCookie("n", { app, default: () => ({ n: 0 }) })
  expect(counter.get()).toEqual({ n: 0 })
  expect(counter.get()).toBe(counter.get())
  expect(doc.cookie).toBe("")
  counter.set({ n: 1 })
  expect(counter.get()).toEqual({ n: 1 })
  expect(doc.cookie).toContain("n=")
})

test("encode and decode replace the JSON codec", () => {
  const { doc, app } = jarOf()
  const raw = useCookie("a", { app, encode: String, decode: String })
  raw.set("abc")
  expect(doc.cookie).toContain("a=abc")
  expect(raw.get()).toBe("abc")
  const number = useCookie("b", { app: jarOf("b=12").app, encode: String, decode: String })
  expect(number.get()).toBe("12")
})

test("readonly makes set throw a TypeError", () => {
  const { doc, app } = jarOf("a=1")
  const ref = useCookie("a", { app, readonly: true })
  expect(() => ref.set(2 as never)).toThrow(expect.objectContaining({ code: "HAMUR_E3020" }))
  expect(doc.cookie).toBe("a=1")
})

test("cookie attributes still reach the jar and subscribers get the decoded value", () => {
  const { doc, app } = jarOf()
  const seen: unknown[] = []
  const ref = useCookie<{ a: number }>("x", { app, path: "/p", maxAge: 60 })
  ref.subscribe((value) => seen.push(value))
  ref.set({ a: 1 })
  expect(doc.cookie).toContain("Path=/p")
  expect(doc.cookie).toContain("Max-Age=60")
  expect(seen).toEqual([{ a: 1 }])
})
