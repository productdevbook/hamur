import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { redirect, setNavigateTarget } from "../redirect.ts"
import { createError } from "../error.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { createAsyncData } from "../async-data.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
import { createRouterApi } from "../router-api.ts"
import type { Middleware, MiddlewareRecord } from "../middleware.ts"
import {
  assigned,
  bindNavigator,
  fnRedirect,
  install,
  jsonResponse,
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
  read?: Record<string, (init: { signal: AbortSignal }) => unknown>
  shouldRefresh?: () => boolean
  payload?: NavigatorOptions["payload"]
  route?: NavigatorOptions["route"]
  data?: NavigatorOptions["data"]
  answer?: (url: URL) => Response | undefined
  middleware?: MiddlewareRecord[]
}

/** Pages with one read each; `/s/a` is below `/s`. */
function readSetup(options: SetupOptions = {}) {
  const runs: Record<string, number> = {}
  const sent: string[] = []
  const updates: Array<{ route: string; path: string; data: Record<string, unknown>; error?: unknown }> = []
  const module = (name: string) => async () => ({
    default: name,
    ...(options.shouldRefresh ? { shouldRefresh: options.shouldRefresh } : {}),
  })
  const made = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
    ...readPage(name, path, async (_input, init) => {
      runs[name] = (runs[name] ?? 0) + 1
      const own = options.read?.[name]
      return own ? own(init) : { from: name }
    }),
    component: module(name),
    children,
  })
  const routes: LazyRoute[] = [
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
      if (url.pathname.endsWith("/_payload.json"))
        return jsonResponse({
          route: "s-a",
          data: {},
          reads: { s: { page: { file: "s" } }, "s-a": { page: { file: "s-a" } } },
          state: {},
          buildId: "b1",
        })
      return routesAnswer({})
    },
  })
  return { runs, sent, updates, navigator }
}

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

/** `/s/a` rendered by the server, under a global middleware; `answer` decides what it returns on its run `n`. */
function middlewareSetup(answer: (n: number) => unknown) {
  let count = 0
  const auth: Middleware = () => answer(++count)
  history.replaceState(null, "", "/s/a")
  const setup = readSetup({
    middleware: [{ name: "auth", load: async () => ({ default: auth }) }],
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
      data: {},
      reads: { s: { page: { user: "server" } }, "s-a": { page: { user: "server" } } },
      state: {},
      config: {},
      serverRendered: true,
    },
  })
  return { ...setup, middlewareRuns: () => count }
}

test("a refresh whose middleware returns false keeps the page; one that redirects replaces the entry once", async () => {
  const kept = middlewareSetup(() => false)
  await kept.navigator.refresh()
  expect(kept.runs).toEqual({})
  expect(kept.updates).toEqual([])
  expect(location.href).toBe("http://localhost/s/a")
  navigator?.destroy()
  const moved = middlewareSetup((n) => (n === 1 ? redirect("/login") : undefined))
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
  const { updates, navigator, middlewareRuns } = middlewareSetup(() => redirect("/s/a"))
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
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "loaded" })
  expect(await navigator.prefetch("/s/a")).toEqual(expect.objectContaining({ type: "loaded" }))
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)!.data).toEqual({ s: { from: "s" }, "s-a": { from: "s-a" } })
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

test("a prefetch cancelled by a superseded navigation to the same page resolves skipped", async () => {
  let release: () => void = () => {}
  const { runs, updates, navigator } = readSetup({
    read: { "s-a": () => new Promise((resolve) => (release = () => resolve({ late: true }))) },
  })
  const prefetched = navigator.prefetch("/s/a")
  await settle()
  const first = navigator.navigate("/s/a").catch(() => {})
  await settle()
  await navigator.navigate("/login")
  release()
  expect(await prefetched).toEqual({ type: "skipped" })
  await first
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.map((update) => update.route)).toEqual(["login"])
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
