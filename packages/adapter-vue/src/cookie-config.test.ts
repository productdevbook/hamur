import { describe, expect, test } from "bun:test"
import { createApp, effectScope, nextTick, watchEffect } from "vue"
import type { AppContext } from "hamur/app"
import { createAppContext, createHead, createState } from "hamur/adapter"
import { refreshCookie, useCookie, useRuntimeConfig } from "./index.ts"
import { AppKey } from "./context.ts"
import { createDocumentCookieJar } from "../../hamur/src/app/cookie.ts"

function setup(initial = "") {
  const doc = { cookie: initial }
  let subscribers = 0
  const jar = createDocumentCookieJar(doc)
  const counted = {
    ...jar,
    subscribe: (name: string, listener: (value: string | undefined) => void) => (
      subscribers++,
      ((stop) => () => (subscribers--, stop()))(jar.subscribe(name, listener))
    ),
  }
  const app = createAppContext({
    state: createState(),
    config: { public: { theme: { dark: false } } },
    head: createHead(),
    cookies: counted,
  })
  const host = createApp({})
  host.provide(AppKey, app)
  const scope = effectScope()
  const inScope = <R>(fn: () => R): R => scope.run(() => host.runWithContext(fn))!
  return { doc, app: app as AppContext, inScope, scope, subscribers: () => subscribers }
}

describe("refreshCookie", () => {
  test("a document.cookie write plus refreshCookie updates a useCookie ref and its effect", async () => {
    const { doc, app, inScope } = setup("a=1")
    const a = inScope(() => useCookie("a", { decode: String }))
    const seen: Array<string | undefined> = []
    inScope(() => watchEffect(() => void seen.push(a.value)))
    doc.cookie = "a=2"
    refreshCookie("a", { app } as never)
    await nextTick()
    expect(a.value).toBe("2")
    expect(seen).toEqual(["1", "2"])
  })

  test("stopping the scope removes the jar subscription", () => {
    const { inScope, scope, subscribers } = setup("a=1")
    inScope(() => {
      useCookie("a")
      useCookie("b")
    })
    expect(subscribers()).toBe(2)
    scope.stop()
    expect(subscribers()).toBe(0)
  })
})

describe("useCookie watch", () => {
  test("watch true writes the cookie when a property of an object value changes", async () => {
    const { doc, inScope } = setup(`prefs=${encodeURIComponent('{"theme":"light"}')}`)
    const prefs = inScope(() => useCookie<{ theme: string }>("prefs"))
    prefs.value!.theme = "dark"
    await nextTick()
    expect(decodeURIComponent(doc.cookie)).toContain('prefs={"theme":"dark"}')
  })

  test("a change that comes from the cookie is not written back", async () => {
    const writes: string[] = []
    const { doc, app, inScope } = setup(`prefs=${encodeURIComponent('{"n":1}')}`)
    const prefs = inScope(() => useCookie<{ n: number }>("prefs"))
    expect(prefs.value).toEqual({ n: 1 })
    Object.defineProperty(doc, "cookie", {
      get: () => `prefs=${encodeURIComponent('{"n":2}')}`,
      set: (line: string) => {
        writes.push(line)
      },
    })
    refreshCookie("prefs", { app } as never)
    await nextTick()
    await nextTick()
    expect(prefs.value).toEqual({ n: 2 })
    expect(writes).toEqual([])
  })

  test('watch "shallow" does not write on a property change, and assignment writes', async () => {
    const { doc, inScope } = setup(`prefs=${encodeURIComponent('{"theme":"light"}')}`)
    const prefs = inScope(() => useCookie<{ theme: string }>("prefs", { watch: "shallow" }))
    prefs.value!.theme = "dark"
    await nextTick()
    expect(decodeURIComponent(doc.cookie)).toContain('"theme":"light"')
    prefs.value = { theme: "blue" }
    expect(decodeURIComponent(doc.cookie)).toContain('"theme":"blue"')
  })

  test("watch false never writes: a property change and an assignment stay in the ref", async () => {
    const { doc, app, inScope } = setup(`prefs=${encodeURIComponent('{"theme":"light"}')}`)
    const before = doc.cookie
    const prefs = inScope(() => useCookie<{ theme: string }>("prefs", { watch: false }))
    prefs.value!.theme = "dark"
    await nextTick()
    prefs.value = { theme: "blue" }
    await nextTick()
    expect(doc.cookie).toBe(before)
    expect(prefs.value).toEqual({ theme: "blue" })
    doc.cookie = `prefs=${encodeURIComponent('{"theme":"green"}')}`
    refreshCookie("prefs", { app } as never)
    expect(prefs.value).toEqual({ theme: "green" })
  })

  test("after the scope stops, a property change no longer writes", async () => {
    const { doc, inScope, scope } = setup(`prefs=${encodeURIComponent('{"theme":"light"}')}`)
    const prefs = inScope(() => useCookie<{ theme: string }>("prefs"))
    scope.stop()
    prefs.value!.theme = "dark"
    await nextTick()
    expect(decodeURIComponent(doc.cookie)).toContain('"theme":"light"')
  })
})

describe("useRuntimeConfig", () => {
  test("public holds the config's nested keys", () => {
    const { inScope } = setup()
    const config = inScope(() => useRuntimeConfig())
    expect((config.public as { theme: { dark: boolean } }).theme.dark).toBe(false)
  })
})
