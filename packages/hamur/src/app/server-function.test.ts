import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { stringify } from "../shared/serialize.ts"
import { setFunctionPage } from "./function-page.ts"
import { isRedirect, setNavigateTarget } from "./redirect.ts"
import { asyncDataArguments, type StubOptions } from "./server-function.ts"
import { serverFunctionStub } from "./server-function-call.ts"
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

  function page(kind: string, body: object, hold?: (to: string) => boolean) {
    const calls: unknown[][] = []
    const started = { navigations: 3 }
    const fetched = spyOn(globalThis, "fetch").mockImplementation((async () => {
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
