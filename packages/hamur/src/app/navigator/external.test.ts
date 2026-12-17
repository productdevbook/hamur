import { afterEach, beforeEach, expect, test } from "bun:test"
import { redirect } from "../redirect.ts"
import type { Navigator } from "./index.ts"
import {
  assigned,
  bindNavigator,
  errorSetup,
  install,
  jsonResponse,
  makeNavigator,
  page,
  root,
  routesAnswer,
  setup,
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

const HOSTILE_EXTERNAL = [
  "https://evil.example/x",
  "HTTPS://evil.example",
  "http://localhost:8080/",
  "//evil.example/y",
  "/\\evil.example",
  "\\/evil.example",
  "\\\\evil.example",
  "\\evil.example",
  "///evil.example",
  "\t//evil.example",
  " //evil.example",
  "/\t/evil.example",
  "/\n/evil.example",
  "\x00//evil.example",
]

const HOSTILE_SCHEMES = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "java\tscript:alert(1)",
  " data:text/html,x",
  "vbscript:x",
]

test("navigate and replace reject an external target or another scheme, and navigate nowhere", async () => {
  const { updates, requests, navigator } = setup(async () => routesAnswer({}))
  const before = location.href
  for (const to of HOSTILE_EXTERNAL) {
    await expect(navigator.navigate(to)).rejects.toThrow("leaves the app's origin; pass { external: true } to allow it")
    await expect(navigator.replace(to)).rejects.toThrow(TypeError)
  }
  for (const to of HOSTILE_SCHEMES) {
    for (const external of [false, true]) {
      await expect(navigator.navigate(to, { external })).rejects.toThrow(expect.objectContaining({ status: 400 }))
      await expect(navigator.replace(to, { external })).rejects.toThrow(expect.objectContaining({ status: 400 }))
    }
  }
  expect(assigned).toEqual([])
  expect(requests).toEqual([])
  expect(updates).toEqual([])
  expect(history.length).toBe(1)
  expect(location.href).toBe(before)
})

test('navigate("javascript:alert(1)") rejects with HamurError 400 and history.pushState is not called', async () => {
  const { updates, requests, navigator } = setup(async () => routesAnswer({}))
  let pushed = 0
  const push = history.pushState.bind(history)
  history.pushState = (...args: Parameters<History["pushState"]>) => (pushed++, push(...args))
  await expect(navigator.navigate("javascript:alert(1)")).rejects.toThrow(
    expect.objectContaining({ status: 400, message: 'Link target "javascript:…" blocked by app.linkProtocols' }),
  )
  await expect(navigator.navigate("mailto:a@b.c")).rejects.toThrow("pass { external: true } to allow it")
  expect(pushed).toBe(0)
  expect(assigned).toEqual([])
  expect(requests).toEqual([])
  expect(updates).toEqual([])
  await navigator.navigate("mailto:a@b.c", { external: true })
  expect(assigned).toEqual(["mailto:a@b.c"])
  expect(pushed).toBe(0)
})

test('a loader or middleware redirect("data:text/html,x") shows the error page with 400, not a navigation', async () => {
  const original = console.error
  console.error = () => {}
  try {
    const data = middlewareRedirectSetup(
      () => undefined,
      () => jsonResponse({ redirect: "data:text/html,x" }),
    )
    await data.navigator.navigate("/fast")
    expect(data.updates).toEqual([
      {
        route: "error",
        error: {
          url: "/fast",
          route: "fast",
          status: 400,
          message: 'Link target "data:…" blocked by app.linkProtocols',
          code: "HAMUR_E3015",
        },
      },
    ])
    data.navigator.destroy()
    const middleware = middlewareRedirectSetup(() => redirect("data:text/html,x"))
    await middleware.navigator.navigate("/guarded")
    expect(middleware.updates).toEqual([
      {
        route: "error",
        error: {
          url: "/guarded",
          route: "guarded",
          status: 400,
          message: 'Link target "data:…" blocked by app.linkProtocols',
          code: "HAMUR_E3015",
        },
      },
    ])
    expect(assigned).toEqual([])
  } finally {
    console.error = original
  }
})

test("encoded slashes stay a path on this origin", async () => {
  const { navigator } = setup(async () => routesAnswer({}))
  for (const to of ["/%2F%2Fevil.example", "/%5Cevil.example", "%2F%2Fevil.example"]) await navigator.navigate(to)
  expect(assigned.map((to) => new URL(to).origin)).toEqual(["http://localhost", "http://localhost", "http://localhost"])
})

test("with external: true an external target is a full load, replace uses location.replace", async () => {
  const { updates, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("https://evil.example/x", { external: true })
  await navigator.navigate("\\\\evil.example/z", { external: true })
  await navigator.replace("//evil.example/y", { external: true })
  expect(assigned).toEqual(["https://evil.example/x", "http://evil.example/z", "replace http://evil.example/y"])
  expect(updates).toEqual([])
  expect(history.length).toBe(1)
})

test("an absolute URL on the app's own origin is a client navigation", async () => {
  const { updates, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("http://localhost/plain")
  expect(assigned).toEqual([])
  expect(updates).toEqual([{ route: "plain", data: {}, path: "/plain" }])
  expect(location.href).toBe("http://localhost/plain")
})

function middlewareRedirectSetup(make: () => unknown, respond: () => Response = () => routesAnswer({})) {
  const updates: Array<{ route: string; error?: unknown }> = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("fast", "/fast", true),
      { ...page("guarded", "/guarded"), component: async () => ({ default: "guarded", meta: { middleware: [make] } }) },
    ],
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app: testApp(),
    adapter: { update: (ctx) => void updates.push({ route: ctx.route.name, error: ctx.payload.error }) },
    fetch: async () => respond(),
  })
  return { updates, navigator }
}

test("a client middleware redirect to another origin shows the error page with 500 unless it is external", async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const to of HOSTILE_EXTERNAL) {
      assigned.length = 0
      const { updates, navigator } = middlewareRedirectSetup(() => redirect(to, { external: true }))
      await navigator.navigate("/guarded")
      expect(assigned).toHaveLength(1)
      expect(new URL(assigned[0]!).origin).not.toBe("http://localhost")
      expect(updates).toEqual([])
      navigator.destroy()
    }
    assigned.length = 0
    const { updates, navigator } = middlewareRedirectSetup(() => redirect("https://evil.example/"))
    await navigator.navigate("/guarded")
    expect(assigned).toEqual([])
    expect(updates).toEqual([
      {
        route: "error",
        error: {
          url: "/guarded",
          route: "guarded",
          status: 500,
          message: "Redirect to another origin needs redirect(to, { external: true })",
        },
      },
    ])
    expect(location.href).toBe("http://localhost/guarded")
  } finally {
    console.error = original
  }
})

test("clear({ redirect }) rejects an external target", async () => {
  const { updates, app } = errorSetup()
  for (const to of ["https://evil.example/", "//evil.example", "/\\evil.example"]) {
    await expect(app.error!.clear({ redirect: to })).rejects.toThrow("leaves the app's origin")
  }
  expect(assigned).toEqual([])
  expect(updates).toEqual([])
})

test("clear({ redirect }) refuses an unsafe scheme without navigating", async () => {
  const { updates, app } = errorSetup()
  await expect(app.error!.clear({ redirect: "javascript:alert(1)" })).rejects.toThrow(
    'Link target "javascript:…" blocked by app.linkProtocols',
  )
  expect(assigned).toEqual([])
  expect(updates).toEqual([])
})

test("a link with a malformed escape becomes a full load, and prefetch ignores it", async () => {
  navigator = makeNavigator({
    root,
    routes: [page("blog-slug", "/blog/:slug")],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: () => {} },
  })
  await navigator.navigate("/blog/%E0%A4%A")
  expect(assigned).toEqual(["http://localhost/blog/%E0%A4%A"])
  await navigator.prefetch("/blog/%E0%A4%A")
})

test("with a root catch-all, navigate to a server route or a public file is location.assign, replace is location.replace, and prefetch ignores it", async () => {
  const updates: string[] = []
  navigator = makeNavigator({
    routes: [page("index", "/"), page("catch", "/**:slug")],
    baseURL: "/",
    root,
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    paths: { server: ["/api/users/:id"], public: ["/robots.txt"], proxy: [], redirect: [] },
  })
  await navigator.navigate("/api/users/7")
  await navigator.navigate("/robots.txt")
  await navigator.replace("/api/users/8")
  await navigator.navigate("/missing")
  expect(assigned).toEqual([
    "http://localhost/api/users/7",
    "http://localhost/robots.txt",
    "replace http://localhost/api/users/8",
  ])
  expect(updates).toEqual(["/missing"])
  await navigator.prefetch("/api/users/7")
})

function rulesSetup(respond: (input: string) => Response) {
  const updates: string[] = []
  const requests: string[] = []
  navigator = makeNavigator({
    routes: [page("index", "/"), page("new-x", "/new/x"), page("catch", "/**:slug")],
    baseURL: "/",
    root,
    errorPage: "E",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    paths: { server: [], public: [], proxy: ["/remote/**"], redirect: ["/old/**"] },
    fetch: async (input) => (requests.push(input), respond(input)),
  })
  return { updates, requests, navigator }
}

test("{ reload: true } is a location.assign of the target and renders nothing", async () => {
  const { updates, navigator } = rulesSetup(() => jsonResponse({ reload: true }))
  await navigator.navigate("/old/z")
  expect(assigned).toEqual(["http://localhost/old/z"])
  expect(updates).toEqual([])
})

test("a data answer that is HTML (a static host without the file) is a location.assign of the target", async () => {
  const { updates, navigator } = setup(
    async () =>
      new Response("<!DOCTYPE html><h1>Not found</h1>", { status: 404, headers: { "content-type": "text/html" } }),
  )
  await navigator.navigate("/fast")
  expect(assigned).toEqual(["http://localhost/fast"])
  expect(updates).toEqual([])
})

test.each([
  ["/a", "/a#x", false, ["reload"], "/a#x", 1],
  ["/a", "/a#x", true, ["reload"], "/a#x", 0],
  ["/a#x", "/a#x", false, ["reload"], "/a#x", 0],
  ["/b", "/a#x", false, ["http://localhost/a#x"], "/b", 0],
  ["/b", "/a#x", true, ["replace http://localhost/a#x"], "/b", 0],
  ["/a#x", "/a", false, ["http://localhost/a"], "/a#x", 0],
])(
  "from %s, navigate(%j, { document: true, replace: %p }) loads the document",
  async (from, to, replace, calls, shown, pushed) => {
    history.replaceState(null, "", from)
    navigator = makeNavigator({
      root,
      routes: [page("a", "/a"), page("b", "/b")],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    const length = history.length
    await navigator.navigate(to, { document: true, replace })
    expect(assigned).toEqual(calls)
    expect(location.href).toBe(`http://localhost${shown}`)
    expect(history.length).toBe(length + pushed)
  },
)
