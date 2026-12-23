import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { redirect } from "../redirect.ts"
import { holdChunks } from "../chunk.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import { emptyClientPaths } from "../client-paths.ts"
import { setBuildId } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
import type { PageMeta } from "../../adapter/types.ts"
import {
  bindNavigator,
  documentListeners,
  entry,
  install,
  jsonResponse,
  loadPage,
  makeNavigator,
  page,
  pop,
  root,
  routesAnswer,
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

describe("the repaint before a click navigation", () => {
  let frames: Array<() => void> = []
  const holdFrames = () => {
    frames = []
    ;(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (fn: () => void) => void frames.push(fn)
  }
  const settle = async () => {
    for (let round = 0; round < 12; round++) {
      for (const frame of frames.splice(0)) frame()
      await Bun.sleep(1)
    }
  }
  const repaintSetup = (navigation?: { repaint?: boolean }, app = testApp(), extra: Partial<NavigatorOptions> = {}) => {
    const calls: string[] = []
    navigator = makeNavigator({
      app,
      root,
      routes: [
        page("index", "/"),
        page("plain", "/plain"),
        {
          ...page("fast", "/fast"),
          component: async () => ({
            default: "fast",
            meta: { middleware: [(to) => void calls.push(to.path)] },
          }),
        },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
      fetch: async () => routesAnswer({}),
      ...(navigation ? { navigation } : {}),
      ...extra,
    })
    return { calls, navigator }
  }
  const click = (href: string, attributes: Record<string, string> = {}) => {
    const all: Record<string, string> = { href, ...attributes }
    const target = {
      getAttribute: (name: string) => all[name] ?? null,
      hasAttribute: (name: string) => Object.hasOwn(all, name),
    }
    for (const fn of documentListeners.get("click") ?? [])
      fn({
        target: { closest: () => target },
        composedPath: () => [target],
        button: 0,
        defaultPrevented: false,
        preventDefault() {},
      } as never)
  }
  /** Runs the microtasks queued by now and those they queue, and no task. */
  const microtasks = async () => {
    for (let turn = 0; turn < 500; turn++) await Promise.resolve()
  }
  beforeEach(() => {
    Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
    holdFrames()
  })
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).HTMLAnchorElement
  })

  test("the first middleware call of a click comes after the frame and the task after it", async () => {
    const { calls } = repaintSetup()
    click("/fast")
    await Bun.sleep(5)
    expect(calls).toEqual([])
    for (const frame of frames.splice(0)) frame()
    await Promise.resolve()
    expect(calls).toEqual([])
    await until(() => calls.length > 0)
    expect(calls).toEqual(["/fast"])
    await settle()
  })

  test("a click that only drops the hash of the page on screen schedules no repaint frame, a click to another page schedules one", async () => {
    const { navigator } = repaintSetup()
    const first = navigator.navigate("/plain#a")
    await settle()
    await first
    expect(location.href).toBe("http://localhost/plain#a")
    const before = frames.length
    click("/plain")
    expect(frames).toHaveLength(before)
    await settle()
    click("/fast")
    expect(frames).toHaveLength(before + 1)
    await settle()
  })

  test("a click without requestAnimationFrame starts at once and the navigation still ends", async () => {
    delete (globalThis as Record<string, unknown>).requestAnimationFrame
    const { calls, navigator } = repaintSetup()
    click("/fast")
    await until(() => calls.length > 0 && navigator.get().state === "idle")
    expect(calls).toEqual(["/fast"])
    expect(navigator.get().state).toBe("idle")
  })

  test("repaint: false starts the click at once", async () => {
    const { calls } = repaintSetup({ repaint: false })
    click("/fast")
    await until(() => calls.length > 0)
    expect(calls).toEqual(["/fast"])
    await settle()
  })

  test("navigate() from code does not wait for a frame", async () => {
    const { calls, navigator } = repaintSetup()
    const navigation = navigator.navigate("/fast")
    await until(() => calls.length > 0)
    expect(calls).toEqual(["/fast"])
    await settle()
    await navigation
  })

  test("a newer click during the wait replaces the older one, which never starts", async () => {
    const { calls } = repaintSetup()
    click("/fast")
    click("/plain")
    await settle()
    await until(() => location.href === "http://localhost/plain")
    expect(calls).toEqual([])
    expect(location.href).toBe("http://localhost/plain")
  })

  test("a navigator destroyed during the wait starts nothing", async () => {
    const { calls, navigator } = repaintSetup()
    click("/fast")
    navigator.destroy()
    await settle()
    expect(calls).toEqual([])
    expect(location.href).toBe("http://localhost/")
  })

  describe("a click whose page is held", () => {
    beforeEach(() => holdChunks(true))
    afterEach(() => holdChunks(false))

    /** A navigator whose `/fast` page was shown once, so its chunk is held, with the page `/` on screen again. */
    const heldSetup = async (navigation?: { repaint?: boolean }, extra?: Partial<NavigatorOptions>) => {
      const app = testApp()
      const started: Array<{ path: string; frames: number }> = []
      app.hooks!.hook("page:beforeNavigate", ({ to }) => void started.push({ path: to!.path, frames: frames.length }))
      const { calls, navigator } = repaintSetup(navigation, app, extra)
      const shown = navigator.navigate("/fast")
      await settle()
      await shown
      const back = navigator.navigate("/")
      await settle()
      await back
      calls.length = 0
      started.length = 0
      return { calls, started, navigator }
    }

    test("starts in the task after the click, with no frame", async () => {
      const { calls, started } = await heldSetup()
      const frameCount = frames.length
      click("/fast")
      await microtasks()
      expect(started).toEqual([])
      await until(() => started.length > 0)
      expect(started).toEqual([{ path: "/fast", frames: frameCount }])
      await until(() => calls.length > 0)
      expect(calls).toEqual(["/fast"])
      await settle()
      expect(location.href).toBe("http://localhost/fast")
    })

    test("a click to a page the payload list names empty starts in the task after the click and sends no request", async () => {
      setBuildId("b1")
      try {
        const sent: string[] = []
        const { calls, started } = await heldSetup(undefined, {
          paths: { ...emptyClientPaths(), payloads: true },
          fetch: async (input) => {
            sent.push(input)
            return new URL(input, "http://localhost").pathname === "/_payloads.json"
              ? jsonResponse({ buildId: "b1", paths: [], empty: ["/fast"] })
              : routesAnswer({})
          },
        })
        const frameCount = frames.length
        click("/fast")
        await microtasks()
        expect(started).toEqual([])
        await until(() => started.length > 0)
        expect(started).toEqual([{ path: "/fast", frames: frameCount }])
        await until(() => calls.length > 0)
        await settle()
        expect(location.href).toBe("http://localhost/fast")
        expect(sent).toEqual(["/_payloads.json?_b=b1"])
      } finally {
        setBuildId(undefined)
      }
    })

    test("a click to a page whose kept data is old starts in the task after the click; with staleReload blocking it waits for the frame", async () => {
      for (const staleReload of ["background", "blocking"] as const) {
        const { started, navigator } = await heldSetup(undefined, {
          routes: [page("index", "/"), loadPage("fast", "/fast")],
          fetch: async () => routesAnswer({ fast: 1 }),
          data: { staleReload },
        })
        const frameCount = frames.length
        click("/fast")
        await Bun.sleep(20)
        expect(started).toEqual(staleReload === "background" ? [{ path: "/fast", frames: frameCount }] : [])
        await settle()
        expect(started.map((entry) => entry.path)).toEqual(["/fast"])
        navigator.destroy()
        history.replaceState(null, "", "/")
      }
    })

    test("two quick clicks start only the second", async () => {
      const { started } = await heldSetup()
      click("/fast")
      click("/fast")
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/fast"])
    })

    test("a navigation that starts before the task drops the click", async () => {
      const { started, navigator } = await heldSetup()
      click("/fast")
      const other = navigator.navigate("/plain")
      await settle()
      await other
      expect(started.map((entry) => entry.path)).toEqual(["/plain"])
      expect(location.href).toBe("http://localhost/plain")
    })

    test("a refresh before the task does not drop the click", async () => {
      const { started, navigator } = await heldSetup()
      click("/fast")
      void navigator.refresh()
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/fast"])
      expect(location.href).toBe("http://localhost/fast")
    })

    test("a pop back to the page on screen before the task drops the click", async () => {
      const { started } = await heldSetup()
      click("/fast")
      pop("/", entry())
      await settle()
      expect(started).toEqual([])
      expect(location.href).toBe("http://localhost/")
    })

    test("a popstate that arrives before the task drops the click", async () => {
      const { started, navigator } = await heldSetup()
      const away = navigator.navigate("/plain")
      await settle()
      await away
      const back = entry()
      started.length = 0
      click("/fast")
      pop("/", back)
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/"])
      expect(location.href).toBe("http://localhost/")
    })

    test("a navigator destroyed before the task starts nothing", async () => {
      const { started, navigator } = await heldSetup()
      click("/fast")
      navigator.destroy()
      await settle()
      expect(started).toEqual([])
    })

    test("a click to a page whose chunk is not held still waits for the frame", async () => {
      const { started } = await heldSetup()
      const frameCount = frames.length
      click("/plain")
      await microtasks()
      expect(started).toEqual([])
      expect(frames).toHaveLength(frameCount + 1)
      await settle()
      await until(() => started.length > 0)
      expect(started.map((entry) => entry.path)).toEqual(["/plain"])
    })

    test("repaint: false starts a held and a waiting click at once", async () => {
      const { started } = await heldSetup({ repaint: false })
      const frameCount = frames.length
      click("/fast")
      await microtasks()
      expect(started).toEqual([{ path: "/fast", frames: frameCount }])
      await settle()
      started.length = 0
      click("/plain")
      await microtasks()
      expect(started.map((entry) => entry.path)).toEqual(["/plain"])
      await settle()
    })

    test("a held click ends an older click that waits for its frame", async () => {
      const { started, calls } = await heldSetup()
      click("/plain")
      click("/fast")
      await settle()
      await until(() => location.href === "http://localhost/fast" && calls.length > 0)
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/fast"])
      expect(location.href).toBe("http://localhost/fast")
    })

    test("a held click on a link with data-hamur-reload is left to the browser", async () => {
      const { started } = await heldSetup()
      const frameCount = frames.length
      click("/fast", { "data-hamur-reload": "" })
      await settle()
      expect(started).toEqual([])
      expect(frames.length).toBe(frameCount)
      expect(location.href).toBe("http://localhost/")
    })

    test("a click on a page whose data a prefetch holds starts in the next task and sends no request", async () => {
      const requests: string[] = []
      const app = testApp()
      const started: Array<{ path: string; frames: number }> = []
      app.hooks!.hook("page:beforeNavigate", ({ to }) => void started.push({ path: to!.path, frames: frames.length }))
      navigator = makeNavigator({
        app,
        root,
        routes: [page("index", "/"), loadPage("docs", "/docs")],
        baseURL: "/",
        payload: {},
        adapter: { update() {} },
        fetch: async (input) => (requests.push(input), routesAnswer({ docs: { title: "Docs" } })),
      })
      const result = await navigator.prefetch("/docs")
      expect(result).toEqual({ type: "loaded", data: { docs: { title: "Docs" } } })
      expect(requests).toEqual(["/docs"])
      const frameCount = frames.length
      click("/docs")
      await microtasks()
      expect(started).toEqual([])
      await until(() => started.length > 0)
      expect(started).toEqual([{ path: "/docs", frames: frameCount }])
      await settle()
      await until(() => navigator!.get().state === "idle" && location.href === "http://localhost/docs")
      expect(requests).toEqual(["/docs"])
      expect(navigator.get().state).toBe("idle")
    })

    const prefetchedDocs = async () => {
      const requests: string[] = []
      const app = testApp()
      const started: string[] = []
      app.hooks!.hook("page:beforeNavigate", ({ to }) => void started.push(to!.path))
      navigator = makeNavigator({
        app,
        root,
        routes: [page("index", "/"), loadPage("docs", "/docs"), page("other", "/other")],
        baseURL: "/",
        payload: {},
        adapter: { update() {} },
        fetch: async (input) => (requests.push(input), routesAnswer({ docs: { title: "Docs" } })),
      })
      await navigator.prefetch("/docs")
      requests.length = 0
      return { requests, started, navigator }
    }

    test("two quick clicks on the page a prefetch holds keep it: the loader runs once and the page starts once", async () => {
      const { requests, started } = await prefetchedDocs()
      click("/docs")
      click("/docs")
      await settle()
      await until(() => location.href === "http://localhost/docs")
      expect(started).toEqual(["/docs"])
      expect(requests).toEqual([])
    })

    test("a click on another page after a held click drops the held page's prefetch", async () => {
      const { requests, started, navigator } = await prefetchedDocs()
      click("/docs")
      click("/other")
      await settle()
      await until(() => location.href === "http://localhost/other")
      expect(started).toEqual(["/other"])
      const shown = navigator.navigate("/docs")
      await settle()
      await shown
      expect(requests).toEqual(["/docs"])
    })
  })
})

test("a folder config's middleware keeps the whole query in the key of a shared load, as a page's own does", async () => {
  const pass = () => undefined
  const cases: Array<[string, LazyRoute["folderConfig"], PageMeta | undefined, number]> = [
    ["folder middleware", [async () => ({ meta: { middleware: [pass] } })], undefined, 2],
    ["page middleware", undefined, { middleware: [pass] }, 2],
    ["no middleware", [async () => ({ meta: { layout: false } })], undefined, 1],
  ]
  for (const [label, folderConfig, meta, expected] of cases) {
    let runs = 0
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        {
          ...loadPage("posts", "/posts"),
          searchKeys: ["page"],
          sharedLoader: async () => ({ load: () => (runs++, {}) }),
          component: async () => ({ default: "posts", ...(meta ? { meta } : {}) }),
          ...(folderConfig ? { folderConfig } : {}),
        },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    await navigator.navigate("/")
    await navigator.prefetch("/posts?page=2&other=x")
    await navigator.navigate("/posts?page=2&other=y")
    expect(runs, label).toBe(expected)
    navigator.destroy()
  }
})

test("a module's middleware keeps the whole query in the key of a shared load", async () => {
  for (const [label, middleware, expected] of [
    ["module middleware", [{ name: "pass", load: async () => ({ default: () => undefined }) }], 2],
    ["none", [], 1],
  ] as const) {
    let runs = 0
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        {
          ...loadPage("posts", "/posts"),
          searchKeys: ["page"],
          sharedLoader: async () => ({ load: () => (runs++, {}) }),
          component: async () => ({ default: "posts" }),
        },
      ],
      middleware: [...middleware],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    await navigator.navigate("/")
    await navigator.prefetch("/posts?page=2&other=x")
    await navigator.navigate("/posts?page=2&other=y")
    expect(runs, label).toBe(expected)
    navigator.destroy()
  }
})

test("a page with no load file: a route middleware that awaits a check redirects on a client navigation, and the page never commits", async () => {
  const updates: string[] = []
  let checks = 0
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("login", "/login"),
      {
        ...page("safe", "/safe"),
        component: async () => ({
          default: "safe",
          meta: {
            middleware: [
              async () => {
                checks++
                await Promise.resolve()
                return redirect("/login")
              },
            ],
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void updates.push(ctx.route.path) },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  await navigator.navigate("/safe")
  expect(checks).toBe(1)
  expect(updates).toEqual(["/", "/login"])
})

test("a client middleware redirect to a named route navigates to its URL under baseURL; an unknown name shows the error page", async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const [baseURL, prefix] of [
      ["/", ""],
      ["/docs/", "/docs"],
    ] as const) {
      const updates: Array<{ route: string; path: string; error?: unknown }> = []
      const make = (location: unknown) => async () => ({
        default: "guarded",
        meta: { middleware: [() => redirect(location as never)] },
      })
      navigator = makeNavigator({
        root,
        routes: [
          page("index", "/"),
          { ...page("blog", "/blog"), children: [page("blog-slug", "/blog/:slug")] },
          {
            ...page("guarded", "/guarded"),
            component: make({ name: "blog-slug", params: { slug: "x" }, query: { a: "1" } }),
          },
          { ...page("lost", "/lost"), component: make({ name: "nope" }) },
        ],
        errorPage: "E",
        baseURL,
        payload: {},
        adapter: {
          update: (ctx) => void updates.push({ route: ctx.route.name, path: ctx.route.path, error: ctx.payload.error }),
        },
        fetch: async () => routesAnswer({}),
      })
      await navigator.navigate(`${prefix}/guarded`)
      expect(updates).toEqual([{ route: "blog-slug", path: "/blog/x", error: undefined }])
      expect(location.href).toBe(`http://localhost${prefix}/blog/x?a=1`)
      await navigator.navigate(`${prefix}/lost`)
      expect(updates[1]).toMatchObject({ route: "error", error: { status: 500 } })
      navigator.destroy()
    }
  } finally {
    console.error = original
  }
})

test("a client middleware redirect to a string app path navigates under baseURL once", async () => {
  for (const [baseURL, prefix] of [
    ["/", ""],
    ["/docs/", "/docs"],
  ] as const) {
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        page("login", "/login"),
        {
          ...page("guarded", "/guarded"),
          component: async () => ({ default: "guarded", meta: { middleware: [() => redirect("/login?a=1")] } }),
        },
      ],
      baseURL,
      payload: {},
      adapter: { update: (ctx) => void updates.push(ctx.route.path) },
      fetch: async () => routesAnswer({}),
    })
    await navigator.navigate(`${prefix}/guarded`)
    expect(updates).toEqual(["/login"])
    expect(location.href).toBe(`http://localhost${prefix}/login?a=1`)
    navigator.destroy()
  }
})
