import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { stringify } from "../../shared/serialize.ts"
import { navigatorReady, type Navigator } from "./index.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import type { LazyRoute } from "../routes.ts"
import type { LoaderModule } from "../loader.ts"
import {
  bindNavigator,
  install,
  makeNavigator,
  page,
  root,
  routesAnswer,
  stubFetch,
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

describe("route hooks", () => {
  function hookedPage(name: string, path: string, calls: string[], children: LazyRoute[] = []): LazyRoute {
    const record = (hook: string) => (route: { fullPath: string }) =>
      void calls.push(`${hook} ${name} ${route.fullPath}`)
    return {
      name,
      path,
      children,
      component: async () => ({
        default: name,
        onEnter: record("enter"),
        onStay: record("stay"),
        onLeave: record("leave"),
      }),
    }
  }

  function routeHookSetup(calls: string[], at = "/a/1") {
    history.replaceState(null, "", at)
    const routes = [
      hookedPage("dash", "/dash", calls, [hookedPage("dash-id", "/dash/:id", calls)]),
      hookedPage("a-id", "/a/:id", calls),
      hookedPage("b", "/b", calls),
    ]
    const params: Record<string, string> = at.startsWith("/a/") ? { id: at.split("/").at(-1)! } : {}
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "a-id", data: {} },
      route: {
        name: at.startsWith("/a/") ? "a-id" : "b",
        path: at,
        fullPath: at,
        params,
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({}),
    })
    return navigator
  }

  test("/a/1 → /a/2 calls onStay of a-id once and no onEnter; /a/2 → /b calls onLeave of a-id with the route it had", async () => {
    const calls: string[] = []
    const nav = routeHookSetup(calls)
    await nav.navigate("/a/2")
    expect(calls).toEqual(["stay a-id /a/2"])
    await nav.navigate("/b")
    expect(calls).toEqual(["stay a-id /a/2", "leave a-id /a/2", "enter b /b"])
  })

  test("a parent that stays with the same own params gets no onStay; leaving the chain runs onLeave innermost first", async () => {
    const calls: string[] = []
    const nav = routeHookSetup(calls, "/b")
    navigatorReady(nav)
    await Bun.sleep(1)
    calls.length = 0
    await nav.navigate("/dash/1")
    expect(calls).toEqual(["leave b /b", "enter dash /dash/1", "enter dash-id /dash/1"])
    calls.length = 0
    await nav.navigate("/dash/2")
    expect(calls).toEqual(["stay dash-id /dash/2"])
    calls.length = 0
    await nav.navigate("/dash/2?tab=x")
    expect(calls).toEqual(["stay dash /dash/2?tab=x", "stay dash-id /dash/2?tab=x"])
    calls.length = 0
    await nav.navigate("/b")
    expect(calls).toEqual(["leave dash-id /dash/2?tab=x", "leave dash /dash/2?tab=x", "enter b /b"])
  })

  test("the first page runs onEnter after it mounted; a shallow query change runs onStay", async () => {
    const calls: string[] = []
    const nav = routeHookSetup(calls)
    navigatorReady(nav)
    await Bun.sleep(1)
    expect(calls).toEqual(["enter a-id /a/1"])
    await nav.navigate("/a/1?x=1", { shallow: true })
    expect(calls).toEqual(["enter a-id /a/1", "stay a-id /a/1?x=1"])
  })

  test("a hook that throws is logged and the navigation still commits", async () => {
    history.replaceState(null, "", "/b")
    const logged: unknown[] = []
    const original = console.error
    console.error = (error: unknown) => void logged.push(error)
    try {
      navigator = makeNavigator({
        root,
        routes: [
          {
            name: "b",
            path: "/b",
            children: [],
            component: async () => ({
              default: "b",
              onLeave: () => {
                throw new Error("leave failed")
              },
            }),
          },
          page("plain", "/plain"),
        ],
        baseURL: "/",
        payload: { route: "b", data: {} },
        route: {
          name: "b",
          path: "/b",
          fullPath: "/b",
          params: {},
          query: {},
          search: {},
          hash: "",
          meta: {},
          matched: [],
        },
        adapter: { update: () => {} },
        fetch: async () => routesAnswer({}),
      })
      await navigator.navigate("/b?x=1")
      await navigator.navigate("/plain")
    } finally {
      console.error = original
    }
    expect(location.href).toBe("http://localhost/plain")
    expect(navigator.currentRoute.name).toBe("plain")
    expect(logged.map((error) => (error as Error).message)).toEqual(["leave failed"])
  })
})

describe("the status a handler sets reaches the navigation that called it", () => {
  const read = serverFunctionStub<number, string>("2123456789abcdef", {
    method: "GET",
    url: "/_hamur/fn/2123456789abcdef",
  })
  const valueAt = (status: number, value: unknown = "ok") =>
    new Response(stringify({ value }), {
      status,
      headers: { "content-type": "application/json", "x-hamur-fn": "value" },
    })
  const signalOf = (ctx: unknown) => (ctx as { signal: AbortSignal }).signal
  const statusRoutes = (gate?: Promise<void>): LazyRoute[] => [
    page("index", "/"),
    {
      ...page("tea", "/tea", true),
      sharedLoader: async (): Promise<LoaderModule> => ({ load: (ctx) => read(1, { signal: signalOf(ctx) }) }),
    },
    {
      ...page("fine", "/fine", true),
      sharedLoader: async (): Promise<LoaderModule> => ({ load: (ctx) => read(2, { signal: signalOf(ctx) }) }),
    },
    {
      ...page("late", "/late", true),
      sharedLoader: async (): Promise<LoaderModule> => ({
        load: async (ctx) => (await gate, read(3, { signal: signalOf(ctx) })),
      }),
    },
  ]
  function statusSetup(gate?: Promise<void>) {
    const shown: Array<{ route: string; status: unknown; data: unknown }> = []
    navigator = makeNavigator({
      root,
      routes: statusRoutes(gate),
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      app: testApp(),
      adapter: {
        update: (ctx) => void shown.push({ route: ctx.route.name, status: ctx.payload.status, data: ctx.payload.data }),
      },
    })
    return { shown, navigator }
  }

  test("a 2xx value keeps its value and its status; a 418 value is a status on the page, not an error; a 200 sets none", async () => {
    const { shown, navigator } = statusSetup()
    const statuses: Record<string, number> = { "1": 203, "2": 200 }
    stubFetch(({ url }) =>
      valueAt(
        statuses[new URL(url, "http://localhost").searchParams.get("input")!]!,
        `value ${new URL(url, "http://localhost").searchParams.get("input")}`,
      ),
    )
    await navigator.navigate("/tea")
    expect(shown.at(-1)).toEqual({ route: "tea", status: 203, data: { tea: "value 1" } })
    statuses["1"] = 418
    await navigator.navigate("/")
    await navigator.navigate("/tea?again")
    expect(shown.at(-1)).toEqual({ route: "tea", status: 418, data: { tea: "value 1" } })
    await navigator.navigate("/fine")
    expect(shown.at(-1)).toEqual({ route: "fine", status: undefined, data: { fine: "value 2" } })
  })

  test("an answer that comes after its navigation was replaced leaves the newer navigation's status alone", async () => {
    let open = () => {}
    const gate = new Promise<void>((resolve) => (open = resolve))
    const { shown, navigator } = statusSetup(gate)
    stubFetch(({ url }) => valueAt(url.includes("input=3") ? 418 : 200))
    const first = navigator.navigate("/late")
    await Bun.sleep(5)
    await navigator.navigate("/fine")
    open()
    await first
    await Bun.sleep(5)
    expect(shown.map((entry) => [entry.route, entry.status])).toEqual([["fine", undefined]])
  })
})
