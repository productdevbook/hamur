import { expect, test } from "bun:test"
import { useCookie } from "../app/cookie.ts"
import { createDocumentCookieJar } from "../app/cookie.ts"

test("a subscriber that joined after a change still gets the change back", () => {
  const doc = { cookie: "a=A" }
  const app = { cookies: createDocumentCookieJar(doc) }
  const layout = useCookie("a", { app, decode: String })
  let layoutValue = layout.get()
  layout.subscribe((value) => (layoutValue = value))
  doc.cookie = "a=B"
  const page = useCookie("a", { app, decode: String })
  let pageValue = page.get()
  page.subscribe((value) => (pageValue = value))
  doc.cookie = "a=A"
  app.cookies.refresh!("a")
  expect(pageValue).toBe("A")
  expect(layoutValue).toBe("A")
})

test("a stale subscriber is brought up to date by a refresh even when another one is current", () => {
  const doc = { cookie: "a=A" }
  const jar = createDocumentCookieJar(doc)
  const seen: Array<string | undefined> = []
  jar.subscribe("a", (value) => seen.push(value))
  doc.cookie = "a=B"
  jar.subscribe("a", () => {})
  jar.refresh!("a")
  expect(seen).toEqual(["B"])
})

test("a write the browser drops is corrected by the next refresh", () => {
  const doc = { cookie: "a=A" }
  const reject = {
    get cookie() {
      return doc.cookie
    },
    set cookie(_line: string) {},
  }
  const jar = createDocumentCookieJar(reject)
  const cookie = useCookie("a", { app: { cookies: jar }, decode: String, encode: String })
  let shown = cookie.get()
  cookie.subscribe((value) => (shown = value))
  cookie.set("Z")
  expect(shown).toBe("Z")
  jar.refresh!("a")
  expect(shown).toBe("A")
})
