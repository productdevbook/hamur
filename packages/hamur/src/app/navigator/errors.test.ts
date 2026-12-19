import { afterEach, beforeEach, expect, test } from "bun:test"
import { redirect } from "../redirect.ts"
import { reportClientError } from "../client-error.ts"
import { clearError, createError, setErrorStore, showError } from "../error.ts"
import { createHead, type HeadDocument } from "../head.ts"
import type { Navigator } from "./index.ts"
import {
  addTodo,
  assigned,
  bindNavigator,
  entry,
  errorSetup,
  fnRedirect,
  g,
  install,
  jsonResponse,
  makeNavigator,
  page,
  pop,
  quiet,
  renderFailureSetup,
  root,
  routes,
  routesAnswer,
  scrolled,
  stubFetch,
  testApp,
  uninstall,
  until,
  userScroll,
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

test("a failing loader on navigation shows the error page at the target URL", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, app, errors, navigator } = errorSetup(() =>
      jsonResponse({ routes: { fast: { error: createError({ status: 418, message: "teapot" }) } } }),
    )
    await navigator.navigate("/fast")
    expect(updates).toEqual([
      {
        route: "error",
        ids: ["error"],
        error: { url: "/fast", route: "fast", status: 418, message: "teapot" },
        props: expect.objectContaining({ error: { url: "/fast", route: "fast", status: 418, message: "teapot" } }),
      },
    ])
    expect(location.href).toBe("http://localhost/fast")
    expect(app.error!.get()).toEqual({ url: "/fast", route: "fast", status: 418, message: "teapot" })
    expect((errors[0] as { status: number }).status).toBe(418)
    expect(assigned).toEqual([])
    await navigator.navigate("/")
    expect(app.error!.get()).toBeUndefined()
    expect(updates.at(-1)!.route).toBe("index")
  } finally {
    console.error = original
  }
})

test("a loader's error on navigation reaches useError() with the target route's name and its data", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, app, navigator } = errorSetup(() =>
      jsonResponse({ routes: { fast: { error: createError({ status: 404, message: "gone", data: { slug: "a" } }) } } }),
    )
    await navigator.navigate("/fast")
    const shown = { url: "/fast", route: "fast", status: 404, message: "gone", data: { slug: "a" } }
    expect(app.error!.get()).toEqual(shown)
    expect(updates.at(-1)!.props).toEqual(expect.objectContaining({ error: shown }))
  } finally {
    console.error = original
  }
})

test("the error page sets the server's title below the app head, and the next page's title comes back", async () => {
  const noElement = {
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    remove() {},
    append() {},
    querySelectorAll: () => [],
    getAttributeNames: () => [],
  }
  const headDocument = {
    title: "Home",
    head: noElement,
    documentElement: noElement,
    body: null,
    createElement: () => noElement,
  } as unknown as HeadDocument
  const head = createHead({ document: headDocument })
  head.push({ titleTemplate: "%s | Shop" })
  const app = testApp({ head })
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), page("product", "/product", true)],
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) => {
        if (ctx.route.name === "index") head.push({ title: "Home" })
        head.apply()
      },
    },
    fetch: async () =>
      jsonResponse({ routes: { product: { error: createError({ status: 404, message: "No such product" }) } } }),
  })
  setErrorStore(app.error)
  const original = console.error
  console.error = () => {}
  try {
    await navigator.navigate("/product")
    expect(headDocument.title).toBe("404 No such product | Shop")
    await clearError({ redirect: "/" })
    expect(headDocument.title).toBe("Home | Shop")
  } finally {
    console.error = original
    setErrorStore(undefined)
  }
})

test("a middleware error shows the error page", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, navigator } = errorSetup()
    await navigator.navigate("/guarded")
    expect(updates.map((update) => [update.route, update.error])).toEqual([
      ["error", { url: "/guarded", route: "guarded", status: 403, message: "no" }],
    ])
  } finally {
    console.error = original
  }
})

test("a navigation whose error page says islands or no scripts loads the target as a document, a full one renders in place", async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const meta of [{ hydrate: "islands" }, { scripts: false }] as const) {
      for (const path of ["/fast", "/guarded"]) {
        const { updates, navigator } = errorSetup(
          () => jsonResponse({ routes: { fast: { error: createError({ status: 500, message: "boom" }) } } }),
          meta,
        )
        assigned.length = 0
        await navigator.navigate(path)
        expect([meta, path, updates, assigned]).toEqual([meta, path, [], [`http://localhost${path}`]])
      }
    }
    for (const meta of [undefined, { hydrate: "full" }, {}] as const) {
      const { updates, navigator } = errorSetup(
        () => jsonResponse({ routes: { fast: { error: createError({ status: 500, message: "boom" }) } } }),
        meta,
      )
      assigned.length = 0
      await navigator.navigate("/fast")
      expect([meta, updates.map((update) => update.route), assigned]).toEqual([meta, ["error"], []])
    }
  } finally {
    console.error = original
  }
})

test("an unmatched URL loads its document whatever the error page says", async () => {
  const { updates, navigator } = errorSetup(undefined, { hydrate: "islands" })
  await navigator.navigate("/no/such/page")
  expect([updates, assigned]).toEqual([[], ["http://localhost/no/such/page"]])
})

test("showError renders an island error page in place", async () => {
  const { updates, app } = errorSetup(undefined, { hydrate: "islands" })
  setErrorStore(app.error)
  try {
    showError(createError({ status: 409, message: "conflict" }))
    expect(updates.map((update) => update.route)).toEqual(["error"])
    expect(assigned).toEqual([])
  } finally {
    setErrorStore(undefined)
  }
})

test("showError renders the error page without changing the URL; clearError({ redirect }) navigates", async () => {
  const { updates, app } = errorSetup()
  setErrorStore(app.error)
  try {
    showError(createError({ status: 409, message: "conflict" }))
    expect(location.href).toBe("http://localhost/")
    expect(updates.map((update) => [update.route, update.error])).toEqual([
      ["error", { url: "/", route: "index", status: 409, message: "conflict" }],
    ])
    const seen: unknown[] = []
    app.error!.subscribe(() => seen.push([app.error!.get(), updates.at(-1)!.route]))
    await clearError({ redirect: "/fast" })
    expect(seen).toEqual([[undefined, "fast"]])
    expect(location.href).toBe("http://localhost/fast")
    expect(updates.at(-1)!.route).toBe("fast")
  } finally {
    setErrorStore(undefined)
  }
})

test("without a client store showError throws for the server error path and clearError does nothing", async () => {
  expect(() => showError(createError({ status: 401 }))).toThrow("Unauthorized")
  await expect(clearError()).resolves.toBeUndefined()
})

test("a navigation calls page:start before the update and page:finish after it, with the resolved route", async () => {
  const calls: string[] = []
  const marker = createHead()
  const app = testApp({ head: marker })
  app.hooks!.hook("page:start", (route) => void calls.push(`start:${route.name}`))
  app.hooks!.hook("page:finish", (route) => void calls.push(`finish:${route.name}`))
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) => {
        calls.push(`update:${ctx.route.name}`)
        expect(ctx.head).toBe(app.head!)
      },
    },
  })
  await navigator.navigate("/plain")
  expect(calls).toEqual(["start:plain", "update:plain", "finish:plain"])
})

function paintingSetup(update: (ctx: { route: { name: string } }) => void | Promise<void>, errorPage?: unknown) {
  const calls: string[] = []
  const announced: Array<{ textContent: string }> = []
  const doc = document as unknown as { createElement: () => object }
  const create = doc.createElement
  doc.createElement = () => {
    const region = create() as { textContent: string }
    announced.push(region)
    return region
  }
  const app = testApp()
  app.hooks!.hook("page:finish", (route) => void calls.push(`finish:${route.name}`))
  navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, errorPage, adapter: { update } })
  return { calls, announced, navigator }
}

test("a navigation waits for the promise update returns before page:finish, the scroll, the announcement and idle", async () => {
  let paint = () => {}
  const { calls, announced, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return new Promise<void>((resolve) => (paint = () => setTimeout(resolve, 100)))
  })
  const done = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  paint()
  await Bun.sleep(50)
  expect(calls).toEqual(["update:plain"])
  expect(navigator.get().state).toBe("loading")
  expect(scrolled).toEqual([])
  expect(announced).toEqual([])
  await done
  expect(calls).toEqual(["update:plain", "finish:plain"])
  expect(scrolled).toEqual([[0, 0]])
  expect(navigator.get().state).toBe("idle")
  await until(() => announced.at(-1)?.textContent === "/plain")
  expect(announced.map((region) => region.textContent)).toEqual(["/plain"])
})

test("a newer navigation made while update's promise is pending stops the older one after its await", async () => {
  const paints: Array<() => void> = []
  const { calls, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return new Promise<void>((resolve) => void paints.push(resolve))
  })
  const first = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  const second = navigator.navigate("/login")
  await until(() => calls.length >= 2)
  paints[0]!()
  await first
  expect(calls).toEqual(["update:plain", "update:login"])
  expect(navigator.get().state).toBe("loading")
  paints[1]!()
  await second
  expect(calls).toEqual(["update:plain", "update:login", "finish:login"])
  expect(scrolled).toEqual([[0, 0]])
  expect(navigator.get().state).toBe("idle")
})

test("a page whose paint ends after a cancelled navigation is shown; one a newer page was painted over is not", async () => {
  const paints: Array<() => void> = []
  const shown: Array<string | undefined> = []
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: {},
    app: testApp(),
    pageShown: (page) => void shown.push(page),
    adapter: { update: () => new Promise<void>((resolve) => void paints.push(resolve)) },
  })
  navigator.beforeEach((to) => to.fullPath !== "/plain?blocked=1")
  const first = navigator.navigate("/plain").catch(() => {})
  await until(() => paints.length === 1)
  await navigator.navigate("/plain?blocked=1").catch(() => {})
  expect(shown).toEqual([])
  paints[0]!()
  await first
  await until(() => shown.length > 0)
  expect(shown.splice(0)).toEqual(["/plain"])

  const second = navigator.navigate("/login").catch(() => {})
  await until(() => paints.length === 2)
  const third = navigator.navigate("/plain?tab=2")
  await until(() => paints.length === 3)
  paints[1]!()
  await second
  expect(shown).toEqual([])
  paints[2]!()
  await third
  expect(shown).toEqual(["/plain?tab=2"])
})

test("a scroll while a popped page is still painting is not saved as that entry's position", async () => {
  const paints: Array<() => void> = []
  const { navigator } = paintingSetup((ctx) =>
    ctx.route.name === "plain" ? new Promise<void>((resolve) => void paints.push(resolve)) : undefined,
  )
  const first = navigator.navigate("/plain")
  await until(() => paints.length === 1)
  paints.shift()!()
  await first
  const plainEntry = entry()
  await userScroll(900)
  await navigator.navigate("/login")
  await userScroll(0)
  pop("/plain", plainEntry)
  await until(() => paints.length === 1)
  await userScroll(0)
  paints.shift()!()
  await until(() => scrolled.at(-1)?.[1] === 900)
  expect(scrolled.at(-1)).toEqual([0, 900])
})

test("Back while the new page is still painting renders the page it goes back to", async () => {
  const paints: Array<() => void> = []
  const { calls, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return ctx.route.name === "plain" ? new Promise<void>((resolve) => void paints.push(resolve)) : undefined
  })
  const home = entry()
  const pending = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  pop("/", home)
  await until(() => calls.length >= 2)
  paints[0]!()
  await pending
  expect(calls).toEqual(["update:plain", "update:index", "finish:index"])
  expect(location.href).toBe("http://localhost/")
})

test("a hash link to the previous page while the new page is still painting loads that page", async () => {
  const paints: Array<() => void> = []
  const { calls, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return ctx.route.name === "plain" ? new Promise<void>((resolve) => void paints.push(resolve)) : undefined
  })
  const pending = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  await navigator.navigate("/#x")
  paints[0]!()
  await pending
  expect(calls).toEqual(["update:plain", "update:index", "finish:index"])
  expect(location.href).toBe("http://localhost/#x")
})

test("a rejected update promise shows the error page", async () => {
  const reported: unknown[] = []
  const originalReport = g.reportError
  g.reportError = (error) => void reported.push(error)
  try {
    const { calls, navigator } = paintingSetup((ctx) => {
      calls.push(`update:${ctx.route.name}`)
      return ctx.route.name === "error" ? undefined : Promise.reject(new Error("paint failed"))
    }, "E")
    await navigator.navigate("/plain")
    expect(calls).toEqual(["update:plain", "update:error"])
    expect(reported).toEqual([new Error("paint failed")])
    expect(assigned).toEqual([])
    expect(navigator.get().state).toBe("idle")
  } finally {
    g.reportError = originalReport
  }
})

test("two middleware that redirect to each other stop after 20 redirects, and a redirect to the page being loaded at once, both on the error page", async () => {
  const original = console.error
  console.error = () => {}
  try {
    let runs = 0
    const bounce = (to: string) => async () => ({ default: to, meta: { middleware: [() => (runs++, redirect(to))] } })
    const updates: Array<{ route: string; message?: unknown }> = []
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        { ...page("a", "/a"), component: bounce("/b") },
        { ...page("b", "/b"), component: bounce("/a") },
        { ...page("self", "/self"), component: bounce("/self") },
      ],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            message: (ctx.payload.error as { message?: string } | undefined)?.message,
          }),
      },
    })
    await navigator.navigate("/a")
    expect(runs).toBe(21)
    expect(updates).toEqual([
      { route: "error", message: 'Redirect loop: 20 redirects in one navigation, the last one to "/b"' },
    ])
    await navigator.navigate("/self")
    expect(runs).toBe(22)
    expect(updates[1]).toEqual({
      route: "error",
      message: 'Redirect loop: "/self" was reached twice in one navigation',
    })
  } finally {
    console.error = original
  }
})

test("a page that redirects away and is reached again in the same navigation renders when it lets the navigation pass", async () => {
  let cookie = false
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      {
        ...page("cart", "/cart"),
        component: async () => ({
          default: "cart",
          meta: { middleware: [() => (cookie ? undefined : redirect("/session"))] },
        }),
      },
      {
        ...page("session", "/session"),
        component: async () => ({
          default: "session",
          meta: { middleware: [() => ((cookie = true), redirect("/cart"))] },
        }),
      },
    ],
    errorPage: "E",
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void updates.push(ctx.route.name) },
  })
  await navigator.navigate("/cart")
  expect(updates).toEqual(["cart"])
  expect(location.href).toBe("http://localhost/cart")
})

test("middleware, loaders, a handler's redirect held by a load and guards count on one counter", () =>
  quiet(async () => {
    const hops: string[] = []
    const updates: unknown[] = []
    stubFetch(() => (hops.push("handler"), fnRedirect("/guard")))
    const loaded = (name: string, load: () => unknown) => ({
      ...page(name, `/${name}`, true),
      sharedLoader: async () => ({ load }),
    })
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        {
          ...page("middleware", "/middleware"),
          component: async () => ({
            default: "middleware",
            meta: { middleware: [() => (hops.push("middleware"), redirect("/loader"))] },
          }),
        },
        loaded("loader", () => {
          hops.push("loader")
          throw redirect("/handler")
        }),
        loaded("handler", () => addTodo("x")),
        page("guard", "/guard"),
      ],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) => void updates.push((ctx.payload.error as { message?: string } | undefined)?.message),
      },
    })
    navigator.beforeEach((to) => (to.path === "/guard" ? (hops.push("guard"), "/middleware") : undefined))
    await navigator.navigate("/middleware")
    expect(hops).toHaveLength(21)
    expect(hops.slice(0, 5)).toEqual(["middleware", "loader", "handler", "guard", "middleware"])
    expect(updates).toEqual(['Redirect loop: 20 redirects in one navigation, the last one to "/loader"'])
  }))

test("a throw from adapter.update shows the error page at the target URL with history committed, and calls app:error", () =>
  quiet(async () => {
    const { updates, hooked, app, navigator } = renderFailureSetup((route) => route === "plain")
    await navigator.navigate("/plain")
    expect(updates).toEqual(["error"])
    expect(location.href).toBe("http://localhost/plain")
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 500, message: "plain broke" })
    expect((hooked[0] as Error).message).toBe("plain broke")
    expect(assigned).toEqual([])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("a throw while rendering the error page is a full load of the target", () =>
  quiet(async () => {
    const { updates, navigator } = renderFailureSetup((route) => route === "plain" || route === "error")
    await navigator.navigate("/plain")
    expect(updates).toEqual([])
    expect(assigned).toEqual(["http://localhost/plain"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("showError during the render of a navigation shows the error page, not the page that called it", () =>
  quiet(async () => {
    const painted: string[] = []
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    const app = testApp()
    const hooked: unknown[] = []
    app.hooks!.hook("app:error", (error) => void hooked.push(error))
    navigator = makeNavigator({
      root,
      routes,
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      adapter: {
        update: (ctx) => {
          if (ctx.route.name === "plain") showError(createError({ status: 418, message: "Teapot" }))
          painted.push(ctx.route.name)
        },
      },
      fetch: async () => routesAnswer({}),
    })
    setErrorStore(app.error)
    try {
      await navigator.navigate("/plain")
    } finally {
      setErrorStore(undefined)
    }
    expect(painted).toEqual(["error"])
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 418, message: "Teapot" })
    expect(location.href).toBe("http://localhost/plain")
    expect(hooked.map((error) => (error as { status: number }).status)).toEqual([418])
    expect(reported).toEqual([])
    expect(assigned).toEqual([])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("a root boundary that swallows the showError throw and reports it later changes nothing", () =>
  quiet(async () => {
    const painted: string[] = []
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    const app = testApp()
    const hooked: unknown[] = []
    app.hooks!.hook("app:error", (error) => void hooked.push(error))
    navigator = makeNavigator({
      root,
      routes,
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      adapter: {
        update: (ctx) => {
          if (ctx.route.name === "plain") {
            try {
              showError(createError({ status: 404 }))
            } catch (error) {
              queueMicrotask(() => reportClientError(app, error, { render: true }))
              return
            }
          }
          painted.push(ctx.route.name)
        },
      },
      fetch: async () => routesAnswer({}),
    })
    setErrorStore(app.error)
    try {
      await navigator.navigate("/plain")
      await until(() => painted.length > 0)
    } finally {
      setErrorStore(undefined)
    }
    expect(painted).toEqual(["error"])
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 404, message: "Not Found" })
    expect(hooked.map((error) => (error as { status: number }).status)).toEqual([404])
    expect(reported).toEqual([])
    expect(assigned).toEqual([])
  }))

test("a render failure from the adapter's root hook shows the error page; one from the error page itself is a full load", () =>
  quiet(async () => {
    const { updates, app, navigator } = renderFailureSetup(() => false)
    await navigator.navigate("/plain")
    reportClientError(app, new Error("late"), { render: true })
    expect(updates).toEqual(["plain", "error"])
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 500, message: "late" })
    expect(assigned).toEqual([])
    reportClientError(app, new Error("error page broke"), { render: true })
    expect(assigned).toEqual(["http://localhost/plain"])
  }))

test("a broken error page on the first URL of the document does not reload", () =>
  quiet(async () => {
    const { app } = renderFailureSetup((route) => route === "error")
    reportClientError(app, new Error("first render broke"), { render: true })
    expect(assigned).toEqual([])
  }))

test("a loader error on a client navigation calls app:error once", () =>
  quiet(async () => {
    const { hooked, navigator } = renderFailureSetup(
      () => false,
      async () => routesAnswer({ fast: { error: createError({ status: 418, message: "teapot" }) } }),
    )
    await navigator.navigate("/fast")
    await Bun.sleep(0)
    expect(hooked.map((error) => (error as Error).message)).toEqual(["teapot"])
  }))

test("showError calls app:error once, and a fatal error reported by an adapter does too", () =>
  quiet(async () => {
    const { hooked, app } = renderFailureSetup(() => false)
    setErrorStore(app.error)
    try {
      showError(createError({ status: 409, message: "conflict" }))
      reportClientError(app, createError({ status: 403, message: "fatal", fatal: true }), { render: false })
    } finally {
      setErrorStore(undefined)
    }
    await Bun.sleep(0)
    expect(hooked.map((error) => (error as Error).message)).toEqual(["conflict", "fatal"])
    expect(app.error!.get()).toEqual({ url: "/", route: "index", status: 403, message: "fatal" })
  }))
