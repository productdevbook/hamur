import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { callOnce } from "../once.ts"
import { redirect, rewrite } from "../redirect.ts"
import { createFixedSource } from "../fixed-params.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import { routeStateOf } from "../../adapter/route-state.ts"
import type { ResolvedRoute } from "../../adapter/types.ts"
import { setReroute, type Reroute } from "../../shared/reroute.ts"
import {
  assigned,
  bindNavigator,
  browserReplaceState,
  install,
  makeNavigator,
  page,
  readPage,
  root,
  testApp,
  uninstall,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
})

describe("rewrites in the navigator", () => {
  type Shown = { route: string; path: string; mask?: string; error?: unknown }
  const rewriting = (to: string, status?: number) => () => rewrite(to, status === undefined ? {} : { status })
  const guarded = (name: string, path: string, middleware: () => unknown) => ({
    ...page(name, path),
    component: async () => ({ default: name, meta: { middleware: [middleware] } }),
  })

  function open(routes: LazyRoute[], options: Partial<NavigatorOptions> = {}) {
    const shown: Shown[] = []
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: {
        update: (ctx) =>
          void shown.push({
            route: ctx.route.name,
            path: ctx.route.path,
            mask: routeStateOf(ctx).mask,
            error: ctx.payload.error,
          }),
      },
      ...options,
    })
    return { shown, navigator }
  }

  for (const hop of ["redirect", "rewrite"]) {
    test("callOnce shares one navigation key across a " + hop + " and the destination", async () => {
      const app = testApp()
      const calls: string[] = []
      const run = (source: string) => callOnce(app, "seed", () => void calls.push(source), { mode: "navigation" })
      const { navigator } = open(
        [
          page("index", "/"),
          guarded("old", "/old", () => (hop === "redirect" ? redirect("/new") : rewrite("/new"))),
          page("new", "/new"),
        ],
        {
          app,
          middleware: [{ name: "global", load: async () => ({ default: (to: ResolvedRoute) => run(to.path) }) }],
          adapter: { update: () => run("page") },
        },
      )
      await navigator.navigate("/")
      await navigator.navigate("/old")
      expect(navigator.currentRoute.name).toBe("new")
      expect(calls).toEqual(["/", "/old"])
    })
  }

  test("a cancelled destination leaves the current page's callOnce keys alone", async () => {
    const app = testApp()
    const { navigator } = open([page("index", "/"), guarded("blocked", "/blocked", () => false)], { app })
    await navigator.navigate("/")
    let calls = 0
    const run = () => callOnce(app, "page", () => void calls++, { mode: "navigation" })
    await run()
    expect(await navigator.navigate("/blocked")).toEqual({ type: "cancelled" })
    await run()
    expect(calls).toBe(1)
  })

  test("a rewrite rule of the client path list renders its target under the URL asked for, without hamurMask; useRoute().mask is the URL", async () => {
    const { shown, navigator } = open([page("index", "/"), page("new-x", "/new/:x")], {
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/old/**", "/new/**"]] },
    })
    await navigator.navigate("/old/a?x=1")
    expect(location.href).toBe("http://localhost/old/a?x=1")
    expect(shown.at(-1)).toMatchObject({ route: "new-x", path: "/new/a", mask: "/old/a?x=1" })
    expect(navigator.currentRoute).toMatchObject({
      name: "new-x",
      path: "/new/a",
      params: { x: "a" },
      mask: "/old/a?x=1",
    })
    expect(history.state).not.toHaveProperty("hamurMask")
    expect(assigned).toEqual([])
    await navigator.navigate("/")
    expect(navigator.currentRoute).toMatchObject({ name: "index", mask: undefined })
  })

  test("a rewrite rule whose target the list does not carry is a full load", async () => {
    const { navigator } = open([page("index", "/"), page("beta", "/beta")], {
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/beta", null]] },
    })
    await navigator.navigate("/beta")
    expect(assigned).toEqual(["http://localhost/beta"])
  })

  test("route middleware returns rewrite(): the target's middleware and page run under the URL asked for; the status is ignored", async () => {
    const { shown, navigator } = open([
      page("index", "/"),
      page("login", "/login"),
      guarded("admin", "/admin", rewriting("/login", 401)),
    ])
    await navigator.navigate("/admin")
    expect(location.href).toBe("http://localhost/admin")
    expect(shown.at(-1)).toMatchObject({ route: "login", path: "/login", mask: "/admin" })
    expect(navigator.currentRoute.mask).toBe("/admin")
  })

  test("a read returns rewrite() and the navigator renders the target", async () => {
    const legacy = readPage("legacy", "/legacy", () => rewrite("/login"))
    const { shown, navigator } = open([page("index", "/"), page("login", "/login"), legacy])
    await navigator.navigate("/legacy")
    expect(location.href).toBe("http://localhost/legacy")
    expect(shown.at(-1)).toMatchObject({ route: "login", mask: "/legacy" })
  })

  test("a rewrite back to a path of the navigation is the error Rewrite loop, 500, naming each app path", async () => {
    const original = console.error
    console.error = () => {}
    try {
      const { shown, navigator } = open(
        [page("index", "/"), guarded("a", "/a", rewriting("/b")), guarded("b", "/b", rewriting("/a"))],
        { errorPage: "E" },
      )
      await navigator.navigate("/a")
      expect(shown.at(-1)).toMatchObject({
        route: "error",
        error: { status: 500, message: "Rewrite loop: /a → /b → /a" },
      })
    } finally {
      console.error = original
    }
  })

  test("a redirect back to the URL asked for, from the page a rewrite shows there, is a loop at once", async () => {
    const original = console.error
    console.error = () => {}
    try {
      let runs = 0
      const { shown, navigator } = open(
        [page("index", "/"), guarded("a", "/a", rewriting("/b")), guarded("b", "/b", () => (runs++, redirect("/a")))],
        { errorPage: "E" },
      )
      await navigator.navigate("/a")
      expect(runs).toBe(1)
      expect(shown.at(-1)).toMatchObject({
        route: "error",
        error: { status: 500, message: 'Redirect loop: "/a" was reached twice in one navigation' },
      })
    } finally {
      console.error = original
    }
  })

  test("a rule rest with an empty segment never fills //host: the navigator loads the document asked for, which the server answers 400", async () => {
    const { navigator } = open([page("index", "/"), page("new-x", "/new/:x")], {
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/en/**", "/**"]] },
    })
    await navigator.navigate("/en//evil.com/x")
    expect(assigned).toEqual(["http://localhost/en//evil.com/x"])
  })

  test("a redirect after a rewrite leaves the mask: the address bar shows the redirect's target", async () => {
    const { shown, navigator } = open(
      [page("index", "/"), page("login", "/login"), guarded("admin", "/admin", () => redirect("/login"))],
      { paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/dash", "/admin"]] } },
    )
    await navigator.navigate("/dash")
    expect(location.href).toBe("http://localhost/login")
    expect(shown.at(-1)).toMatchObject({ route: "login", path: "/login", mask: undefined })
    expect(navigator.currentRoute.mask).toBeUndefined()
  })

  test("a document the server rewrote starts on payload.rewrite with useRoute().mask the location", async () => {
    browserReplaceState.call(history, null, "", "/old/a")
    const at: ResolvedRoute = {
      name: "new-x",
      path: "/new/a",
      fullPath: "/new/a",
      params: { x: "a" },
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    }
    const { navigator } = open([page("index", "/"), page("new-x", "/new/:x")], {
      route: at,
      payload: { route: "new-x", data: {}, state: {}, config: {}, serverRendered: true, rewrite: "/new/a" },
    })
    expect(navigator.currentRoute).toMatchObject({ name: "new-x", path: "/new/a", mask: "/old/a" })
  })
})

describe("the reroute file in the navigator", () => {
  type Shown = { route: string; path: string; mask?: string }

  const index: ResolvedRoute = {
    name: "index",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  }

  function open(routes: LazyRoute[], reroute: Reroute | undefined, options: Partial<NavigatorOptions> = {}) {
    const shown: Shown[] = []
    setReroute(reroute)
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      route: index,
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: {
        update: (ctx) => void shown.push({ route: ctx.route.name, path: ctx.route.path, mask: routeStateOf(ctx).mask }),
      },
      ...options,
    })
    return { shown, navigator }
  }

  afterEach(() => setReroute(undefined))

  test("input maps the URL before matching: the target renders under the URL asked for, with the query, without hamurMask or a document load", async () => {
    const { shown, navigator } = open([page("index", "/"), page("about", "/about")], {
      input: (url) => (url.pathname === "/de/ueber-uns" ? "/about" : undefined),
    })
    await navigator.navigate("/de/ueber-uns?x=1")
    expect(location.href).toBe("http://localhost/de/ueber-uns?x=1")
    expect(shown.at(-1)).toMatchObject({ route: "about", path: "/about", mask: "/de/ueber-uns?x=1" })
    expect(history.state).not.toHaveProperty("hamurMask")
    expect(assigned).toEqual([])
    await navigator.navigate("/")
    expect(navigator.currentRoute).toMatchObject({ name: "index", mask: undefined })
  })

  test("an async input runs once per path and query; a failed one is asked again", async () => {
    let calls = 0
    let fail = true
    const { shown, navigator } = open([page("index", "/"), page("about", "/about")], {
      input: async (url) => {
        calls++
        if (url.pathname === "/flaky" && fail) throw new Error("flaky")
        return url.pathname === "/de" || url.pathname === "/flaky" ? "/about" : undefined
      },
    })
    const original = console.error
    console.error = () => {}
    try {
      await navigator.navigate("/de")
      await navigator.navigate("/")
      await navigator.navigate("/de")
      expect(calls).toBe(2)
      expect(shown.filter((entry) => entry.route === "about")).toHaveLength(2)
      await navigator.navigate("/flaky")
      expect(location.href).toBe("http://localhost/de")
      fail = false
      await navigator.navigate("/flaky")
      expect(shown.at(-1)).toMatchObject({ route: "about", mask: "/flaky" })
    } finally {
      console.error = original
    }
  })

  test("a throw from input cancels the navigation like abortNavigation(): the page and the address bar stay and no document loads", async () => {
    const { shown, navigator } = open([page("index", "/"), page("about", "/about")], {
      input: (url) => {
        if (url.pathname === "/boom") throw new Error("input refused")
      },
    })
    const original = console.error
    const logged: unknown[] = []
    console.error = (...args: unknown[]) => void logged.push(args)
    try {
      await navigator.navigate("/boom")
    } finally {
      console.error = original
    }
    expect(location.href).toBe("http://localhost/")
    expect(navigator.currentRoute.name).toBe("index")
    expect(shown.map((entry) => entry.route)).not.toContain("about")
    expect(assigned).toEqual([])
    expect(logged).not.toEqual([])
  })

  test("a target input maps under a redirect rule renders in place: like the server's target pass, a rewrite runs no redirect", async () => {
    const { shown, navigator } = open(
      [page("index", "/"), page("craft-post", "/craft/post/:slug")],
      {
        input: (url) => {
          const match = /^\/post\/([^/]+)$/.exec(url.pathname)
          if (url.hostname === "localhost" && match) return `/craft/post/${match[1]}`
        },
      },
      {
        paths: {
          server: [],
          public: [],
          proxy: [],
          redirect: ["/craft/**"],
          redirectWhen: { "/craft/**": [{ redirect: true, missing: [{ type: "host", value: ".*craft.*" }] }] },
        },
      },
    )
    await navigator.navigate("/post/x")
    expect(location.href).toBe("http://localhost/post/x")
    expect(shown.at(-1)).toMatchObject({ route: "craft-post", path: "/craft/post/x", mask: "/post/x" })
    expect(assigned).toEqual([])
  })

  test("prefetch takes the path input maps to: the target's chunks load, where an unmapped path is skipped", async () => {
    const { navigator } = open([page("index", "/"), page("about", "/about")], {
      input: (url) => (url.pathname === "/de/ueber-uns" ? "/about" : undefined),
    })
    expect(await navigator.prefetch("/de/ueber-uns")).toEqual({ type: "chunks" })
    expect(await navigator.prefetch("/de/nichts")).toEqual({ type: "skipped" })
  })

  test("navigate writes output first, then input maps it back: navigate(/tenants/acme/a) shows /a and renders the tenant page", async () => {
    const { shown, navigator } = open([page("index", "/"), page("tenant-a", "/tenants/:tenant/a")], {
      input: (url) => (url.pathname === "/a" ? "/tenants/acme/a" : undefined),
      output: (url) => {
        const match = /^\/tenants\/[^/]+(\/.*)$/.exec(url.pathname)
        if (match) return match[1] + url.search
      },
    })
    await navigator.navigate("/tenants/acme/a?x=1")
    expect(location.href).toBe("http://localhost/a?x=1")
    expect(shown.at(-1)).toMatchObject({ route: "tenant-a", path: "/tenants/acme/a", mask: "/a?x=1" })
  })
})

describe("a conditional redirect rule in the navigator", () => {
  function open(redirectWhen: NonNullable<NavigatorOptions["paths"]>["redirectWhen"]) {
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), page("craft", "/craft/:slug"), page("local", "/local/:slug")],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
      paths: { server: [], public: [], proxy: [], redirect: ["/craft/**", "/local/**"], redirectWhen },
    })
    return { updates, navigator }
  }

  test("a host condition that does not hold renders in place; one that holds loads the document, so the server redirects", async () => {
    const { updates, navigator } = open({
      "/craft/**": [{ redirect: true, has: [{ type: "host", value: ".*craft.*" }] }],
      "/local/**": [{ redirect: true, has: [{ type: "host", value: "localhost" }] }],
    })
    await navigator.navigate("/craft/a")
    expect(updates).toEqual(["/craft/a"])
    expect(assigned).toEqual([])
    await navigator.navigate("/local/a")
    expect(assigned).toEqual(["http://localhost/local/a"])
    expect(updates).toEqual(["/craft/a"])
  })

  test("a header or cookie condition is one the browser cannot read: the document loads", async () => {
    const { updates, navigator } = open({
      "/craft/**": [{ redirect: true, has: [{ type: "server" }] }],
      "/local/**": [{ redirect: true, has: [{ type: "host", value: "localhost" }] }],
    })
    await navigator.navigate("/craft/a")
    expect(assigned).toEqual(["http://localhost/craft/a"])
    expect(updates).toEqual([])
  })
})

test("a navigation to a value a dynamicParams = false route does not list shows the 404 without a document load, and a listed value navigates", async () => {
  const original = console.error
  const realFetch = globalThis.fetch
  const asked: string[] = []
  console.error = () => {}
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    return Response.json({ names: ["slug"], sets: [["a"]] })
  }) as unknown as typeof fetch
  try {
    const updates: string[] = []
    const app = testApp()
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), { ...page("blog-slug", "/blog/:slug"), fixedParams: true }],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      fixedParams: createFixedSource("/", "/_hamur/", "b1"),
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
    })
    await navigator.navigate("/blog/c")
    expect(updates).toEqual(["error"])
    expect(app.error!.get()).toMatchObject({ status: 404, message: "Page Not Found: /blog/c" })
    expect(assigned).toEqual([])
    await navigator.navigate("/blog/a")
    expect(updates).toEqual(["error", "blog-slug"])
    expect(app.error!.get()).toBeUndefined()
    expect(asked).toEqual(["/_hamur/params/b1/blog-slug.json"])
  } finally {
    globalThis.fetch = realFetch
    console.error = original
  }
})
