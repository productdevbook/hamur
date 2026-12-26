import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { setClientApp } from "./client-app.ts"
import { cacheDrops } from "./data.ts"
import { testApp } from "./navigator/test-helpers.ts"
import { runMiddleware } from "./middleware.ts"
import {
  hrefRedirect,
  isRedirect,
  isRewrite,
  navigateTo,
  navigateToHref,
  permanentRedirect,
  redirect,
  refreshData,
  resolveRedirect,
  rewrite,
  rewriteAppPath,
  rewriteLoopError,
  setNavigateTarget,
} from "./redirect.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const routes = [
  { name: "index", path: "/", children: [] },
  { name: "blog", path: "/blog", children: [{ name: "blog-slug", path: "/blog/:slug", children: [] }] },
]

test("a string target is unchanged: cleaned, with its status and external flag", () => {
  expect(redirect("/login")).toMatchObject({ to: "/login", status: 302, external: false })
  expect(redirect("/login", 301)).toMatchObject({ to: "/login", status: 301 })
  expect(redirect("https://docs.example.com/", { external: true })).toMatchObject({
    to: "https://docs.example.com/",
    external: true,
  })
  expect(redirect("/login")).not.toHaveProperty("location")
  expect(() => redirect("//evil.example/")).toThrow()
})

test("a route location is kept on the redirect with an empty target until it is resolved", () => {
  const value = redirect({ name: "blog-slug", params: { slug: "x" } }, 307)
  expect(isRedirect(value)).toBe(true)
  expect(value).toMatchObject({
    to: "",
    location: { name: "blog-slug", params: { slug: "x" } },
    status: 307,
    external: false,
  })
})

test("resolveRedirect turns a location into a based href", () => {
  const named = redirect({ name: "blog-slug", params: { slug: "x y" }, query: { a: "1" }, hash: "top" })
  expect(resolveRedirect(named, routes, "/").to).toBe("/blog/x%20y?a=1#top")
  expect(resolveRedirect(named, routes, "/docs/").to).toBe("/docs/blog/x%20y?a=1#top")
  expect(isRedirect(resolveRedirect(named, routes, "/"))).toBe(true)
  expect(resolveRedirect(named, routes, "/").status).toBe(302)
})

test("resolveRedirect puts a { query } location on the URL the browser shows, and leaves it relative without one", () => {
  const paged = redirect({ query: { page: 2 }, hash: "top" })
  const shown = new URL("http://localhost/docs/blog?page=1&tab=a#old")
  expect(resolveRedirect(paged, routes, "/docs/", shown).to).toBe("/docs/blog?page=2#top")
  expect(resolveRedirect(redirect({ query: {} }), routes, "/docs/", shown).to).toBe("/docs/blog")
  expect(resolveRedirect(paged, routes, "/", new URL("http://localhost//evil.test/x")).to).toBe(
    "/.//evil.test/x?page=2#top",
  )
  expect(resolveRedirect(paged, routes, "/docs/").to).toBe("?page=2#top")
  expect(resolveRedirect(hrefRedirect("?page=2#top"), routes, "/docs/", shown).to).toBe("/docs/blog?page=2#top")
  expect(resolveRedirect(redirect({ path: "/blog", query: { page: 2 } }), routes, "/docs/", shown).to).toBe(
    "/docs/blog?page=2",
  )
})

test("resolveRedirect puts a string app path under the base once; a URL, an external, a relative target and an href redirect stay", () => {
  const login = resolveRedirect(redirect("/login?next=1#x", 301), routes, "/docs/")
  expect(login.to).toBe("/docs/login?next=1#x")
  expect(login.status).toBe(301)
  expect(isRedirect(login)).toBe(true)
  expect(resolveRedirect(login, routes, "/docs/").to).toBe("/docs/login?next=1#x")
  expect(resolveRedirect(redirect("/"), routes, "/docs/").to).toBe("/docs/")
  expect(resolveRedirect(redirect("/docs/a"), routes, "/docs/").to).toBe("/docs/docs/a")
  expect(resolveRedirect(redirect("/login"), routes, "/").to).toBe("/login")
  expect(resolveRedirect(redirect("https://x.test/a", { external: true }), routes, "/docs/").to).toBe(
    "https://x.test/a",
  )
  expect(resolveRedirect(redirect("/elsewhere", { external: true }), routes, "/docs/").to).toBe("/elsewhere")
  expect(resolveRedirect(redirect("next"), routes, "/docs/").to).toBe("next")
  expect(resolveRedirect(hrefRedirect("/docs/a"), routes, "/docs/").to).toBe("/docs/a")
})

test("resolveRedirect throws for an unknown name or a missing param", () => {
  expect(() => resolveRedirect(redirect({ name: "nope" } as never), routes, "/")).toThrow(
    diagnostic("HAMUR_E3040", 'No route named "nope"'),
  )
  expect(() => resolveRedirect(redirect({ name: "blog-slug" } as never), routes, "/")).toThrow(
    'Route "blog-slug" needs the param "slug"',
  )
})

test("redirect takes a string or a location, not another value", () => {
  // @ts-expect-error a number is neither
  redirect(3)
  // @ts-expect-error a location needs a name
  redirect({ params: { slug: "x" } })
  expect(redirect({ name: "index" }).location).toEqual({ name: "index" })
})

test("permanentRedirect is redirect with status 308, keeping the target rules and the other options", () => {
  expect(permanentRedirect("/x")).toEqual(redirect("/x", 308))
  expect(isRedirect(permanentRedirect("/x"))).toBe(true)
  expect(permanentRedirect("https://x.test/a", { external: true, replace: true })).toMatchObject({
    to: "https://x.test/a",
    status: 308,
    external: true,
    replace: true,
  })
  expect(
    resolveRedirect(permanentRedirect({ name: "blog-slug", params: { slug: "x" } }), routes, "/docs/"),
  ).toMatchObject({ to: "/docs/blog/x", status: 308 })
  expect(resolveRedirect(permanentRedirect("/x"), routes, "/docs/").to).toBe("/docs/x")
  expect(() => permanentRedirect("//evil.example/")).toThrow()
  // @ts-expect-error the status is always 308
  permanentRedirect("/x", { status: 301 })
})

describe("navigateTo", () => {
  const calls: unknown[][] = []
  const target = {
    navigator: {
      navigate: async (...args: unknown[]) => void calls.push(["navigate", ...args]),
      replace: async (...args: unknown[]) => void calls.push(["replace", ...args]),
    },
    href: (to: unknown) => (typeof to === "string" ? (to.startsWith("/") ? `/base${to}` : to) : "/base/named"),
    origin: "http://localhost",
  }

  const reset = () => {
    setNavigateTarget(undefined)
    calls.length = 0
  }
  beforeEach(reset)
  afterEach(reset)

  test("throws a redirect where nothing navigates, with redirectCode", () => {
    let thrown: unknown
    try {
      navigateTo("/login", { redirectCode: 301 })
    } catch (error) {
      thrown = error
    }
    expect(isRedirect(thrown)).toBe(true)
    expect(thrown).toMatchObject({ to: "/login", status: 301 })
  })

  test("navigates and replaces on the client, under the base", async () => {
    setNavigateTarget(target)
    await navigateTo("/b")
    await navigateTo("/b", { replace: true })
    expect(calls).toEqual([
      ["navigate", "/base/b", { external: false }],
      ["replace", "/base/b", { external: false }],
    ])
  })

  test("hands the navigator the state, which the entry keeps and the target reads, on push and replace", async () => {
    setNavigateTarget(target)
    await navigateTo("/b", { state: { from: "old" } })
    await navigateTo("/b", { replace: true, state: { from: "old" } })
    expect(calls).toEqual([
      ["navigate", "/base/b", { external: false, state: { from: "old" } }],
      ["replace", "/base/b", { external: false, state: { from: "old" } }],
    ])
  })

  test("a redirect thrown on the server carries no state", () => {
    expect(() => navigateTo("/login", { state: { from: "old" } })).toThrow()
    try {
      navigateTo("/login", { state: { from: "old" } })
    } catch (error) {
      expect(error).not.toHaveProperty("state")
    }
  })

  test("hands the navigator a { query } location, which keeps the retained keys and drops the defaults", async () => {
    setNavigateTarget(target)
    await navigateTo({ query: { page: 2 } }, { replace: true })
    expect(calls).toEqual([["replace", { query: { page: 2 } }, { external: false }]])
  })

  test("before a resumed page started, navigateTo and navigateToHref call the start trigger's start and navigate once it made the navigator", async () => {
    const holder = globalThis as Record<string, unknown>
    let starts = 0
    holder.__hamur_start = () => {
      starts++
      setNavigateTarget(target as never)
      return Promise.resolve()
    }
    try {
      await navigateTo("/b", { replace: true })
      expect(starts).toBe(1)
      expect(calls).toEqual([["replace", "/base/b", { external: false }]])
      setNavigateTarget(undefined)
      await navigateToHref("/base/c")
      expect(starts).toBe(2)
      expect(calls.at(-1)).toEqual(["navigate", "/base/c", { external: false }])
    } finally {
      delete holder.__hamur_start
    }
  })

  test("a start that made no navigator leaves navigateTo resolved without navigating", async () => {
    const holder = globalThis as Record<string, unknown>
    holder.__hamur_start = () => Promise.resolve()
    try {
      await navigateTo("/b")
      expect(calls).toEqual([])
    } finally {
      delete holder.__hamur_start
    }
  })

  test("refreshData(key) refreshes that key, refreshData() the whole page, and nothing where nothing navigates", async () => {
    await refreshData()
    const refresh = async (...args: unknown[]) => void calls.push(["refresh", ...args])
    setNavigateTarget({ ...target, navigator: { ...target.navigator, refresh: refresh as never } })
    await refreshData("posts")
    await refreshData()
    expect(calls).toEqual([["refresh", "posts"], ["refresh"]])
  })

  test("before the first page has a navigator, refreshData() drops the data asked for so far; with a key, and on the server, it does nothing", async () => {
    const before = cacheDrops()
    await refreshData()
    expect(cacheDrops()).toBe(before)
    setClientApp(testApp())
    try {
      await refreshData("posts")
      expect(cacheDrops()).toBe(before)
      void refreshData()
      expect(cacheDrops()).toBe(before + 1)
    } finally {
      setClientApp(undefined)
    }
  })

  test("another origin needs external: true", async () => {
    setNavigateTarget(target)
    expect(() => navigateTo("https://x.example")).toThrow("external: true")
    await navigateTo("https://x.example", { external: true })
    expect(calls).toHaveLength(1)
  })

  test("a scheme app.linkProtocols does not list throws HamurError 400 on the client and where nothing navigates", () => {
    const blocked = expect.objectContaining({
      status: 400,
      message: 'Link target "javascript:…" blocked by app.linkProtocols',
    })
    expect(() => navigateTo(" JaVa\tScript:alert(1)", { external: true })).toThrow(blocked)
    setNavigateTarget(target)
    expect(() => navigateTo("javascript:alert(1)")).toThrow(blocked)
    expect(() => redirect("vbscript:x", { external: true })).toThrow(
      'Link target "vbscript:…" blocked by app.linkProtocols',
    )
    expect(calls).toEqual([])
  })

  test("throws the redirect while a route middleware runs, even on the client", async () => {
    setNavigateTarget(target)
    const records = [{ name: "m", global: true, load: async () => ({ default: () => navigateTo("/login") }) }]
    const result = await runMiddleware(records as never, [], { path: "/", matched: [], meta: {} } as never, undefined, {
      app: {},
    } as never)
    expect(result).toMatchObject({ to: "/login", status: 302 })
    expect(resolveRedirect(result as never, [], "/base/")).toMatchObject({ to: "/base/login", status: 302 })
    expect(calls).toEqual([])
  })

  test("a click during suspended middleware navigates independently of its later redirect", async () => {
    setNavigateTarget(target)
    const started = Promise.withResolvers<void>()
    const gate = Promise.withResolvers<void>()
    const step = async () => {
      started.resolve()
      await gate.promise
      return navigateTo("/login")
    }
    const result = runMiddleware(
      [{ name: "auth", load: async () => ({ default: step }) }],
      [],
      { path: "/", matched: [], meta: {} } as never,
      undefined,
      { app: {} } as never,
    )
    const saved = Object.getOwnPropertyDescriptor(globalThis, "event")
    await started.promise
    try {
      Object.defineProperty(globalThis, "event", { value: new Event("click"), configurable: true })
      await navigateTo("/b")
    } finally {
      if (saved) Object.defineProperty(globalThis, "event", saved)
      else Reflect.deleteProperty(globalThis, "event")
      gate.resolve()
    }
    expect(await result).toMatchObject({ to: "/login" })
    expect(calls).toEqual([["navigate", "/base/b", { external: false }]])
  })

  test("a middleware navigateTo keeps its document and replace instructions", async () => {
    setNavigateTarget(target)
    const step = () => navigateTo("/login", { document: true, replace: true })
    const result = await runMiddleware(
      [{ name: "auth", load: async () => ({ default: step }) }],
      [],
      { path: "/", matched: [], meta: {} } as never,
      undefined,
      { app: {} } as never,
    )
    expect(result).toMatchObject({ to: "/login", document: true, replace: true })
    expect(calls).toEqual([])
  })

  test("navigateToHref follows an href that already carries the base, and throws it unchanged where nothing navigates", async () => {
    let thrown: unknown
    try {
      navigateToHref("/base/login", { replace: true })
    } catch (error) {
      thrown = error
    }
    expect(resolveRedirect(thrown as never, [], "/base/")).toMatchObject({ to: "/base/login", replace: true })
    setNavigateTarget(target)
    await navigateToHref("/base/a")
    expect(() => navigateToHref("https://x.example/a")).toThrow("external: true")
    await navigateToHref("https://x.example/a", { replace: true, external: true, document: true })
    expect(calls).toEqual([
      ["navigate", "/base/a", { external: false }],
      ["replace", "https://x.example/a", { external: true, document: true }],
    ])
  })
})

test("navigateTo open calls window.open with the href, target and features (noopener and noreferrer unless named) and navigates nowhere; without a navigator it still throws the redirect", async () => {
  const calls: unknown[][] = []
  const opened: unknown[][] = []
  const saved = Object.getOwnPropertyDescriptor(globalThis, "open")
  Object.defineProperty(globalThis, "open", {
    value: (...args: unknown[]) => void opened.push(args),
    configurable: true,
    writable: true,
  })
  try {
    setNavigateTarget({
      navigator: {
        navigate: async () => void calls.push(["navigate"]),
        replace: async () => void calls.push(["replace"]),
      },
      href: (to) => (typeof to === "string" ? to : "/named"),
      origin: "http://localhost",
    })
    await navigateTo("/x", { open: { target: "_blank", windowFeatures: { noopener: true, width: 400 } } })
    await navigateTo("/y", { open: { target: "w", windowFeatures: { resizable: false } } })
    expect(() => navigateTo("https://x.example", { open: { target: "_blank" } })).toThrow("external: true")
    await navigateTo("https://x.example", { external: true, open: { target: "_blank" } })
    expect(opened).toEqual([
      ["/x", "_blank", "noopener=yes,width=400"],
      ["/y", "w", "noopener=yes,noreferrer=yes,resizable=no"],
      ["https://x.example", "_blank", "noopener=yes,noreferrer=yes"],
    ])
    await navigateTo("/z", { open: { target: "_blank", windowFeatures: { noopener: false } } })
    expect(opened.at(-1)).toEqual(["/z", "_blank", "noopener=no"])
    opened.pop()
    expect(calls).toEqual([])
    setNavigateTarget(undefined)
    expect(() => navigateTo("/x", { open: { target: "_blank" } })).toThrow()
    expect(opened).toHaveLength(3)
  } finally {
    setNavigateTarget(undefined)
    if (saved) Object.defineProperty(globalThis, "open", saved)
    else delete (globalThis as { open?: unknown }).open
  }
})

test("rewrite takes an app path or a route location, refuses anything else at the call, and is no redirect", () => {
  const plain = rewrite("/login?from=admin")
  expect(isRewrite(plain)).toBe(true)
  expect(isRedirect(plain)).toBe(false)
  expect(isRewrite(redirect("/login"))).toBe(false)
  expect(plain).toMatchObject({ to: "/login?from=admin" })
  expect(plain).not.toHaveProperty("status")
  expect(rewrite("/login", { status: 401 }).status).toBe(401)
  expect(rewriteAppPath(plain, routes)).toBe("/login?from=admin")
  expect(rewriteAppPath(rewrite("/a#top"), routes)).toBe("/a")
  const named = rewrite({ name: "blog-slug", params: { slug: "x y" }, query: { a: "1" }, hash: "top" })
  expect(named).toMatchObject({ to: "", location: { name: "blog-slug" } })
  expect(rewriteAppPath(named, routes)).toBe("/blog/x%20y?a=1")
  expect(() => rewriteAppPath(rewrite({ name: "nope" } as never), routes)).toThrow(
    diagnostic("HAMUR_E3040", 'No route named "nope"'),
  )
  for (const to of ["https://example.com/x", "//example.com/x", "x"])
    expect(() => rewrite(to as never)).toThrow(`rewrite target must be an app path; use a proxy rule for ${to}`)
})

test("a rewrite loop names each app path in order", () => {
  const error = rewriteLoopError(["/a", "/b", "/a"], 508)
  expect([error.status, error.statusText, error.message]).toEqual([508, "Loop Detected", "Rewrite loop: /a → /b → /a"])
  expect(rewriteLoopError(["/a", "/a"], 500).status).toBe(500)
})
