import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { redirect, setNavigateTarget } from "../redirect.ts"
import { createError } from "../error.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { createAsyncData } from "../async-data.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
import type { LoaderContext } from "../loader.ts"
import { createRouterApi } from "../router-api.ts"
import type { Middleware, MiddlewareRecord } from "../middleware.ts"
import { createRouteContext } from "../route-context.ts"
import { createActionRunner } from "../action-runner.ts"
import type { Handler } from "../server-function.ts"
import {
  assigned,
  bindNavigator,
  fnRedirect,
  install,
  jsonResponse,
  loadPage,
  makeNavigator,
  page,
  readPage,
  root,
  routesAnswer,
  settle,
  shownData,
  stubFetch,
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

const goLogin = serverFunctionStub<string, string>("feedfacefeedface", {
  method: "POST",
  url: "/_hamur/fn/feedfacefeedface",
})

interface SetupOptions {
  load?: Record<string, (ctx: Record<string, unknown> & { parent(): Promise<unknown>; signal: AbortSignal }) => unknown>
  read?: Record<string, (init: { signal: AbortSignal }) => unknown>
  shouldRefresh?: () => boolean
  payload?: NavigatorOptions["payload"]
  route?: NavigatorOptions["route"]
  data?: NavigatorOptions["data"]
  answer?: (url: URL) => Response | undefined
  middleware?: MiddlewareRecord[]
}

/** `/dash` has a server loader, `/dash/a` a shared one; `/s` and `/s/a` are shared. */
const loadSetup = (options: Omit<SetupOptions, "read"> = {}) => pagesSetup(options, "load")

/** The same pages, each with one read. */
const readSetup = (options: Omit<SetupOptions, "load"> = {}) => pagesSetup(options, "reads")

function pagesSetup(options: SetupOptions, by: "load" | "reads") {
  const runs: Record<string, number> = {}
  const log: string[] = []
  const sent: string[] = []
  const updates: Array<{ route: string; path: string; data: Record<string, unknown>; error?: unknown }> = []
  const shared = (name: string) => async () => ({
    load: async (ctx: unknown) => {
      runs[name] = (runs[name] ?? 0) + 1
      const own = options.load?.[name]
      return own ? own(ctx as never) : { from: name }
    },
  })
  const module = (name: string) => async () => ({
    default: name,
    ...(options.shouldRefresh ? { shouldRefresh: options.shouldRefresh } : {}),
  })
  const made = (name: string, path: string, children: LazyRoute[] = []): LazyRoute =>
    by === "load"
      ? { ...loadPage(name, path), sharedLoader: shared(name), component: module(name), children }
      : {
          ...readPage(name, path, async (_input, init) => {
            runs[name] = (runs[name] ?? 0) + 1
            const own = options.read?.[name]
            return own ? own(init) : { from: name }
          }),
          component: module(name),
          children,
        }
  const routes: LazyRoute[] = [
    ...(by === "load"
      ? [{ ...loadPage("dash", "/dash"), component: module("dash"), children: [made("dash-a", "/dash/a")] }]
      : []),
    made("s", "/s", [made("s-a", "/s/a")]),
    made("loop", "/loop"),
    made("u", "/u/:id"),
    page("login", "/login"),
    page("index", "/"),
  ]
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    errorPage: "E",
    payload: options.payload ?? { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    ...(options.route ? { route: options.route } : {}),
    ...(options.data ? { data: options.data } : {}),
    ...(options.middleware ? { middleware: options.middleware } : {}),
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          path: `${ctx.url.pathname}${ctx.url.search}`,
          data: shownData(ctx.payload),
          ...(ctx.payload.error ? { error: ctx.payload.error } : {}),
        }),
    },
    fetch: async (input) => {
      sent.push(input)
      const url = new URL(input, "http://localhost")
      const own = options.answer?.(url)
      if (own) return own
      if (url.pathname === "/sc/_payload.json")
        return jsonResponse({ route: "sc", data: { sc: { file: "sc" } }, state: {}, buildId: "b1" })
      if (url.pathname.endsWith("/_payload.json"))
        return jsonResponse({
          route: "s-a",
          data: {},
          reads: { s: { page: { file: "s" } }, "s-a": { page: { file: "s-a" } } },
          state: {},
          buildId: "b1",
        })
      const routes: Record<string, unknown> = {}
      if (url.pathname.startsWith("/dash")) routes.dash = { server: "dash" }
      if (url.pathname === "/cs") routes.cs = { server: "cs" }
      return routesAnswer(routes)
    },
  })
  return { runs, log, sent, updates, navigator }
}

test("a chain of shared routes loads with no data request: each load runs once and commits", async () => {
  const { runs, sent, updates, navigator } = loadSetup({
    load: { "s-a": async ({ parent }) => ({ parent: await parent() }) },
  })
  await navigator.navigate("/s/a")
  expect(sent).toEqual([])
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)).toEqual({
    route: "s-a",
    path: "/s/a",
    data: { s: { from: "s" }, "s-a": { parent: { from: "s" } } },
  })
})

test("refresh(key) re-runs the load with that dependency and only that one, with no request", async () => {
  const { runs, sent, updates, navigator } = loadSetup({
    load: {
      s: ({ depends }) => ((depends as (key: string) => void)("all"), { from: "s" }),
      "s-a": ({ depends }) => ((depends as (key: string) => void)("k:a"), { n: 1 }),
    },
  })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.refresh("k:a")
  expect(runs).toEqual({ s: 1, "s-a": 2 })
  await navigator.refresh(["all"])
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(sent).toEqual([])
  expect(updates.at(-1)!.path).toBe("/s/a")
})

test("a kept shared parent gives parent() the data on screen and does not run again", async () => {
  const { runs, sent, updates, navigator } = loadSetup({
    load: { "s-a": async ({ parent }) => ({ parent: await parent() }) },
  })
  await navigator.navigate("/s")
  await navigator.navigate("/s/a")
  expect(sent).toEqual([])
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)!.data).toEqual({ s: { from: "s" }, "s-a": { parent: { from: "s" } } })
})

test("a stub's redirect inside a shared load lands on /login with one history entry, even when the load swallows it", async () => {
  const calls = stubFetch(() => fnRedirect("/login"))
  const { sent, updates, navigator } = loadSetup({
    load: {
      "s-a": async () => {
        try {
          await goLogin("x")
        } catch {}
        return { swallowed: true }
      },
    },
  })
  const before = history.length
  await navigator.navigate("/s/a")
  await settle()
  expect(calls).toHaveLength(1)
  expect(sent).toEqual([])
  expect(location.href).toBe("http://localhost/login")
  expect(history.length).toBe(before + 1)
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a function that always redirects is stopped after the 20 redirects one navigation follows", async () => {
  let call = 0
  const calls = stubFetch(() => fnRedirect(++call % 2 ? "/loop?n=2" : "/loop"))
  const { updates, navigator } = readSetup({ read: { loop: ({ signal }) => goLogin("x", { signal }) } })
  await navigator.navigate("/loop").catch(() => {})
  await settle()
  expect(calls).toHaveLength(21)
  expect(updates.map((update) => update.route)).toEqual(["error"])
  expect(updates[0]!.error).toEqual(expect.objectContaining({ status: 500 }))
})

test("refresh() on a page with reads whose shouldRefresh answers false makes no call", async () => {
  const { runs, sent, navigator } = readSetup({ shouldRefresh: () => false })
  await navigator.navigate("/s/a")
  await navigator.refresh()
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(sent).toEqual([])
})

test("a superseded read never commits and its signal is aborted", async () => {
  let release: () => void = () => {}
  let signal: AbortSignal | undefined
  const { updates, navigator } = readSetup({
    read: {
      "s-a": async (ctx) => {
        signal = ctx.signal
        await new Promise<void>((resolve) => (release = resolve))
        return { late: true }
      },
    },
  })
  const first = navigator.navigate("/s/a").catch(() => {})
  await settle()
  await navigator.navigate("/login")
  release()
  await first
  await settle()
  expect(signal!.aborted).toBe(true)
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a throw from a read is a route error: the error page with its status, the URL stays", async () => {
  const { updates, navigator } = readSetup({
    read: {
      "s-a": () => {
        throw createError({ status: 403, message: "Nope" })
      },
    },
  })
  await navigator.navigate("/s/a").catch(() => {})
  expect(updates.at(-1)).toEqual(
    expect.objectContaining({ route: "error", error: { url: "/s/a", route: "s-a", status: 403, message: "Nope" } }),
  )
  expect(location.href).toBe("http://localhost/s/a")
})

test("on static output a page takes its reads from its _payload.json and never calls a handler", async () => {
  setPrerenderedData(true)
  setBuildId("b1")
  try {
    const { runs, sent, updates, navigator } = readSetup()
    await navigator.navigate("/s/a")
    expect(runs).toEqual({})
    expect(sent).toEqual(["/s/a/_payload.json?_b=b1"])
    expect(updates.at(-1)!.data).toEqual({ s: { file: "s" }, "s-a": { file: "s-a" } })
  } finally {
    setPrerenderedData(false)
    setBuildId(undefined)
  }
})

test("a prefetch sends each read once; the navigation uses that result once, a later one sends them again", async () => {
  const { runs, sent, navigator } = readSetup({ data: { staleReload: "blocking" } })
  await navigator.prefetch("/s/a")
  await settle()
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/login")
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(sent).toEqual([])
})

const userContext = createRouteContext<{ name: string } | null>("nav-user", null)

/** A global middleware that sets the user for each navigation and refresh, and loads of `s` and `s-a` that read it, or with `reads` those of `readSetup`; `answer` decides what the middleware returns on its run `n`. */
function contextSetup(options: { answer?: (n: number) => unknown; serverRendered?: boolean; reads?: boolean } = {}) {
  let count = 0
  const auth: Middleware = (_to, _from, ctx) => {
    ctx.context.set(userContext, { name: `ada ${++count}` })
    return options.answer?.(count)
  }
  const middleware: MiddlewareRecord[] = [{ name: "auth", load: async () => ({ default: auth }) }]
  const read = (ctx: Record<string, unknown>) => ({
    user: (ctx.context as LoaderContext["context"]).get(userContext)?.name,
  })
  if (!options.serverRendered)
    return { ...loadSetup({ middleware, load: { s: read, "s-a": read } }), middlewareRuns: () => count }
  history.replaceState(null, "", "/s/a")
  const setup = (options.reads ? readSetup : loadSetup)({
    middleware,
    ...(options.reads ? {} : { load: { s: read, "s-a": read } }),
    route: {
      name: "s-a",
      path: "/s/a",
      fullPath: "/s/a",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    payload: {
      route: "s-a",
      ...(options.reads
        ? { data: {}, reads: { s: { page: { user: "server" } }, "s-a": { page: { user: "server" } } } }
        : { data: { s: { user: "server" }, "s-a": { user: "server" } } }),
      state: {},
      config: {},
      serverRendered: true,
    },
  })
  return { ...setup, middlewareRuns: () => count }
}

test("a client navigation runs the middleware, whose value its loads read; a refresh runs it again", async () => {
  const { runs, updates, navigator } = contextSetup()
  await navigator.navigate("/s/a")
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 1" }, "s-a": { user: "ada 1" } })
  await navigator.refresh()
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 2" }, "s-a": { user: "ada 2" } })
})

test("a refresh of a server-rendered page runs its middleware, and the loads read the value it set", async () => {
  const { runs, updates, navigator, middlewareRuns } = contextSetup({ serverRendered: true })
  await navigator.refresh()
  expect(middlewareRuns()).toBe(1)
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)).toMatchObject({ route: "s-a", data: { s: { user: "ada 1" }, "s-a": { user: "ada 1" } } })
})

test("the refresh after a POST action on a server-rendered page runs the middleware before the loads", async () => {
  const { updates, navigator } = contextSetup({ serverRendered: true })
  const fn = Object.assign(async () => "ok", { method: "POST" }) as unknown as Handler<void, string>
  const runner = createActionRunner(fn, { options: () => ({}), refresh: () => navigator!.refresh() })
  await runner.run()
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 1" }, "s-a": { user: "ada 1" } })
})

test("a refresh whose middleware returns false keeps the page; one that redirects replaces the entry once", async () => {
  const kept = contextSetup({ serverRendered: true, reads: true, answer: () => false })
  await kept.navigator.refresh()
  expect(kept.runs).toEqual({})
  expect(kept.updates).toEqual([])
  expect(location.href).toBe("http://localhost/s/a")
  navigator?.destroy()
  const moved = contextSetup({
    serverRendered: true,
    reads: true,
    answer: (n) => (n === 1 ? redirect("/login") : undefined),
  })
  const length = history.length
  await moved.navigator.refresh()
  await settle()
  expect(moved.middlewareRuns()).toBe(2)
  expect(moved.runs).toEqual({})
  expect(location.href).toBe("http://localhost/login")
  expect(history.length).toBe(length)
  expect(moved.updates.map((update) => update.route)).toEqual(["login"])
})

test("a refresh whose middleware redirects to the same page ends at the redirect-loop error, not in a loop", async () => {
  const { updates, navigator, middlewareRuns } = contextSetup({
    serverRendered: true,
    reads: true,
    answer: () => redirect("/s/a"),
  })
  await navigator.refresh()
  await settle()
  expect(middlewareRuns()).toBeLessThan(5)
  expect(updates.at(-1)!.error).toMatchObject({
    status: 500,
    message: 'Redirect loop: "/s/a" was reached twice in one navigation',
  })
})

test("a refresh of a page with no route middleware sends only its reads", async () => {
  const { runs, updates, navigator } = readSetup({ read: { s: () => ({ n: 1 }) } })
  await navigator.navigate("/s")
  await navigator.refresh()
  expect(runs).toEqual({ s: 2 })
  expect(updates).toHaveLength(2)
})

test("a prefetched load that read the route context is not reused: the navigation runs it after its middleware", async () => {
  const { runs, updates, navigator } = contextSetup()
  const prefetched = await navigator.prefetch("/s/a")
  expect(prefetched).toMatchObject({
    type: "error",
    error: { message: 'Route context "nav-user" is not available while prefetching' },
  })
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 1" }, "s-a": { user: "ada 1" } })
})

test("prefetch(to, { data: false }) loads chunks only: no read is sent and a navigation sends it", async () => {
  const { runs, navigator } = readSetup()
  expect(await navigator.prefetch("/s/a", { data: false })).toEqual({ type: "chunks" })
  await settle()
  expect(runs).toEqual({})
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
})

test("prefetch of a page with reads returns loaded without their values, and the following navigate sends no second one", async () => {
  const { runs, updates, navigator } = readSetup()
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "loaded", data: {} })
  expect(await navigator.prefetch("/s/a")).toEqual(expect.objectContaining({ type: "loaded" }))
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)!.data).toEqual({ s: { from: "s" }, "s-a": { from: "s-a" } })
})

test("a held result is used once and expires after 30 seconds", async () => {
  const clock = spyOn(performance, "now")
  try {
    clock.mockReturnValue(1000)
    const { runs, navigator } = loadSetup({ data: { staleReload: "blocking" } })
    await navigator.prefetch("/s/a")
    await navigator.navigate("/login")
    clock.mockReturnValue(1000 + 30_000)
    await navigator.navigate("/s/a")
    expect(runs).toEqual({ s: 2, "s-a": 2 })
    clock.mockReturnValue(1000 + 30_001)
    await navigator.prefetch("/s/a")
    await navigator.navigate("/login")
    clock.mockReturnValue(1000 + 30_000 + 29_999)
    await navigator.navigate("/s/a")
    expect(runs).toEqual({ s: 3, "s-a": 3 })
    await navigator.navigate("/login")
    await navigator.navigate("/s/a")
    expect(runs).toEqual({ s: 4, "s-a": 4 })
  } finally {
    clock.mockRestore()
  }
})

test("prefetch returns redirect and error results of a read, never rejects, and holds neither", async () => {
  const { runs, navigator } = readSetup({
    read: {
      "s-a": () => {
        throw redirect("/login")
      },
      loop: () => {
        throw createError({ status: 403, message: "Nope" })
      },
    },
  })
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "redirect", location: "/login" })
  const error = await navigator.prefetch("/loop")
  expect(error).toEqual({ type: "error", error: expect.objectContaining({ status: 403, message: "Nope" }) })
  const before = runs["loop"]
  await navigator.prefetch("/loop")
  expect(runs["loop"]).toBe(before! + 1)
  const redirected = runs["s-a"]
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "redirect", location: "/login" })
  expect(runs["s-a"]).toBe(redirected! + 1)
})

test("loaded.data holds the loads that ran: a layout or parent the screen keeps is not in it", async () => {
  const { runs, navigator } = loadSetup()
  await navigator.navigate("/s")
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "loaded", data: { "s-a": { from: "s-a" } } })
  expect(runs).toEqual({ s: 1, "s-a": 1 })
})

test("a prefetch cancelled by a superseded navigation to the same page resolves skipped", async () => {
  let release: () => void = () => {}
  const { navigator } = loadSetup({
    load: {
      "s-a": () => new Promise((resolve) => (release = () => resolve({ late: true }))),
    },
  })
  const prefetched = navigator.prefetch("/s/a")
  await settle()
  const first = navigator.navigate("/s/a").catch(() => {})
  await settle()
  await navigator.navigate("/login")
  release()
  expect(await prefetched).toEqual({ type: "skipped" })
  await first
})

test("a prefetch of a URL a navigation is loading joins that load and runs none", async () => {
  let release: () => void = () => {}
  const { runs, navigator } = loadSetup({
    load: {
      "s-a": () => new Promise((resolve) => (release = () => resolve({ ok: true }))),
    },
  })
  const going = navigator.navigate("/s/a")
  await settle()
  const prefetched = navigator.prefetch("/s/a")
  await settle()
  release()
  await going
  expect(await prefetched).toEqual({ type: "loaded", data: { s: { from: "s" }, "s-a": { ok: true } } })
  expect(runs).toEqual({ s: 1, "s-a": 1 })
})

test("a route location that names no page or lacks a param resolves skipped", async () => {
  const { runs, navigator } = readSetup()
  expect(await navigator.prefetch({ name: "nope" } as never)).toEqual({ type: "skipped" })
  expect(await navigator.prefetch({ name: "u", params: {} } as never)).toEqual({ type: "skipped" })
  expect(runs).toEqual({})
})

test("prefetch returns chunks for a page without reads and skipped for a target that is no page", async () => {
  const { sent, navigator } = readSetup()
  expect(await navigator.prefetch("/login")).toEqual({ type: "chunks" })
  expect(await navigator.prefetch("https://other.example/s/a")).toEqual({ type: "skipped" })
  expect(await navigator.prefetch("/nowhere/at/all")).toEqual({ type: "skipped" })
  expect(sent).toEqual([])
})

test("the router's prefetch passes its options and resolves skipped on the server", async () => {
  const { runs, navigator } = readSetup()
  const router = createRouterApi({
    navigator,
    baseURL: "/",
    href: (to: unknown) => String(to),
    route: navigator.get() as never,
  } as never)
  expect(await router.prefetch("/s/a", { data: false })).toEqual({ type: "chunks" })
  expect(runs).toEqual({})
  expect(
    await createRouterApi({ baseURL: "/", href: (to: unknown) => String(to), route: {} as never } as never).prefetch(
      "/s/a",
    ),
  ).toEqual({ type: "skipped" })
})

function withNavigateTarget<T>(run: () => Promise<T>): Promise<T> {
  setNavigateTarget({ navigator: navigator!, href: (to) => String(to), origin: "http://localhost" })
  return run().finally(() => setNavigateTarget(undefined))
}

describe("a redirect from a server function handler carries document and replace", () => {
  const call = async (flags: { document?: true; replace?: true }) => {
    stubFetch(() => fnRedirect("/login", flags))
    const { navigator } = readSetup()
    await withNavigateTarget(async () => {
      const error = await goLogin("x").catch((reason) => reason)
      expect([error.to, error.document, error.replace]).toEqual(["/login", flags.document, flags.replace])
      await settle()
    })
    return navigator
  }

  test("document loads the target with location.assign", async () => {
    await call({ document: true })
    expect(assigned).toEqual(["http://localhost/login"])
  })

  test("document with replace loads the target with location.replace", async () => {
    await call({ document: true, replace: true })
    expect(assigned).toEqual(["replace http://localhost/login"])
  })

  test("replace alone replaces the history entry and loads no document", async () => {
    const replaced = spyOn(history, "replaceState")
    await call({ replace: true })
    expect(assigned).toEqual([])
    expect(replaced).toHaveBeenCalled()
    expect(location.href).toBe("http://localhost/login")
  })

  test("a plain redirect pushes the entry", async () => {
    const pushed = spyOn(history, "pushState")
    await call({})
    expect(assigned).toEqual([])
    expect(pushed).toHaveBeenCalled()
  })
})

test("the redirect of a superseded run's call is dropped and never reaches the read that replaced it", async () => {
  let answer: () => void = () => {}
  let releaseLoop: () => void = () => {}
  const answered = new Promise<void>((resolve) => (answer = resolve))
  const calls = stubFetch(() => answered.then(() => fnRedirect("/login")))
  const { updates, navigator } = readSetup({
    read: {
      "s-a": ({ signal }) => goLogin("x", { signal }),
      loop: () => new Promise((resolve) => (releaseLoop = () => resolve({ loop: true }))),
    },
  })
  await withNavigateTarget(async () => {
    const first = navigator.navigate("/s/a").catch(() => {})
    await settle()
    const second = navigator.navigate("/loop").catch(() => {})
    await settle()
    answer()
    await first
    await settle()
    releaseLoop()
    await second
    await settle()
  })
  expect(calls).toHaveLength(1)
  expect(location.href).toBe("http://localhost/loop")
  expect(updates.map((update) => update.route)).toEqual(["loop"])
})

test("a call the page makes while a read runs navigates to its own redirect", async () => {
  let release: () => void = () => {}
  const calls = stubFetch(() => fnRedirect("/login"))
  const { updates, navigator } = readSetup({
    read: { "s-a": () => new Promise((resolve) => (release = () => resolve({ late: true }))) },
  })
  await withNavigateTarget(async () => {
    const pending = navigator.navigate("/s/a").catch(() => {})
    await settle()
    await goLogin("click").catch(() => {})
    await settle()
    expect(location.href).toBe("http://localhost/login")
    release()
    await pending
    await settle()
  })
  expect(calls).toHaveLength(1)
  expect(location.href).toBe("http://localhost/login")
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a redirect from a data call of the committed page replaces that page, a click's call pushes", async () => {
  const calls = stubFetch(() => fnRedirect("/login"))
  const { navigator } = readSetup()
  const store = createAsyncData()
  await withNavigateTarget(async () => {
    await navigator.navigate("/s")
    const before = history.length
    await store.fetch("guard", ({ signal }) => goLogin("x", { signal }))
    await settle()
    expect(calls).toHaveLength(1)
    expect(location.href).toBe("http://localhost/login")
    expect(history.length).toBe(before)
    expect(store.redirected()).toEqual({ to: "/login", status: 302 })

    await navigator.navigate("/s")
    const clicked = history.length
    await goLogin("click").catch(() => {})
    await settle()
    expect(location.href).toBe("http://localhost/login")
    expect(history.length).toBe(clicked + 1)
  })
})

test("a call made after an await with the load's signal is held for the run", async () => {
  const calls = stubFetch(() => fnRedirect("/login"))
  const { updates, navigator } = loadSetup({
    load: {
      "s-a": async ({ signal }) => {
        await Promise.resolve()
        await goLogin("x", { signal }).catch(() => {})
        return { swallowed: true }
      },
    },
  })
  await navigator.navigate("/s/a")
  await settle()
  expect(calls).toHaveLength(1)
  expect(location.href).toBe("http://localhost/login")
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a read's redirect to another origin without external is a 500 and is not followed", async () => {
  const { updates, navigator } = readSetup({
    read: {
      "s-a": () => {
        throw redirect("https://evil.example/x")
      },
    },
  })
  await navigator.navigate("/s/a").catch(() => {})
  expect(assigned).toEqual([])
  expect(updates.at(-1)).toEqual(
    expect.objectContaining({ route: "error", error: expect.objectContaining({ status: 500 }) }),
  )
})

test("a prefetched shared run is dropped once the parent on screen changed since the prefetch", async () => {
  let version = 0
  const { runs, updates, navigator } = loadSetup({
    load: { s: () => ({ v: ++version }), "s-a": async ({ parent }) => ({ parent: await parent() }) },
  })
  await navigator.navigate("/s")
  await navigator.prefetch("/s/a")
  await settle()
  await navigator.navigate("/login")
  await navigator.navigate("/s")
  await navigator.navigate("/s/a")
  expect(runs["s-a"]).toBe(2)
  expect(updates.at(-1)!.data).toEqual({ s: { v: 2 }, "s-a": { parent: { v: 2 } } })
})
