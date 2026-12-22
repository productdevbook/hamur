import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { stringify } from "../../shared/serialize.ts"
import { rewrite } from "../redirect.ts"
import { createFixedSource } from "../fixed-params.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import type { AppContext } from "../app.ts"
import { createState } from "../state.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import { emptyClientPaths } from "../client-paths.ts"
import type { LazyRoute } from "../routes.ts"
import {
  assigned,
  bindNavigator,
  entry,
  g,
  idle,
  install,
  installHead,
  jsonResponse,
  loadPage,
  makeNavigator,
  page,
  payloadAnswer,
  pop,
  prefetchSetup,
  root,
  routes,
  routesAnswer,
  settle,
  setup,
  shownData,
  staticCleanup,
  testApp,
  uninstall,
  until,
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

function staticSetup(
  update: (ctx: { route: { name: string }; payload: { data?: unknown } }, app: AppContext) => void | Promise<void>,
  respond: (url: string) => Promise<Response>,
) {
  setPrerenderedData(true)
  setBuildId("b1")
  const calls: string[] = []
  const requests: string[] = []
  const app = testApp({ state: createState({ kept: "client" }) })
  app.hooks!.hook("page:finish", (route) => void calls.push(`finish:${route.name}:${app.asyncData!.hydrating}`))
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: {},
    app,
    adapter: { update: (ctx) => update(ctx as never, app) },
    fetch: async (input) => (requests.push(input), respond(input)),
  })
  return { calls, requests, app, navigator }
}

test("a static navigation reads the payload file of a page without a loader and restores $async and new state keys before update", async () => {
  try {
    const seen: unknown[] = []
    const { calls, requests, app, navigator } = staticSetup(
      (ctx, app) => {
        seen.push({
          hydrating: app.asyncData!.hydrating,
          k: app.asyncData!.get("k")?.data,
          kept: app.state.get("kept"),
          fresh: app.state.get("fresh"),
          data: ctx.payload.data,
        })
        calls.push(`update:${ctx.route.name}`)
      },
      async () =>
        payloadAnswer("plain", {
          async: { k: { data: 42 } },
          state: { kept: "build", fresh: "build" },
          data: { plain: { x: 1 } },
        }),
    )
    await navigator.navigate("/plain?q=1")
    expect(requests).toEqual(["/plain/_payload.json?_b=b1"])
    expect(seen).toEqual([{ hydrating: true, k: 42, kept: "client", fresh: "build", data: { plain: { x: 1 } } }])
    expect(calls).toEqual(["update:plain", "finish:plain:false"])
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("hydrating stays true until update's promise resolves", async () => {
  try {
    let paint = () => {}
    const { app, navigator } = staticSetup(
      () => new Promise<void>((resolve) => (paint = resolve)),
      async () => payloadAnswer("plain"),
    )
    const unpainted = paint
    const done = navigator.navigate("/plain")
    await until(() => paint !== unpainted)
    expect(app.asyncData!.hydrating).toBe(true)
    paint()
    await done
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("a failed static navigation ends the hydration it started", async () => {
  try {
    const originalReport = g.reportError
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    try {
      const { app, navigator } = staticSetup(
        () => {
          throw new Error("paint failed")
        },
        async () => payloadAnswer("plain", { async: { k: { data: 1 } } }),
      )
      await navigator.navigate("/plain")
      expect(app.asyncData!.hydrating).toBe(false)
      expect(assigned).toEqual(["http://localhost/plain"])
      expect(reported).toHaveLength(1)
    } finally {
      g.reportError = originalReport
    }
  } finally {
    staticCleanup()
  }
})

test("a superseded static navigation ends its hydration, and only its own", async () => {
  try {
    const paints: Array<() => void> = []
    let release = () => {}
    const { app, navigator } = staticSetup(
      () => new Promise<void>((resolve) => void paints.push(resolve)),
      async (url) =>
        url.startsWith("/login")
          ? new Promise<Response>((resolve) => (release = () => resolve(payloadAnswer("login"))))
          : payloadAnswer("plain"),
    )
    const unheld = release
    const first = navigator.navigate("/plain")
    await until(() => paints.length === 1)
    expect(app.asyncData!.hydrating).toBe(true)
    const second = navigator.navigate("/login")
    await until(() => release !== unheld)
    paints[0]!()
    await first
    expect(app.asyncData!.hydrating).toBe(false)
    release()
    await until(() => paints.length === 2)
    expect(app.asyncData!.hydrating).toBe(true)
    paints[1]!()
    await second
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("a static navigation redirected while it renders ends its hydration, and the target restores its own", async () => {
  try {
    const seen: string[] = []
    const { app, navigator } = staticSetup(
      (ctx, app) => {
        seen.push(`${ctx.route.name}:${app.asyncData!.hydrating}:${String(app.asyncData!.get("k")?.data)}`)
        if (ctx.route.name === "plain") void navigator!.navigate("/login")
      },
      async (url) =>
        url.startsWith("/login")
          ? payloadAnswer("login", { async: { k: { data: "login" } } })
          : payloadAnswer("plain", { async: { k: { data: "plain" } } }),
    )
    await navigator.navigate("/plain")
    await until(() => seen.length === 2 && !app.asyncData!.hydrating)
    expect(seen).toEqual(["plain:true:plain", "login:true:login"])
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("a static prefetch reads the payload file of a page without a loader, and the navigation reuses it", async () => {
  try {
    const { requests, navigator } = staticSetup(
      () => {},
      async () => payloadAnswer("plain"),
    )
    await navigator.prefetch("/plain")
    await navigator.navigate("/plain")
    expect(requests).toEqual(["/plain/_payload.json?_b=b1"])
  } finally {
    staticCleanup()
  }
})

test("a static navigation whose payload part cannot be read is a document load, as one whose file is missing", async () => {
  try {
    const { requests, navigator } = staticSetup(
      () => {},
      async (url) =>
        url.startsWith("/_hamur/payload/")
          ? new Response("missing", { status: 404 })
          : payloadAnswer("plain", { parts: { plain: { nav: "0123456789abcdef" } } }),
    )
    await navigator.navigate("/plain")
    expect(requests).toEqual([
      "/plain/_payload.json?_b=b1",
      "/_hamur/payload/0123456789abcdef.json",
      "/_hamur/payload/0123456789abcdef.json",
    ])
    expect(assigned).toEqual(["http://localhost/plain"])
  } finally {
    staticCleanup()
  }
})

test("a payload file behind a Basic challenge: the navigation is a document load, a prefetch only loads chunks and is not kept", async () => {
  try {
    const challenge = async () =>
      new Response(stringify({ status: 401, message: "Unauthorized" }), {
        status: 401,
        headers: { "content-type": "application/json", "www-authenticate": 'Basic realm="docs"' },
      })
    const { requests, navigator } = staticSetup(() => {}, challenge)
    expect(await navigator.prefetch("/plain")).toEqual({ type: "chunks" })
    expect(assigned).toEqual([])
    await navigator.navigate("/plain")
    expect(requests).toEqual(["/plain/_payload.json?_b=b1", "/plain/_payload.json?_b=b1"])
    expect(assigned).toEqual(["http://localhost/plain"])
  } finally {
    staticCleanup()
  }
})

/** A server preset build that writes `_payloads.json`; `answer` answers the list, the payload files and the parts, the rest is `load`'s. */
function listSetup(
  answer: (url: URL) => Promise<Response | undefined> | Response | undefined,
  extra: Partial<NavigatorOptions> = {},
) {
  setBuildId("b1")
  return setup(
    async (input) =>
      (await answer(new URL(input, "http://localhost"))) ??
      routesAnswer({ slow: { from: "load" }, fast: { from: "load" } }),
    { paths: { ...emptyClientPaths(), payloads: true }, ...extra },
  )
}

const listAnswer = (paths: string[], buildId = "b1") => jsonResponse({ buildId, paths })

const notFoundAnswer = () => new Response("missing", { status: 404, headers: { "content-type": "text/plain" } })

const sentPaths = (requests: Array<{ url: string }>) => requests.map(({ url }) => url)

describe("the payload list", () => {
  afterEach(() => setBuildId(undefined))

  test("a navigation to a listed path takes the read from its file and calls no handler; one to another path calls it", async () => {
    const { requests, updates, navigator } = listSetup(({ pathname }) =>
      pathname === "/_payloads.json"
        ? listAnswer(["/slow"])
        : pathname === "/slow/_payload.json"
          ? jsonResponse({
              route: "slow",
              data: {},
              reads: { slow: { page: { from: "file" } } },
              state: {},
              buildId: "b1",
            })
          : undefined,
    )
    await navigator.navigate("/slow")
    await navigator.navigate("/fast")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1", "/fast"])
    expect(updates.map(({ data }) => data)).toEqual([{ slow: { from: "file" } }, { fast: { from: "load" } }])
  })

  test("a navigation that starts while the list is in flight loads its chunks meanwhile and waits for the list", async () => {
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    let loaded = false
    const { requests, updates, navigator } = listSetup(
      async ({ pathname }) => {
        if (pathname === "/_payloads.json") return held.then(() => listAnswer(["/slow"]))
        if (pathname === "/slow/_payload.json")
          return jsonResponse({
            route: "slow",
            data: {},
            reads: { slow: { page: { from: "file" } } },
            state: {},
            buildId: "b1",
          })
        return undefined
      },
      {
        routes: [
          page("index", "/"),
          { ...page("slow", "/slow", true), component: async () => ((loaded = true), { default: "slow" }) },
        ],
      },
    )
    const going = navigator.navigate("/slow")
    await Bun.sleep(5)
    expect(loaded).toBe(true)
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1"])
    release()
    await going
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1"])
    expect(updates.at(-1)?.data).toEqual({ slow: { from: "file" } })
  })

  /** `/account` and `/login` are listed; `extra` adds a guard, a middleware or a meta to `/account`. */
  function accountSetup(account: Partial<LazyRoute> = {}, extra: Partial<NavigatorOptions> = {}) {
    const file = (route: string) =>
      jsonResponse({ route, data: {}, reads: { [route]: { page: { from: "file" } } }, state: {}, buildId: "b1" })
    return listSetup(
      ({ pathname }) =>
        pathname === "/_payloads.json"
          ? listAnswer(["/account", "/login"])
          : pathname === "/account/_payload.json"
            ? file("account")
            : pathname === "/login/_payload.json"
              ? file("login")
              : undefined,
      {
        routes: [
          page("index", "/"),
          { ...page("account", "/account", true), ...account },
          page("login", "/login", true),
        ],
        ...extra,
      },
    )
  }

  test("a beforeEach guard that redirects reads only the target's file", async () => {
    const { requests, navigator } = accountSetup()
    navigator.beforeEach((to) => (to.path === "/account" ? "/login" : true))
    await navigator.navigate("/account")
    expect(location.href).toBe("http://localhost/login")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/login/_payload.json?_b=b1"])
  })

  test("a middleware that rewrites reads only the rewrite's file", async () => {
    const { requests, navigator } = accountSetup({
      component: async () => ({ default: "account", meta: { middleware: [() => rewrite("/login")] } }),
    })
    await navigator.navigate("/account")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/login/_payload.json?_b=b1"])
  })

  test("a blocked navigation reads no file", async () => {
    const { requests, navigator } = accountSetup()
    navigator.block(() => true)
    await navigator.navigate("/account")
    expect(location.href).toBe("http://localhost/")
    expect(requests.some(({ url }) => url.includes("_payload.json"))).toBe(false)
  })

  test("a revisit within staleTime reads the file once", async () => {
    const { requests, navigator } = accountSetup({}, { data: { staleTime: 60_000 } })
    await navigator.navigate("/account")
    await navigator.navigate("/login")
    await navigator.navigate("/account")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/account/_payload.json?_b=b1",
      "/login/_payload.json?_b=b1",
    ])
  })

  test("a page with meta.scripts false is a document load and reads no file", async () => {
    const { requests, navigator } = accountSetup({
      component: async () => ({ default: "account", meta: { scripts: false } }),
    })
    await navigator.navigate("/account")
    expect(assigned).toEqual(["http://localhost/account"])
    expect(requests.some(({ url }) => url.includes("_payload.json"))).toBe(false)
  })

  for (const [label, list] of [
    ["a list of another build", () => listAnswer(["/slow"], "b0")],
    ["a list that is a 404", notFoundAnswer],
  ] as const)
    test(`${label} counts as empty: the navigation calls the handler, and the list is asked for once`, async () => {
      const { requests, updates, navigator } = listSetup(({ pathname }) =>
        pathname === "/_payloads.json" ? list() : undefined,
      )
      await navigator.navigate("/slow")
      await navigator.navigate("/fast")
      expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow", "/fast"])
      expect(updates[0]?.data).toEqual({ slow: { from: "load" } })
    })

  test("a part is fetched once at its asset URL and filled in; a part in the cache makes no request", async () => {
    const { requests, updates, navigator } = listSetup(
      ({ pathname }) => {
        if (pathname === "/_payloads.json") return listAnswer(["/slow", "/fast"])
        if (pathname === "/assets/payload/0123456789abcdef.json") return new Response(stringify({ tree: [1, 2] }))
        const route = pathname.slice(1, -"/_payload.json".length)
        return pathname.endsWith("/_payload.json")
          ? jsonResponse({
              route,
              data: {},
              parts: { [route]: { page: "0123456789abcdef" } },
              state: {},
              buildId: "b1",
            })
          : undefined
      },
      { publicPath: "/assets/" },
    )
    await navigator.navigate("/slow")
    await navigator.navigate("/fast")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/slow/_payload.json?_b=b1",
      "/assets/payload/0123456789abcdef.json",
      "/fast/_payload.json?_b=b1",
    ])
    expect(updates.map(({ data }) => data)).toEqual([{ slow: { tree: [1, 2] } }, { fast: { tree: [1, 2] } }])
  })

  test("pages that share a part give adapter.update one object for it, each page's file is still read, and a navigation asks for the part with no priority", async () => {
    const sent: Array<{ path: string; priority?: RequestPriority }> = []
    const { updates, navigator } = listSetup(() => undefined, {
      routes: [
        page("index", "/"),
        { ...page("docs", "/docs", true), children: [page("docs-a", "/docs/a"), page("docs-b", "/docs/b")] },
      ],
      fetch: async (input, init) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push({ path: pathname, ...(init?.priority ? { priority: init.priority } : {}) })
        if (pathname === "/_payloads.json") return listAnswer(["/docs/a", "/docs/b"])
        if (pathname.startsWith("/_hamur/payload/")) return new Response(stringify({ tree: [1, 2] }))
        return jsonResponse({
          route: "docs",
          data: {},
          parts: { docs: { page: "0123456789abcdef" } },
          state: {},
          buildId: "b1",
        })
      },
    })
    await navigator.navigate("/docs/a")
    await navigator.navigate("/docs/b")
    await navigator.navigate("/docs/a")
    expect(sent).toEqual([
      { path: "/_payloads.json" },
      { path: "/docs/a/_payload.json" },
      { path: "/_hamur/payload/0123456789abcdef.json" },
      { path: "/docs/b/_payload.json" },
    ])
    const [first, ...rest] = updates.map(({ data }) => (data as { docs?: unknown }).docs)
    expect(first).toEqual({ tree: [1, 2] })
    expect(rest).toHaveLength(2)
    for (const docs of rest) expect(docs).toBe(first)
  })

  test("a part that fails twice is asked of its handler alone", async () => {
    const { requests, updates, navigator } = listSetup(
      ({ pathname }) => {
        if (pathname === "/_payloads.json") return listAnswer(["/docs/a"])
        if (pathname.startsWith("/_hamur/payload/")) return notFoundAnswer()
        if (pathname === "/docs") return routesAnswer({ docs: { from: "handler" } })
        return pathname === "/docs/a/_payload.json"
          ? jsonResponse({
              route: "docs-a",
              data: {},
              reads: { "docs-a": { page: { from: "file" } } },
              parts: { docs: { page: "0123456789abcdef" } },
              state: {},
              buildId: "b1",
            })
          : undefined
      },
      {
        routes: [page("index", "/"), { ...page("docs", "/docs", true), children: [page("docs-a", "/docs/a", true)] }],
      },
    )
    await navigator.navigate("/docs/a")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/docs/a/_payload.json?_b=b1",
      "/_hamur/payload/0123456789abcdef.json",
      "/_hamur/payload/0123456789abcdef.json",
      "/docs",
    ])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "handler" }, "docs-a": { from: "file" } })
  })
})

describe("a payload key with a query", () => {
  afterEach(() => setBuildId(undefined))

  const VUE = "/docs/dialog/_search/framework~3Dvue/_payload.json"
  const REACT = "/docs/dialog/_search/framework~3Dreact/_payload.json"
  const PLAIN = "/docs/dialog/_payload.json"
  const docsPage = (searchKeys: string[] | null): LazyRoute => ({
    ...loadPage("docs", "/docs/:component"),
    ...(searchKeys ? { searchKeys } : {}),
  })
  const fileAnswer = (framework: string | null) =>
    jsonResponse({
      route: "docs",
      data: { docs: { from: "file", framework }, $async: { k: { data: framework } } },
      state: {},
      buildId: "b1",
    })

  /** `/docs/:component` with `searchKeys`, on a build whose list holds the dialog page for no query, vue and react. */
  function keySetup(extra: Partial<NavigatorOptions> = {}, searchKeys: string[] | null = ["framework"]) {
    const app = testApp()
    const primed: unknown[] = []
    const prime = app.asyncData!.prime.bind(app.asyncData)
    app.asyncData!.prime = (entries) => (primed.push(entries), prime(entries))
    setBuildId("b1")
    const made = setup(
      async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json")
          return listAnswer(["/docs/dialog", "/docs/dialog?framework=react", "/docs/dialog?framework=vue"])
        if (pathname === VUE) return fileAnswer("vue")
        if (pathname === REACT) return fileAnswer("react")
        if (pathname === PLAIN) return fileAnswer(null)
        return routesAnswer({ docs: { from: "load" } })
      },
      {
        app,
        routes: [page("index", "/"), docsPage(searchKeys)],
        paths: { ...emptyClientPaths(), payloads: true },
        ...extra,
      },
    )
    return { ...made, primed }
  }

  test("a link with a listed query reads the file of that query and runs no load, and its $async entries are primed", async () => {
    const { requests, updates, primed, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?framework=vue")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "vue" } })
    expect(primed).toEqual([{ k: { data: "vue" } }])
  })

  test("a query key beside the declared ones reads the same file, and its $async entries are not primed", async () => {
    const { requests, updates, primed, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?utm_source=x&framework=vue")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "vue" } })
    expect(primed).toEqual([])
  })

  test("a query with no declared key reads the file for no query", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?utm_source=x")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${PLAIN}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: null } })
  })

  test("a value the list does not hold runs load", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?framework=cobol")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/docs/dialog?framework=cobol"])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "load" } })
  })

  const withMiddleware: Array<[string, Partial<NavigatorOptions>]> = [
    ["a module's middleware", { middleware: [{ name: "pass", load: async () => ({ default: () => undefined }) }] }],
    [
      "a page's meta.middleware",
      {
        routes: [
          page("index", "/"),
          {
            ...docsPage(["framework"]),
            component: async () => ({ default: "docs", meta: { middleware: [() => undefined] } }),
          },
        ],
      },
    ],
  ]
  for (const [label, extra] of withMiddleware)
    test(`with ${label}, which sees the whole query, a key beside the declared ones runs load and the listed query reads its file`, async () => {
      const { requests, updates, navigator } = keySetup(extra)
      await navigator.navigate("/docs/dialog?utm_source=x&framework=vue")
      expect(sentPaths(requests)).not.toContain(`${VUE}?_b=b1`)
      expect(updates.at(-1)?.data).toEqual({ docs: { from: "load" } })
      await navigator.navigate("/docs/dialog?framework=react")
      expect(sentPaths(requests).at(-1)).toBe(`${REACT}?_b=b1`)
      expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "react" } })
    })

  test("a page loader without searchKeys runs load for a URL with a query, and reads the file for one without", async () => {
    const { requests, navigator } = keySetup({}, null)
    await navigator.navigate("/docs/dialog?framework=vue")
    await navigator.navigate("/docs/dialog")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/docs/dialog?framework=vue", `${PLAIN}?_b=b1`])
  })

  for (const [label, layoutSearchKeys, expected] of [
    ["without searchKeys runs load", {}, "/docs/dialog?framework=vue"],
    ["with searchKeys = [] reads the file", { default: [] }, `${VUE}?_b=b1`],
  ] as const)
    test(`a layout loader ${label}`, async () => {
      const { requests, navigator } = keySetup({
        layouts: { default: async () => ({ default: "default" }) },
        layoutLoaders: ["default"],
        layoutSharedLoaders: { default: async () => ({ load: () => "layout" }) },
        layoutSearchKeys,
      })
      await navigator.navigate("/docs/dialog?framework=vue")
      expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", expected])
    })

  test("a click from ?framework=vue to ?framework=react reads the other file, and back to vue reads none", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?framework=vue")
    await navigator.navigate("/docs/dialog?framework=react")
    await navigator.navigate("/docs/dialog?framework=react&utm_source=x")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`, `${REACT}?_b=b1`])
    expect(updates.map(({ data }) => (data as { docs: { framework: string } }).docs.framework)).toEqual([
      "vue",
      "react",
      "react",
    ])
  })

  test("a prefetch and the click that follows send one request for the file", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.prefetch("/docs/dialog?framework=vue")
    await navigator.navigate("/docs/dialog?framework=vue")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "vue" } })
  })
})

describe("the islands a payload file names", () => {
  const preloaded: string[] = []
  beforeEach(() => {
    preloaded.length = 0
    g.__hamur_preload = (specifier: string, withRoot?: boolean) =>
      void preloaded.push(withRoot ? specifier : `closure only ${specifier}`)
  })
  afterEach(() => {
    delete g.__hamur_preload
    setBuildId(undefined)
  })
  const BOTH = ["#hamur-chunk/island-libraries/vue", "#hamur-chunk/islands/demo"]

  /** 100 visible links to `/blog/p<n>` and a hover link to `/blog/h`, every one with a payload file naming `islandKeys`. */
  function islandSetup(islandKeys?: unknown, extra: Partial<NavigatorOptions> = {}) {
    setBuildId("b1")
    const files: string[] = []
    const made = prefetchSetup(undefined, {
      paths: { ...emptyClientPaths(), payloads: true },
      fetch: async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json")
          return listAnswer(["/blog/h", ...Array.from({ length: 100 }, (_, at) => `/blog/p${at}`)])
        if (!pathname.endsWith("/_payload.json")) return routesAnswer({ post: { from: "load" } })
        files.push(pathname)
        return jsonResponse({
          route: "post",
          data: {},
          reads: { post: { page: { from: "file" } } },
          state: {},
          buildId: "b1",
          ...(islandKeys === undefined ? {} : { islandKeys }),
        })
      },
      ...extra,
    })
    return { ...made, files }
  }

  test("a hover preloads both islands of the file; prefetch() and the click send no second request and ask the preload again, which links each chunk once", async () => {
    const { hover, files, cleanup } = islandSetup(["island-libraries/vue", "islands/demo"])
    try {
      hover()
      await until(() => preloaded.length > 0)
      expect(preloaded).toEqual(BOTH)
      expect(await navigator!.prefetch("/blog/h")).toMatchObject({ type: "loaded" })
      await navigator!.navigate("/blog/h")
      expect(files).toEqual(["/blog/h/_payload.json"])
      expect(preloaded).toEqual([...BOTH, ...BOTH, ...BOTH])
    } finally {
      cleanup()
    }
  })

  test("a visible prefetch preloads no island; the click that reads its held file does, with no second request", async () => {
    const { showAll, runIdle, files, cleanup } = islandSetup(["island-libraries/vue", "islands/demo"])
    try {
      showAll()
      await runIdle()
      expect(files).toHaveLength(32)
      expect(preloaded).toEqual([])
      const held = files[0]!
      await navigator!.navigate(held.slice(0, -"/_payload.json".length))
      expect(files.filter((path) => path === held)).toHaveLength(1)
      expect(files).toHaveLength(32)
      expect(preloaded).toEqual(BOTH)
    } finally {
      cleanup()
    }
  })

  test("a file with no field calls nothing, a key repeated in one file is one call, and no _preload global does nothing", async () => {
    const none = islandSetup()
    try {
      expect(await navigator!.prefetch("/blog/h")).toMatchObject({ type: "loaded" })
      expect(preloaded).toEqual([])
    } finally {
      none.cleanup()
    }
    const twice = islandSetup(["islands/demo", "islands/demo"])
    try {
      await navigator!.prefetch("/blog/h")
      expect(preloaded).toEqual(["#hamur-chunk/islands/demo"])
    } finally {
      twice.cleanup()
    }
    delete g.__hamur_preload
    const bare = islandSetup(["islands/demo"])
    try {
      expect(await navigator!.prefetch("/blog/h")).toMatchObject({ type: "loaded" })
      expect(preloaded).toEqual(["#hamur-chunk/islands/demo"])
    } finally {
      bare.cleanup()
    }
  })

  test("an island key with CSS adds a prefetch link of its stylesheet; one without adds none", async () => {
    setBuildId("b1")
    const dom = installHead([{ href: "/global.css", scoped: false }])
    const asked: string[] = []
    const { navigator } = setup(
      async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json") return listAnswer(["/blog/a"])
        return jsonResponse({
          route: "post",
          data: {},
          reads: { post: { page: {} } },
          state: {},
          buildId: "b1",
          islandKeys: ["islands/demo", "islands/plain"],
        })
      },
      {
        routes: [page("index", "/"), page("post", "/blog/:slug", true)],
        paths: { ...emptyClientPaths(), payloads: true },
        cssURL: async (key) => (asked.push(key), key === "islands/demo" ? "/demo.css" : undefined),
      },
    )
    await navigator.prefetch("/blog/a")
    await idle()
    expect(asked).toContain("islands/demo")
    expect(asked).toContain("islands/plain")
    expect(dom.hrefs()).toEqual(["/global.css (global)", "prefetch:/demo.css (global)"])
    expect(dom.find("/demo.css").as).toBe("style")
  })

  test("a navigation loads the component files its payload file names with their stylesheets, before the page shows", async () => {
    setBuildId("b1")
    const steps: unknown[] = []
    g.__hamur_documents = {
      load: async (...args: unknown[]) => {
        await Bun.sleep(0)
        steps.push(args)
      },
    }
    try {
      const { navigator } = setup(
        async (input) =>
          new URL(input, "http://localhost").pathname === "/_payloads.json"
            ? listAnswer(["/blog/a"])
            : jsonResponse({
                route: "post",
                data: {},
                reads: { post: { page: {} } },
                state: {},
                buildId: "b1",
                documentComponents: ["alert"],
              }),
        {
          routes: [page("index", "/"), page("post", "/blog/:slug", true)],
          paths: { ...emptyClientPaths(), payloads: true },
          adapter: { update: () => void steps.push("shown") },
        },
      )
      await navigator.navigate("/blog/a")
      expect(steps).toEqual([[["alert"], false, true], "shown"])
    } finally {
      delete g.__hamur_documents
    }
  })

  test("a navigation another one replaced does not go on waiting for its component files", async () => {
    setBuildId("b1")
    const asked = Promise.withResolvers<void>()
    g.__hamur_documents = { load: () => (asked.resolve(), new Promise(() => {})) }
    try {
      const { navigator, updates } = setup(
        async (input) => {
          const { pathname } = new URL(input, "http://localhost")
          if (pathname === "/_payloads.json") return listAnswer(["/blog/a", "/blog/b"])
          return jsonResponse({
            route: "post",
            data: {},
            reads: { post: { page: {} } },
            state: {},
            buildId: "b1",
            ...(pathname.startsWith("/blog/a/") ? { documentComponents: ["alert"] } : {}),
          })
        },
        {
          routes: [page("index", "/"), page("post", "/blog/:slug", true)],
          paths: { ...emptyClientPaths(), payloads: true },
        },
      )
      const replaced = navigator.navigate("/blog/a")
      await asked.promise
      await navigator.navigate("/blog/b")
      await replaced
      expect(updates.map(({ path }) => path)).toEqual(["/blog/b"])
    } finally {
      delete g.__hamur_documents
    }
  })

  test("a visible prefetch of a dynamicParams = false route requests no params file; a hover requests it once, and the click none", async () => {
    const realFetch = globalThis.fetch
    const asked: string[] = []
    globalThis.fetch = (async (input: string) => {
      asked.push(String(input))
      return Response.json({ names: ["slug"], sets: Array.from({ length: 100 }, (_, at) => [`p${at}`]) })
    }) as unknown as typeof fetch
    const { showAll, runIdle, hover, cleanup } = islandSetup(undefined, {
      routes: [page("index", "/"), { ...page("post", "/blog/:slug", true), fixedParams: true }],
      fixedParams: createFixedSource("/", "/_hamur/", "b1"),
    })
    try {
      showAll()
      await runIdle()
      expect(asked).toEqual([])
      hover()
      await until(() => asked.length > 0)
      await Bun.sleep(5)
      expect(asked).toEqual(["/_hamur/params/b1/post.json"])
      await navigator!.navigate("/blog/p3")
      expect(asked).toEqual(["/_hamur/params/b1/post.json"])
      expect(location.href).toBe("http://localhost/blog/p3")
    } finally {
      cleanup()
      globalThis.fetch = realFetch
    }
  })
})

describe("ahead of the click", () => {
  afterEach(() => setBuildId(undefined))

  const postFile = (pathname: string) =>
    jsonResponse({ route: "post", data: {}, reads: { post: { page: { from: pathname } } }, state: {}, buildId: "b1" })

  /** 100 visible links to `/blog/p<n>` on a server preset build whose `_payloads.json` lists `listed`. */
  function visibleSetup(listed: string[], connection?: object) {
    setBuildId("b1")
    const sent: Array<{ path: string; priority?: RequestPriority }> = []
    const setup = prefetchSetup(connection, {
      paths: { ...emptyClientPaths(), payloads: true },
      fetch: async (input, init) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push({ path: pathname, ...(init?.priority ? { priority: init.priority } : {}) })
        if (pathname === "/_payloads.json") return listAnswer(listed)
        if (pathname.endsWith("/_payload.json")) return postFile(pathname)
        return routesAnswer({ post: { from: "load" } })
      },
    })
    const files = () => sent.filter(({ path }) => path.endsWith("/_payload.json"))
    return { ...setup, sent, files }
  }

  test("a visible link to a page with a payload file fetches its chunks and the file at low priority and calls no handler; one without a file loads chunks only", async () => {
    const { showAll, runIdle, sent, files, cleanup, stats } = visibleSetup(["/blog/p99"])
    try {
      showAll()
      await runIdle()
      expect(stats().chunkLoads).toBeGreaterThanOrEqual(100)
      expect(files()).toEqual([{ path: "/blog/p99/_payload.json", priority: "low" }])
      expect(sent.filter(({ path }) => path.startsWith("/blog/") && !path.endsWith("/_payload.json"))).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("a visible prefetch of three pages that share a part asks for the part once, at low priority", async () => {
    setBuildId("b1")
    const sent: Array<{ path: string; priority?: RequestPriority }> = []
    const { showAll, runIdle, cleanup } = prefetchSetup(undefined, {
      paths: { ...emptyClientPaths(), payloads: true },
      routes: [page("index", "/"), page("post", "/blog/:slug", true)],
      fetch: async (input, init) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push({ path: pathname, ...(init?.priority ? { priority: init.priority } : {}) })
        if (pathname === "/_payloads.json") return listAnswer(["/blog/p1", "/blog/p2", "/blog/p3"])
        if (pathname.startsWith("/_hamur/payload/")) return new Response(stringify({ tree: [1] }))
        if (pathname.endsWith("/_payload.json"))
          return jsonResponse({
            route: "post",
            data: {},
            parts: { post: { page: "0123456789abcdef" } },
            state: {},
            buildId: "b1",
          })
        return routesAnswer({ post: { from: "load" } })
      },
    })
    try {
      showAll()
      await runIdle()
      expect(sent.filter(({ path }) => path.endsWith("/_payload.json"))).toHaveLength(3)
      expect(sent.filter(({ path }) => path.startsWith("/_hamur/payload/"))).toEqual([
        { path: "/_hamur/payload/0123456789abcdef.json", priority: "low" },
      ])
    } finally {
      cleanup()
    }
  })

  test("the 33rd payload file of one page is not fetched, and a navigation starts a new count", async () => {
    const all = Array.from({ length: 100 }, (_, at) => `/blog/p${at}`)
    const { showAll, runIdle, files, cleanup } = visibleSetup(all)
    try {
      showAll()
      await runIdle()
      expect(files()).toHaveLength(32)
      await navigator!.navigate("/plain")
      showAll()
      await runIdle()
      expect(files()).toHaveLength(64)
      expect(new Set(files().map(({ path }) => path)).size).toBe(64)
    } finally {
      cleanup()
    }
  })

  test("a link that leaves the viewport before its turn is not fetched, and is queued again when it comes back", async () => {
    const { anchors, report, showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
    try {
      showAll()
      report([{ isIntersecting: false, target: anchors[0] }])
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(stats().chunkLoads).toBe(99)
      report([{ isIntersecting: true, target: anchors[0] }])
      await runIdle()
      expect(stats().chunkLoads).toBe(100)
    } finally {
      cleanup()
    }
  })

  test("data saver holds visible links back", async () => {
    const { showAll, runIdle, sent, cleanup, stats } = visibleSetup(["/blog/p99"], { saveData: true })
    try {
      showAll()
      await runIdle()
      expect(stats().chunkLoads).toBe(0)
      expect(sent.filter(({ path }) => path.endsWith("/_payload.json"))).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("a payload answer is read once for a prefetch, two navigations and a back", async () => {
    const { requests, updates, navigator } = listSetup(({ pathname }) =>
      pathname === "/_payloads.json"
        ? listAnswer(["/slow"])
        : pathname === "/slow/_payload.json"
          ? jsonResponse({
              route: "slow",
              data: {},
              reads: { slow: { page: { from: "file" } } },
              state: {},
              buildId: "b1",
            })
          : undefined,
    )
    await navigator.prefetch("/slow")
    await navigator.navigate("/slow")
    const first = entry()
    await navigator.navigate("/fast")
    const fast = entry()
    await navigator.navigate("/slow")
    pop("/fast", fast)
    await settle()
    pop("/slow", first)
    await settle()
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1", "/fast"])
    expect(updates.map(({ route }) => route)).toEqual(["slow", "fast", "slow", "fast", "slow"])
    expect(updates.at(-1)?.data).toEqual({ slow: { from: "file" } })
  })

  test("a payload answer of another build drops the held answers", async () => {
    const { requests, navigator } = listSetup(({ pathname }) => {
      if (pathname === "/_payloads.json") return listAnswer(["/slow", "/fast"])
      if (pathname === "/slow/_payload.json")
        return jsonResponse({
          route: "slow",
          data: {},
          reads: { slow: { page: { from: "file" } } },
          state: {},
          buildId: "b1",
        })
      if (pathname === "/fast/_payload.json")
        return jsonResponse({
          route: "fast",
          data: {},
          reads: { fast: { page: { from: "file" } } },
          state: {},
          buildId: "b0",
        })
      return undefined
    })
    await navigator.navigate("/slow")
    await navigator.navigate("/fast")
    await navigator.navigate("/slow")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/slow/_payload.json?_b=b1",
      "/fast/_payload.json?_b=b1",
      "/fast",
      "/slow/_payload.json?_b=b1",
    ])
  })

  test("the URL stays while the data is pending and changes in the commit, before adapter.update", async () => {
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    const seen: string[] = []
    const { navigator } = setup(async () => (await held, routesAnswer({ slow: {} })), {
      adapter: { update: () => void seen.push(location.href) },
    })
    const going = navigator.navigate("/slow")
    await Bun.sleep(5)
    expect(location.href).toBe("http://localhost/")
    release()
    await going
    expect(seen).toEqual(["http://localhost/slow"])
  })
})

describe("a payload key the list names empty", () => {
  afterEach(() => setBuildId(undefined))

  const list = (paths: string[], empty: string[], buildId = "b1") => jsonResponse({ buildId, paths, empty })
  const slowFile = () =>
    jsonResponse({ route: "slow", data: {}, reads: { slow: { page: { from: "file" } } }, state: {}, buildId: "b1" })

  /** A server preset build whose list names `/plain` empty and `/slow` read from its file; `seen` holds what each paint was given. */
  function emptySetup(answer: (url: URL) => Promise<Response | undefined> | Response | undefined) {
    const seen: Array<{ route: string; data: unknown; prerendered: unknown }> = []
    const made = listSetup(answer, {
      adapter: {
        update: (ctx) =>
          void seen.push({ route: ctx.route.name, data: shownData(ctx.payload), prerendered: ctx.payload.prerendered }),
      },
    })
    return { ...made, seen }
  }

  test("a click to an empty key sends no request, reads the list once and paints as prerendered; a listed key still reads its file", async () => {
    const { requests, seen, navigator } = emptySetup(({ pathname }) =>
      pathname === "/_payloads.json"
        ? list(["/slow"], ["/plain"])
        : pathname === "/slow/_payload.json"
          ? slowFile()
          : undefined,
    )
    await navigator.navigate("/plain")
    await navigator.navigate("/slow")
    await navigator.navigate("/plain")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1"])
    expect(seen).toEqual([
      { route: "plain", data: {}, prerendered: true },
      { route: "slow", data: { slow: { from: "file" } }, prerendered: true },
      { route: "plain", data: {}, prerendered: true },
    ])
  })

  test("a click that starts before the list arrives loads its chunks meanwhile and waits for the list, then sends nothing", async () => {
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    let loaded = false
    const seen: unknown[] = []
    const { requests, navigator } = listSetup(
      async ({ pathname }) => (pathname === "/_payloads.json" ? held.then(() => list([], ["/plain"])) : undefined),
      {
        routes: [
          page("index", "/"),
          { ...page("plain", "/plain"), component: async () => ((loaded = true), { default: "plain" }) },
        ],
        adapter: { update: (ctx) => void seen.push(ctx.payload.prerendered) },
      },
    )
    const going = navigator.navigate("/plain")
    await Bun.sleep(5)
    expect(loaded).toBe(true)
    expect(seen).toEqual([])
    release()
    await going
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1"])
    expect(seen).toEqual([true])
  })

  for (const [label, answer, files] of [
    ["a list that names it empty", () => list([], ["/plain"]), []],
    ["a list that is a 404", notFoundAnswer, ["/plain/_payload.json?_b=b1"]],
    ["a list of another build", () => list([], ["/plain"], "b0"), ["/plain/_payload.json?_b=b1"]],
  ] as const)
    test(`under a prerender pattern, ${label}: the click reads ${files.length ? "the file" : "nothing"}`, async () => {
      const { requests, navigator } = listSetup(
        ({ pathname }) =>
          pathname === "/_payloads.json"
            ? answer()
            : pathname === "/plain/_payload.json"
              ? jsonResponse({ route: "plain", data: {}, state: {}, buildId: "b1" })
              : undefined,
        { paths: { ...emptyClientPaths(), payloads: true, prerender: ["/plain"] } },
      )
      await navigator.navigate("/plain")
      expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", ...files])
    })

  test("a beforeEach guard that redirects away from an empty key ends with the list read and no file", async () => {
    const { requests, navigator } = listSetup(({ pathname }) =>
      pathname === "/_payloads.json" ? list([], ["/plain"]) : undefined,
    )
    navigator.beforeEach((to) => (to.path === "/plain" ? "/login" : true))
    await navigator.navigate("/plain")
    expect(location.href).toBe("http://localhost/login")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1"])
  })

  test("prefetch() of an empty key is loaded with no route and no request, and the click sends none", async () => {
    const { requests, navigator } = listSetup(({ pathname }) =>
      pathname === "/_payloads.json" ? list([], ["/plain"]) : undefined,
    )
    expect(await navigator.prefetch("/plain")).toEqual({ type: "loaded", data: {} })
    await navigator.navigate("/plain")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1"])
  })

  test("visible links to empty keys send nothing and leave the 32 files to the others", async () => {
    setBuildId("b1")
    const files: string[] = []
    const empty = Array.from({ length: 50 }, (_, at) => `/blog/p${at}`)
    const listed = Array.from({ length: 50 }, (_, at) => `/blog/p${at + 50}`)
    const { showAll, runIdle, cleanup } = prefetchSetup(undefined, {
      paths: { ...emptyClientPaths(), payloads: true },
      fetch: async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json") return list(listed, empty)
        if (!pathname.endsWith("/_payload.json")) return routesAnswer({ post: { from: "load" } })
        files.push(pathname)
        return jsonResponse({
          route: "post",
          data: {},
          reads: { post: { page: { from: "file" } } },
          state: {},
          buildId: "b1",
        })
      },
    })
    try {
      showAll()
      await runIdle()
      expect(files).toHaveLength(32)
      expect(files.every((path) => listed.includes(path.slice(0, -"/_payload.json".length)))).toBe(true)
    } finally {
      cleanup()
    }
  })

  describe("on the static preset", () => {
    afterEach(staticCleanup)

    function staticListSetup(
      answer: () => Response | Promise<Response>,
      payloads: true | "all" = true,
      pages: LazyRoute[] = routes,
    ) {
      setPrerenderedData(true)
      setBuildId("b1")
      const requests: string[] = []
      const seen: Array<{ route: string; data: unknown; prerendered: unknown }> = []
      navigator = makeNavigator({
        root,
        routes: pages,
        baseURL: "/",
        payload: {},
        app: testApp(),
        paths: { ...emptyClientPaths(), payloads },
        adapter: {
          update: (ctx) =>
            void seen.push({
              route: ctx.route.name,
              data: shownData(ctx.payload),
              prerendered: ctx.payload.prerendered,
            }),
        },
        fetch: async (input) => {
          requests.push(input)
          const { pathname } = new URL(input, "http://localhost")
          return pathname === "/_payloads.json" ? answer() : payloadAnswer(pathname.split("/")[1]!, { data: { x: 1 } })
        },
      })
      return { requests, seen, navigator }
    }

    test("a click to an empty key sends no request and paints as prerendered; another page reads its file", async () => {
      const { requests, seen, navigator } = staticListSetup(() => list([], ["/plain"]))
      await navigator.navigate("/plain")
      await navigator.navigate("/login")
      expect(requests).toEqual(["/_payloads.json?_b=b1", "/login/_payload.json?_b=b1"])
      expect(seen).toEqual([
        { route: "plain", data: {}, prerendered: true },
        { route: "login", data: { x: 1 }, prerendered: true },
      ])
    })

    for (const [label, answer] of [
      ["a list that is a 404", notFoundAnswer],
      ["a list of another build", () => list([], ["/plain"], "b0")],
    ] as const)
      for (const payloads of [true, "all"] as const)
        test(`${label}, payloads ${payloads}: the click reads the file`, async () => {
          const { requests, seen, navigator } = staticListSetup(answer, payloads)
          await navigator.navigate("/plain")
          expect(requests).toEqual(["/_payloads.json?_b=b1", "/plain/_payload.json?_b=b1"])
          expect(seen.map(({ data }) => data)).toEqual([{ x: 1 }])
        })

    test("where the list names every file, a page without a load it does not name has none, so a click, a prefetch and a refresh ask for none", async () => {
      const { requests, seen, navigator } = staticListSetup(() => list(["/about"], []), "all")
      expect(await navigator.prefetch("/plain")).toEqual({ type: "loaded", data: {} })
      await navigator.navigate("/plain")
      await navigator.refresh()
      expect(requests).toEqual(["/_payloads.json?_b=b1"])
      expect(seen.map(({ route }) => route)).toEqual(["plain", "plain"])
      expect(location.href).toBe("http://localhost/plain")
    })

    test("where the list names every file, a page it names reads its file, and one with a load reads it without waiting for the list", async () => {
      const answer = Promise.withResolvers<Response>()
      const { requests, seen, navigator } = staticListSetup(() => answer.promise, "all", [
        page("index", "/"),
        page("plain", "/plain"),
        loadPage("slow", "/slow"),
      ])
      await navigator.navigate("/slow")
      expect(requests).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1"])
      expect(seen.map(({ route }) => route)).toEqual(["slow"])
      answer.resolve(list(["/plain"], []))
      await navigator.navigate("/plain")
      expect(requests).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1", "/plain/_payload.json?_b=b1"])
    })

    test("prefetch() of an empty key is loaded with no request", async () => {
      const { requests, navigator } = staticListSetup(() => list([], ["/plain"]))
      expect(await navigator.prefetch("/plain")).toEqual({ type: "loaded", data: {} })
      await navigator.navigate("/plain")
      expect(requests).toEqual(["/_payloads.json?_b=b1"])
    })
  })
})
