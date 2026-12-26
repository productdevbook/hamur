import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cacheDrops } from "./data.ts"
import { stringify } from "../shared/serialize.ts"
import { setFunctionPage } from "./function-page.ts"
import { inMiddleware, isRedirect, setNavigateTarget } from "./redirect.ts"
import { asyncDataArguments, type StubOptions } from "./server-function.ts"
import { serverFunctionStub } from "./server-function-call.ts"
import { serverLiveStub } from "./server-function-live.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const handler = (() => 1) as () => number
Object.defineProperty(handler, Symbol.for("hamur.function"), { value: true })
const fetcher = async () => 1

describe("asyncDataArguments", () => {
  test("a string key, a getter key and a handler pass through as written", () => {
    const getter = () => "k"
    expect(asyncDataArguments("useAsyncData", ["k", fetcher, { lazy: true }])).toEqual(["k", fetcher, { lazy: true }])
    expect(asyncDataArguments("useAsyncData", [getter, fetcher])).toEqual([getter, fetcher, undefined])
    expect(asyncDataArguments("useAsyncData", [handler, { id: 1 }])).toEqual([handler, { id: 1 }, undefined])
    expect(asyncDataArguments("useAsyncData", [handler, undefined, { lazy: true }])).toEqual([
      handler,
      undefined,
      { lazy: true },
    ])
  })

  test("a key of the library, such as a Vue ref, is a key only when the adapter names it", () => {
    const ref = { __v_isRef: true }
    const isRef = (value: unknown) => (value as { __v_isRef?: boolean } | null)?.__v_isRef === true
    expect(asyncDataArguments("useAsyncData", [ref, fetcher], isRef)).toEqual([ref, fetcher, undefined])
    expect(() => asyncDataArguments("useAsyncData", [ref, fetcher])).toThrow("useAsyncData() needs a key")
  })

  test("a plain function without a key throws, named for the function", () => {
    expect(() => asyncDataArguments("useAsyncData", [fetcher])).toThrow(
      diagnostic(
        "HAMUR_E3066",
        'useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
      ),
    )
    expect(() => asyncDataArguments("useAsyncData", [fetcher, { lazy: true }])).toThrow(
      diagnostic(
        "HAMUR_E3066",
        'useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
      ),
    )
    expect(() => asyncDataArguments("useLazyAsyncData", [fetcher])).toThrow(
      diagnostic(
        "HAMUR_E3066",
        'useLazyAsyncData() needs a key when its first argument is not a handler: useLazyAsyncData("name", fn)',
      ),
    )
  })
})

describe("the redirect of an answer", () => {
  const restores: Array<() => void> = []
  afterEach(() => {
    for (const restore of restores.splice(0)) restore()
    setFunctionPage(undefined)
    setNavigateTarget(undefined)
  })

  function page(kind: string, body: object, hold?: (to: string) => boolean, sent?: () => void) {
    const calls: unknown[][] = []
    const started = { navigations: 3 }
    const fetched = spyOn(globalThis, "fetch").mockImplementation((async () => {
      sent?.()
      await Promise.resolve()
      return new Response(stringify(body), { headers: { "x-hamur-fn": kind } })
    }) as unknown as typeof fetch)
    restores.push(() => fetched.mockRestore())
    const noted =
      (name: string) =>
      async (...args: unknown[]): Promise<undefined> =>
        void calls.push([name, ...args])
    setNavigateTarget({
      navigator: { navigate: noted("navigate"), replace: noted("replace") },
      href: (to) => String(to),
      origin: "http://localhost/",
    })
    setFunctionPage({
      ...(hold ? { redirectHold: () => hold } : {}),
      navigations: () => started.navigations,
      openRedirect: noted("openRedirect"),
      refreshAfterNavigation: noted("refreshAfterNavigation"),
    })
    return { calls, started }
  }
  const call = (options: Partial<StubOptions> = {}): Promise<any> =>
    serverFunctionStub("fn", { method: "POST", url: "/_hamur/fn/fn", ...options })("x").catch((error) => error)

  test("only a handler called by middleware leaves its redirect to the step", async () => {
    const { calls } = page("redirect", { redirect: "/posts" })
    const outside = call()
    await inMiddleware(async () => {
      await outside
      await call()
    })
    expect(calls).toEqual([["openRedirect", "/posts", { external: false, replace: false }]])
  })

  for (const batch of [false, true]) {
    test("a page call follows a redirect after the suspended step ends, batch " + batch, async () => {
      const { calls } = batch
        ? page("batch", { results: [{ redirect: "/posts" }] })
        : page("redirect", { redirect: "/posts" })
      const gate = Promise.withResolvers<void>()
      const step = inMiddleware(() => gate.promise)
      const pending = call({ batch })
      gate.resolve()
      await step
      await inMiddleware(async () => {
        await pending
      })
      expect(calls).toEqual([["openRedirect", "/posts", { external: false, replace: false }]])
    })
  }

  test("a batched middleware write invalidates reads without following its redirect", async () => {
    const { calls } = page("batch", { results: [{ redirect: "/login" }] })
    const before = cacheDrops()
    await inMiddleware(() => call({ batch: true }))
    expect(calls).toEqual([])
    expect(cacheDrops()).toBe(before + 1)
  })

  test("a batch redirect claimed by middleware leaves the next one to the browser", async () => {
    const { calls } = page("batch", { results: [{ redirect: "/a" }, { redirect: "/b" }] })
    const first = inMiddleware(() => call({ batch: true }))
    let second!: Promise<unknown>
    await inMiddleware(async () => {
      second = call({ batch: true })
    })
    await Promise.all([first, second])
    expect(calls).toEqual([["openRedirect", "/b", { external: false, replace: false }]])
  })

  test("opens the page for a call that may write, and navigates for a GET call", async () => {
    const { calls } = page("redirect", { redirect: "/posts", replace: true })
    expect(isRedirect(await call())).toBe(true)
    expect(calls).toEqual([["openRedirect", "/posts", { external: false, replace: true }]])
    calls.length = 0
    expect(isRedirect(await call({ method: "GET" }))).toBe(true)
    expect(calls).toEqual([["replace", "/posts", { external: false }]])
  })

  test("to another origin is followed when the handler gave external: true, and refused without it", async () => {
    const { calls } = page("redirect", { redirect: "https://pay.example/c/1", external: true })
    expect(await call()).toMatchObject({ to: "https://pay.example/c/1", external: true })
    expect(calls).toEqual([["openRedirect", "https://pay.example/c/1", { external: true, replace: false }]])
    const refused = page("redirect", { redirect: "https://evil.example/" })
    const logged = spyOn(console, "error").mockImplementation(() => {})
    restores.push(() => logged.mockRestore())
    await call()
    expect(refused.calls).toEqual([])
    expect(logged).toHaveBeenCalledTimes(1)
  })

  test("with a navigation started since the call only refreshes the page, and does nothing for a GET call", async () => {
    const { calls, started } = page("redirect", { redirect: "/posts" })
    const written = call()
    started.navigations++
    expect(isRedirect(await written)).toBe(true)
    expect(calls).toEqual([["refreshAfterNavigation"]])
    calls.length = 0
    const read = call({ method: "GET" })
    started.navigations++
    expect(isRedirect(await read)).toBe(true)
    expect(calls).toEqual([])
  })

  test("an aborted batch call leaves the redirect to the next caller", async () => {
    const controller = new AbortController()
    const { calls } = page("batch", { results: [{ redirect: "/a" }, { redirect: "/b" }] }, undefined, () =>
      controller.abort(),
    )
    const run = serverFunctionStub("fn", { method: "POST", url: "/_hamur/fn/fn", batch: true })
    const results = await Promise.allSettled([run("a", { signal: controller.signal }), run("b")])
    expect(results[0]).toMatchObject({ status: "rejected", reason: controller.signal.reason })
    expect(calls).toEqual([["openRedirect", "/b", { external: false, replace: false }]])
  })

  test("an aborted batch write still invalidates reads when it returns a redirect", async () => {
    const controller = new AbortController()
    const { calls } = page("batch", { results: [{ redirect: "/a" }, { value: 1 }] }, undefined, () =>
      controller.abort(),
    )
    const run = serverFunctionStub("fn", { method: "POST", url: "/fn", batch: true })
    const before = cacheDrops()
    await Promise.allSettled([run("a", { signal: controller.signal }), run("b")])
    expect(calls).toEqual([])
    expect(cacheDrops()).toBe(before + 1)
  })

  test("a settled batch releases the caller's abort listener", async () => {
    page("batch", { results: [{ value: 1 }] })
    const { signal } = new AbortController()
    const removed = spyOn(signal, "removeEventListener")
    await serverFunctionStub("fn", { method: "POST", url: "/fn", batch: true })("x", { signal })
    expect(removed).toHaveBeenCalledWith("abort", expect.any(Function))
  })

  test("live requests share only matching headers and send the snapshot from the call", async () => {
    const sent: string[] = []
    const fetched = spyOn(globalThis, "fetch").mockImplementation((async (_url, init) => {
      sent.push(new Headers(init?.headers).get("accept-language")!)
      return Response.json({}, { status: 400 })
    }) as typeof fetch)
    restores.push(() => fetched.mockRestore())
    const feed = serverLiveStub("feed", { url: "/feed", method: "GET", live: true })
    const headers = new Headers({ "Accept-Language": "en" })
    const en = feed("a", { headers })
    headers.set("accept-language", "fr")
    const fr = feed("a", { headers })
    expect(en).toBe(feed("a", { headers: { "accept-language": "en" } }))
    await Promise.allSettled([en, fr])
    expect(sent.sort()).toEqual(["en", "fr"])
  })

  test("in a batch is followed once, for the first call that has one", async () => {
    const { calls, started } = page("batch", { results: [{ redirect: "/a" }, { redirect: "/b" }] })
    const batch = () => Promise.all([call({ batch: true }), call({ batch: true })])
    expect((await batch()).map((error) => error.to)).toEqual(["/a", "/b"])
    expect(calls).toEqual([["openRedirect", "/a", { external: false, replace: false }]])
    calls.length = 0
    const left = batch()
    started.navigations++
    await left
    expect(calls).toEqual([["refreshAfterNavigation"]])
  })

  test("of a call a read makes stays held for that read", async () => {
    const held: string[] = []
    const { calls, started } = page("redirect", { redirect: "/posts" }, (to) => (held.push(to), true))
    const written = call()
    started.navigations++
    await written
    expect(held).toEqual(["/posts"])
    expect(calls).toEqual([])
  })
})
