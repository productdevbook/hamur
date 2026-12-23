import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { redirect } from "../redirect.ts"
import { navigatorReady, speculated, type Navigator, type NavigatorOptions } from "./index.ts"
import { read } from "../read.ts"
import type { LayoutLoader, LazyRoute } from "../routes.ts"
import {
  AnchorStub,
  bindNavigator,
  documentListeners,
  entry,
  g,
  goes,
  guardSetup,
  hoverAnchor,
  install,
  makeNavigator,
  page,
  pop,
  prefetchSetup,
  readPage,
  root,
  routesAnswer,
  settle,
  setup,
  shownData,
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

test("a navigation that took a prefetched shared load aborts that load's signal when it is superseded", async () => {
  let seen: AbortSignal | undefined
  let runs = 0
  let release = () => {}
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("about", "/about"),
      {
        ...page("slow", "/slow"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: (context) => {
            const { signal } = context as unknown as { signal: AbortSignal }
            runs++
            seen = signal
            return new Promise((done) => {
              release = () => done({})
              signal.addEventListener("abort", () => done({}), { once: true })
            })
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: () => {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  void navigator.prefetch("/slow")
  while (!seen) await Bun.sleep(1)
  const slow = navigator.navigate("/slow")
  await Bun.sleep(5)
  expect(seen.aborted).toBe(false)
  await navigator.navigate("/about")
  expect(seen.aborted).toBe(true)
  release()
  await slow
  expect(runs).toBe(1)
})

test("a navigation superseded before it reaches a prefetched shared load aborts it, and the next one reads again", async () => {
  const signals: AbortSignal[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("about", "/about"),
      {
        ...page("slow", "/slow"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: (context) => {
            const { signal } = context as unknown as { signal: AbortSignal }
            signals.push(signal)
            return new Promise((done) => signal.addEventListener("abort", () => done({}), { once: true }))
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: () => {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  void navigator.prefetch("/slow")
  while (!signals.length) await Bun.sleep(1)
  void navigator.navigate("/slow")
  await navigator.navigate("/about")
  expect(signals[0]!.aborted).toBe(true)
  void navigator.navigate("/slow")
  while (signals.length < 2) await Bun.sleep(1)
  expect(signals[1]!.aborted).toBe(false)
  await navigator.navigate("/about")
  expect(signals[1]!.aborted).toBe(true)
})

test("a hover with no navigation keeps its shared load running when another navigation ends", async () => {
  let seen: AbortSignal | undefined
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("about", "/about"),
      {
        ...page("slow", "/slow"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: (context) => {
            seen = (context as unknown as { signal: AbortSignal }).signal
            return new Promise(() => {})
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: () => {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  void navigator.prefetch("/slow")
  while (!seen) await Bun.sleep(1)
  await navigator.navigate("/about")
  expect(seen.aborted).toBe(false)
})

describe("a navigation that settled no longer holds a hover on its target", () => {
  const hoverAfter = async (first: () => unknown) => {
    let runs = 0
    let seen: AbortSignal | undefined
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        page("login", "/login"),
        page("x", "/x"),
        {
          ...page("slow", "/slow"),
          hasLoader: true,
          sharedLoader: async () => ({
            load: (context) => {
              if (++runs === 1) return first()
              seen = (context as unknown as { signal: AbortSignal }).signal
              return new Promise(() => {})
            },
          }),
        },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({}),
    })
    await navigator.navigate("/")
    await navigator.navigate("/slow")
    void navigator.prefetch("/slow")
    while (!seen) await Bun.sleep(1)
    await navigator.navigate("/x")
    expect(seen.aborted).toBe(false)
    expect(runs).toBe(2)
  }

  test("one that redirected", () =>
    hoverAfter(() => {
      throw redirect("/login")
    }))

  test("one that failed", () =>
    hoverAfter(() => {
      throw new Error("no")
    }))
})

test("a navigation to a page a prefetch read also reads what its layout, which only the page's module names, asks for", async () => {
  const updates: Array<Record<string, unknown>> = []
  const around = read(Object.assign(async () => "layout", { id: "shell" }))
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      {
        ...readPage("inner", "/inner", () => "page"),
        component: async () => ({ default: "inner", meta: { layout: "shell" } }),
      },
    ],
    layouts: {
      shell: Object.assign(async () => ({ default: "shell", reads: { page: around } }), {
        reads: { page: { h: "shell", code: true } },
      }) as LayoutLoader,
    },
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(shownData(ctx.payload)) },
  })
  await navigator.prefetch("/inner")
  await navigator.navigate("/inner")
  expect(updates.at(-1)).toEqual({ "layout:shell": "layout", inner: "page" })
})

test("a navigation fetches again when the prefetch failed", async () => {
  let calls = 0
  const { updates, requests, navigator } = setup(async () => {
    if (++calls === 1) throw new Error("offline")
    return routesAnswer({ fast: { n: 2 } })
  })
  await navigator.prefetch("/fast")
  await navigator.navigate("/fast")
  expect(requests).toHaveLength(2)
  expect(updates).toEqual([{ route: "fast", data: { fast: { n: 2 } }, path: "/fast" }])
})

test("prefetch loads the layout chunk after the page chunks and ignores an unknown layout", async () => {
  const calls: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      { ...page("a", "/a"), component: async () => (calls.push("page:a"), { default: "a", meta: { layout: "x" } }) },
      { ...page("b", "/b"), component: async () => ({ default: "b", meta: { layout: "missing" } }) },
    ],
    layouts: { x: async () => (calls.push("layout:x"), { default: "X" }) },
    baseURL: "/",
    payload: {},
    adapter: { update() {} },
  })
  await navigator.prefetch("/a")
  expect(calls).toEqual(["page:a", "layout:x"])
  await navigator.prefetch("/b")
  expect(calls).toEqual(["page:a", "layout:x"])
})

describe("tap, render and prefetchDelay", () => {
  class DelayedAnchor extends hoverAnchor {
    override getAttribute(name: string) {
      return name === "data-hamur-prefetch-delay" ? "50" : super.getAttribute(name)
    }
  }

  test("a pointerdown on a tap link starts the chunk import before the click, even under saveData; a hover does nothing", async () => {
    const { fire, cleanup, stats } = prefetchSetup({ saveData: true })
    try {
      const anchor = new AnchorStub("/blog/t", "tap")
      fire("mouseover", anchor)
      await Bun.sleep(10)
      expect(stats().chunkLoads).toBe(0)
      fire("pointerdown", anchor)
      await until(() => stats().chunkLoads > 0)
      expect(stats().chunkLoads).toBeGreaterThan(0)
      expect(documentListeners.get("touchstart") ?? []).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  test("the pointerdown on a default link the hover prefetched sends no second request", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const anchor = new hoverAnchor("/blog/h")
      fire("mouseover", anchor)
      await until(() => requests.length > 0)
      fire("pointerdown", anchor)
      await Bun.sleep(20)
      expect(requests).toEqual(["/blog/h"])
    } finally {
      cleanup()
    }
  })

  test("a 30 ms hover with prefetchDelay 50 sends no request and a 60 ms one sends one", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const anchor = new DelayedAnchor("/blog/h")
      fire("mouseover", anchor)
      await Bun.sleep(30)
      fire("mouseout", anchor)
      await Bun.sleep(40)
      expect(requests).toEqual([])
      fire("mouseover", anchor)
      await until(() => requests.length > 0)
      fire("mouseout", anchor)
      await Bun.sleep(30)
      expect(requests).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("a click within prefetchDelay cancels the delayed prefetch", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const anchor = new DelayedAnchor("/blog/h")
      fire("mouseover", anchor)
      await Bun.sleep(10)
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => anchor },
          composedPath: () => [anchor],
          button: 0,
          defaultPrevented: false,
          preventDefault() {},
        } as never)
      await until(() => location.href === "http://localhost/blog/h" && navigator!.get().state === "idle")
      const afterClick = requests.length
      await Bun.sleep(70)
      expect(requests).toHaveLength(afterClick)
    } finally {
      cleanup()
    }
  })

  test("a refused hover prefetch is not kept, and the press that focuses the link sends no second one; keyboard focus does", async () => {
    const sent: unknown[] = []
    const refuse = async (input: unknown) => {
      sent.push(input)
      return routesAnswer({ post: { error: { status: 401, message: "Sign in first" } } })
    }
    const { fire, cleanup } = prefetchSetup(undefined, { fetch: refuse })
    try {
      const anchor = new hoverAnchor("/blog/h")
      fire("mouseover", anchor)
      await until(() => sent.length === 1)
      await Bun.sleep(20)
      fire("mousedown", anchor)
      fire("focusin", anchor)
      fire("mouseup", anchor)
      await Bun.sleep(20)
      expect(sent).toHaveLength(1)
      fire("focusin", anchor)
      await until(() => sent.length === 2)
      expect(sent).toHaveLength(2)
    } finally {
      cleanup()
    }
  })

  test("a mouseout into the link's own child keeps the delayed prefetch", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const child = {}
      const anchor = Object.assign(new DelayedAnchor("/blog/h"), { contains: (node: unknown) => node === child })
      fire("mouseover", anchor)
      await Bun.sleep(10)
      fire("mouseout", anchor, child)
      await until(() => requests.length > 0)
      await Bun.sleep(30)
      expect(requests).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("render links are queued after mount without being observed, at most 4 at once, chunks only", async () => {
    const { observed, requests, runIdle, idle, cleanup, stats } = prefetchSetup(undefined, {}, "render")
    try {
      expect(observed).toHaveLength(0)
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(stats()).toEqual({ chunkLoads: 100, maxInFlight: 4 })
      expect(requests).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("canAutoPrefetch still holds render links back under saveData", async () => {
    const { idle, runIdle, cleanup, stats } = prefetchSetup({ saveData: true }, {}, "render")
    try {
      expect(idle).toHaveLength(0)
      await runIdle()
      expect(stats().chunkLoads).toBe(0)
    } finally {
      cleanup()
    }
  })

  test("render links a navigation dropped are queued again once it ends", async () => {
    const { runIdle, idle, cleanup, stats } = prefetchSetup(undefined, {}, "render")
    try {
      idle.shift()!()
      expect(stats().chunkLoads).toBe(4)
      await navigator!.navigate("/plain")
      await until(() => idle.length > 0)
      await runIdle()
      expect(stats().chunkLoads).toBe(100)
    } finally {
      cleanup()
    }
  })
})

describe("plain anchors and document targets", () => {
  type FakeLink = { rel: string; as: string; href: string; getAttribute(name: string): string | undefined }
  const documentLinks = () => {
    const links: FakeLink[] = []
    const fake = document as unknown as {
      head: { append(link: FakeLink): void }
      createElement: () => FakeLink
      querySelectorAll: () => unknown[]
    }
    fake.head = { append: (link) => void links.push(link) }
    fake.createElement = () =>
      ({
        rel: "",
        as: "",
        href: "",
        getAttribute() {
          return (this as unknown as Record<string, string>)[arguments[0] as string]
        },
      }) as FakeLink
    fake.querySelectorAll = () => links
    return links
  }
  const bare: LazyRoute = {
    ...page("bare", "/bare"),
    component: async () => ({ default: "bare", meta: { scripts: false } }),
  }

  test("an anchor appended after mount is observed once per animation frame, however many mutations arrive", async () => {
    const { observed, mutate, cleanup } = prefetchSetup()
    try {
      const late = new AnchorStub("/blog/late")
      let scans = 0
      ;(document as unknown as { querySelectorAll: () => unknown[] }).querySelectorAll = () => (scans++, [late])
      mutate(late)
      mutate(late)
      mutate(late)
      expect(scans).toBe(0)
      await until(() => scans > 0)
      expect(scans).toBe(1)
      expect(observed.filter((anchor) => anchor === late)).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("a render anchor appended after mount is queued for the idle prefetch", async () => {
    const { idle, mutate, runIdle, cleanup, stats } = prefetchSetup(undefined, {}, "render")
    try {
      await runIdle()
      const before = stats().chunkLoads
      const late = new AnchorStub("/blog/late", "render")
      ;(document as unknown as { querySelectorAll: () => unknown[] }).querySelectorAll = () => [late]
      mutate(late)
      await until(() => idle.length > 0)
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(stats().chunkLoads).toBeGreaterThan(before)
    } finally {
      cleanup()
    }
  })

  test("hovering a link to a scripts: false page adds one prefetch link for the document and no preloads", async () => {
    const { hoverOn, cleanup } = prefetchSetup(undefined, { routes: [page("index", "/"), bare] })
    try {
      const links = documentLinks()
      hoverOn(new hoverAnchor("/bare"))
      await until(() => links.length > 0)
      hoverOn(new hoverAnchor("/bare"))
      await Bun.sleep(20)
      expect(links.map(({ rel, as, href }) => ({ rel, as, href }))).toEqual([
        { rel: "prefetch", as: "document", href: "http://localhost/bare" },
      ])
    } finally {
      cleanup()
    }
  })

  test("a scripts: false target still gets its document prefetch where speculation rules are on, because they select only reload and external links", async () => {
    const { hoverOn, cleanup } = prefetchSetup(undefined, { routes: [page("index", "/"), bare] })
    const had = Object.getOwnPropertyDescriptor(globalThis, "HTMLScriptElement")
    Object.defineProperty(globalThis, "HTMLScriptElement", {
      value: { supports: () => true },
      configurable: true,
      writable: true,
    })
    try {
      const links = documentLinks()
      ;(document as unknown as { querySelector: () => unknown }).querySelector = () => ({ textContent: "{}" })
      hoverOn(new hoverAnchor("/bare"))
      await until(() => links.length > 0)
      expect(links.map(({ as, href }) => ({ as, href }))).toEqual([{ as: "document", href: "http://localhost/bare" }])
    } finally {
      if (had) Object.defineProperty(globalThis, "HTMLScriptElement", had)
      else delete g.HTMLScriptElement
      cleanup()
    }
  })

  test("useRouter().prefetch of a scripts: false page follows the same rule, adding the document link once", async () => {
    const { requests, cleanup } = prefetchSetup(undefined, {
      routes: [page("index", "/"), { ...page("bare", "/bare", true), component: bare.component }],
    })
    try {
      const links = documentLinks()
      expect(await navigator!.prefetch("/bare")).toEqual({ type: "chunks" })
      await navigator!.prefetch("/bare")
      expect(links.map(({ as, href }) => ({ as, href }))).toEqual([{ as: "document", href: "http://localhost/bare" }])
      expect(requests.length).toBeLessThanOrEqual(1)
    } finally {
      cleanup()
    }
  })

  test("a data-hamur-reload link is prefetched as a document without loading its chunks", async () => {
    const { hoverOn, cleanup, stats } = prefetchSetup()
    try {
      const links = documentLinks()
      class ReloadAnchor extends hoverAnchor {
        override hasAttribute(name: string) {
          return name === "data-hamur-reload" || super.hasAttribute(name)
        }
      }
      hoverOn(new ReloadAnchor("/blog/x"))
      await until(() => links.length > 0)
      expect(links.map(({ as, href }) => ({ as, href }))).toEqual([{ as: "document", href: "http://localhost/blog/x" }])
      expect(stats().chunkLoads).toBe(0)
    } finally {
      cleanup()
    }
  })
})

describe("chunk graph prefetch", () => {
  const prefetching = (connection?: object) => {
    const calls: number[] = []
    g.__hamur_prefetch = () => void calls.push(calls.length)
    const route = {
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
    const setup = prefetchSetup(connection, { route, payload: { route: "index", data: {} } })
    return { calls, ...setup, cleanup: () => (delete g.__hamur_prefetch, setup.cleanup()) }
  }

  test("after the first mount the chunk graph is scanned once, at idle time", async () => {
    const { calls, idle, runIdle, cleanup } = prefetching()
    try {
      expect(idle).toHaveLength(0)
      navigatorReady(navigator!)
      expect(idle).toHaveLength(1)
      expect(calls).toHaveLength(0)
      await runIdle()
      expect(calls).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("each navigation schedules one more scan, however many ended before the idle callback", async () => {
    const { calls, idle, runIdle, cleanup } = prefetching()
    try {
      navigatorReady(navigator!)
      await runIdle()
      await navigator!.navigate("/plain")
      await navigator!.navigate("/")
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(calls).toHaveLength(2)
    } finally {
      cleanup()
    }
  })

  test("canAutoPrefetch holds the scan back under saveData", async () => {
    const { calls, idle, runIdle, cleanup } = prefetching({ saveData: true })
    try {
      navigatorReady(navigator!)
      await navigator!.navigate("/plain")
      expect(idle).toHaveLength(0)
      await runIdle()
      expect(calls).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  test("a build without a chunk graph schedules nothing", async () => {
    const { idle, cleanup } = prefetchSetup()
    try {
      navigatorReady(navigator!)
      await navigator!.navigate("/plain")
      expect(idle).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  test("a destroyed navigator runs no queued scan", async () => {
    const { calls, idle, cleanup } = prefetching()
    try {
      navigatorReady(navigator!)
      expect(idle).toHaveLength(1)
      navigator!.destroy()
      idle.shift()!()
      await Bun.sleep(5)
      expect(calls).toHaveLength(0)
    } finally {
      cleanup()
    }
  })
})

describe("render imports preload", () => {
  const recording = () => {
    const log: string[] = []
    g.__hamur_render = (names: string[]) => void log.push(`render ${names.join(",")}`)
    return { log, done: () => void delete g.__hamur_render }
  }

  test("a navigation calls __hamur_render with the chain and the root before the first module import, then with the page's layout", async () => {
    const { log, done } = recording()
    try {
      navigator = makeNavigator({
        root,
        routes: [
          page("plain", "/plain"),
          {
            ...page("admin", "/admin"),
            component: async () => (log.push("import admin"), { default: "admin", meta: { layout: "admin" } }),
          },
        ],
        layouts: { default: async () => ({ default: "D" }), admin: async () => ({ default: "A" }) },
        baseURL: "/",
        payload: {},
        adapter: { update() {} },
      })
      await navigator.navigate("/plain")
      log.length = 0
      await navigator.navigate("/admin")
      expect(log).toEqual(["render admin,app:root", "import admin", "render layout:admin"])
      log.length = 0
      await navigator.navigate("/plain")
      expect(log).toEqual(["render plain,app:root", "render layout:default"])
    } finally {
      done()
    }
  })

  test("the first navigation of a resumed page also preloads the layout on screen, which never ran in the browser; later ones do not", async () => {
    const { log, done } = recording()
    try {
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), page("about", "/about"), page("plain", "/plain")],
        layouts: { default: async () => ({ default: "D" }) },
        baseURL: "/",
        route: {
          name: "index",
          path: "/",
          fullPath: "/",
          params: {},
          query: {},
          search: {},
          hash: "",
          meta: {},
          matched: [],
        },
        payload: { route: { meta: {}, search: {} }, data: {}, state: {}, config: {}, serverRendered: true },
        hydrated: true,
        resumed: true,
        adapter: { update() {} },
      })
      navigatorReady(navigator)
      await navigator.navigate("/about")
      expect(log).toEqual(["render about,app:root,layout:default", "render layout:default"])
      log.length = 0
      await navigator.navigate("/plain")
      expect(log).toEqual(["render plain,app:root"])
    } finally {
      done()
    }
  })

  test("a hover and a focus prefetch call it with the target's chain; a visible link's prefetch does not", async () => {
    const { log, done } = recording()
    const { hover, focus, showAll, runIdle, cleanup, stats } = prefetchSetup()
    try {
      showAll()
      await runIdle()
      expect(stats().chunkLoads).toBe(100)
      expect(log).toEqual([])
      hover()
      await until(() => log.length > 0)
      expect(log).toEqual(["render post,app:root"])
      log.length = 0
      focus()
      await until(() => log.length > 0)
      expect(log).toEqual(["render post,app:root"])
    } finally {
      cleanup()
      done()
    }
  })

  test("useRouter().prefetch calls it, and a build without render imports defines no function to call", async () => {
    const { log, done } = recording()
    const { cleanup } = prefetchSetup()
    try {
      await navigator!.prefetch("/plain")
      expect(log).toEqual(["render plain,app:root"])
      done()
      expect(await navigator!.prefetch("/plain")).toEqual({ type: "chunks" })
    } finally {
      cleanup()
      done()
    }
  })
})

test("100 visible links load chunks only, at most 4 at once, after an idle callback", async () => {
  const { observed, requests, showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
  try {
    expect(observed).toHaveLength(100)
    showAll()
    expect(stats().chunkLoads).toBe(0)
    expect(idle).toHaveLength(1)
    await runIdle()
    expect(stats()).toEqual({ chunkLoads: 100, maxInFlight: 4 })
    expect(requests).toEqual([])
  } finally {
    cleanup()
  }
})

class ClassedAnchor extends hoverAnchor {
  current = "/blog/h"
  classes = new Set<string>()
  classList = {
    add: (...tokens: string[]) => tokens.forEach((token) => this.classes.add(token)),
    remove: (...tokens: string[]) => tokens.forEach((token) => this.classes.delete(token)),
    contains: (token: string) => this.classes.has(token),
  }
  override getAttribute(name: string) {
    return name === "href" ? this.current : name === "data-hamur-prefetched-class" ? "ready" : super.getAttribute(name)
  }
}

test("a hovered link gets its prefetched class once the prefetch loaded, and loses it when its href changes", async () => {
  const { hoverOn, mutate, runIdle, cleanup } = prefetchSetup()
  try {
    const anchor = new ClassedAnchor("/blog/h")
    hoverOn(anchor)
    await until(() => anchor.classes.has("ready"))
    expect([...anchor.classes]).toEqual(["ready"])
    mutate(anchor)
    expect([...anchor.classes]).toEqual(["ready"])
    anchor.current = "/blog/other"
    mutate(anchor)
    expect([...anchor.classes]).toEqual([])
    await runIdle()
  } finally {
    cleanup()
  }
})

test("a prefetch that finishes after the anchor's href changed adds no class", async () => {
  const { hoverOn, requests, cleanup } = prefetchSetup()
  try {
    const anchor = new ClassedAnchor("/blog/h")
    hoverOn(anchor)
    anchor.current = "/blog/other"
    await until(() => requests.length > 0)
    await Bun.sleep(30)
    expect([...anchor.classes]).toEqual([])
  } finally {
    cleanup()
  }
})

class CarriedAnchor extends AnchorStub {
  constructor(
    path: string,
    readonly carried: string | null,
  ) {
    super(path)
  }
  override getAttribute(name: string) {
    return name === "href" ? this.path : null
  }
  override hasAttribute() {
    return false
  }
  closest(selector: string) {
    return selector === "[data-hamur-prefetch]" && this.carried !== null ? { getAttribute: () => this.carried } : null
  }
}

test('a plain anchor prefetches on hover through the closest data-hamur-prefetch, and "false" there turns it off', async () => {
  const { hoverOn, cleanup, stats } = prefetchSetup()
  try {
    hoverOn(new CarriedAnchor("/blog/h", null))
    await Bun.sleep(30)
    expect(stats().chunkLoads).toBe(0)
    hoverOn(new CarriedAnchor("/blog/h", "false"))
    await Bun.sleep(30)
    expect(stats().chunkLoads).toBe(0)
    hoverOn(new CarriedAnchor("/blog/h", "hover"))
    await until(() => stats().chunkLoads > 0)
    expect(stats().chunkLoads).toBeGreaterThan(0)
  } finally {
    cleanup()
  }
})

test('an external Link\'s data-hamur-prefetch="false" keeps an ancestor\'s data-hamur-prefetch="hover" from prefetching it', async () => {
  const { hoverOn, cleanup, stats } = prefetchSetup()
  const own: Record<string, string> = { href: "/blog/h", rel: "external", "data-hamur-prefetch": "false" }
  const body: Record<string, string> = { "data-hamur-prefetch": "hover" }
  class ExternalAnchor extends AnchorStub {
    override getAttribute(name: string) {
      return own[name] ?? null
    }
    override hasAttribute(name: string) {
      return name in own
    }
    closest(selector: string) {
      const name = selector.slice(1, -1)
      return name in own ? this : name in body ? { getAttribute: (key: string) => body[key] ?? null } : null
    }
  }
  try {
    hoverOn(new ExternalAnchor("/blog/h"))
    await Bun.sleep(30)
    expect(stats().chunkLoads).toBe(0)
  } finally {
    cleanup()
  }
})

test("the answer of a hover lives as long as the page's staleTime, else app.data.staleTime, and 30 seconds at least", async () => {
  const requestsAfter = async (meta: Record<string, unknown>, options: Partial<NavigatorOptions> = {}) => {
    let clock = 0
    const time = spyOn(performance, "now").mockImplementation(() => clock)
    const post = { ...page("post", "/blog/:slug", true), component: async () => ({ default: "post", meta }) }
    const { requests, cleanup } = prefetchSetup(undefined, {
      routes: [page("index", "/"), post],
      ...options,
    })
    try {
      await navigator!.prefetch("/blog/a")
      clock = 31_000
      await navigator!.navigate("/blog/a")
      return requests.length
    } finally {
      time.mockRestore()
      cleanup()
      history.replaceState(null, "", "/")
    }
  }
  expect(await requestsAfter({})).toBe(2)
  expect(await requestsAfter({ staleTime: 300_000 })).toBe(1)
  expect(await requestsAfter({}, { data: { staleTime: 300_000 } })).toBe(1)
  expect(await requestsAfter({ staleTime: 0 }, { data: { staleTime: 300_000 } })).toBe(2)
})

test("a visible link whose href changes is observed again, one scan a frame", async () => {
  const { observed, anchors, change, cleanup } = prefetchSetup()
  const frames: Array<() => void> = []
  const frame = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame")
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    value: (fn: () => void) => frames.push(fn),
    configurable: true,
    writable: true,
  })
  try {
    const before = observed.length
    change(anchors[0])
    change(anchors[1])
    change({})
    expect(frames).toHaveLength(1)
    frames[0]!()
    expect(observed.slice(before)).toEqual([anchors[0], anchors[1]])
  } finally {
    if (frame) Object.defineProperty(globalThis, "requestAnimationFrame", frame)
    else delete (globalThis as Record<string, unknown>).requestAnimationFrame
    cleanup()
  }
})

test("a navigation drops the visible prefetches not yet started", async () => {
  const { showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
  try {
    showAll()
    idle.shift()!()
    expect(stats().chunkLoads).toBe(4)
    await navigator!.navigate("/plain")
    await runIdle()
    expect(stats().chunkLoads).toBe(4)
  } finally {
    cleanup()
  }
})

test("a click during a pending pop pushes at the index after the popped entry", async () => {
  history.replaceState(null, "", "/slow")
  let held = true
  const { navigator } = setup((url) => {
    if (url.includes("slow") && held) {
      held = false
      return new Promise(() => {})
    }
    return Promise.resolve(routesAnswer({}))
  })
  const slowEntry = entry()
  await navigator.navigate("/plain")
  expect(entry().hamurIndex).toBe(1)
  pop("/slow", slowEntry)
  await Bun.sleep(0)
  await navigator.navigate("/login")
  expect(location.href).toBe("http://localhost/login")
  expect(entry().hamurIndex).toBe(1)
})

test("a cancelled pop whose history.go fires no popstate does not swallow the next back", async () => {
  const { updates, navigator } = guardSetup()
  await navigator.navigate("/plain")
  pop("/guarded", { hamurKey: "g", hamurIndex: 5 })
  await until(() => goes.length === 1)
  expect(goes).toEqual([-4])
  pop("/", { hamurKey: "i", hamurIndex: 0 })
  await until(() => updates.length === 2)
  expect(updates).toEqual(["/plain", "/"])
})

test("a hash-only navigate keeps the queued visible prefetches", async () => {
  const { showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
  try {
    showAll()
    idle.shift()!()
    await navigator!.navigate("/#top")
    await Bun.sleep(10)
    await runIdle()
    expect(stats().chunkLoads).toBe(100)
  } finally {
    cleanup()
  }
})

describe("dev: data prefetch off unless devServer.prefetch", () => {
  test("visible links prefetch nothing; hover and focus load chunks only and no read runs", async () => {
    const { observed, requests, hover, focus, idle, cleanup, stats } = prefetchSetup(undefined, { dataPrefetch: false })
    try {
      expect(observed).toHaveLength(0)
      expect(idle).toHaveLength(0)
      expect(stats().chunkLoads).toBe(0)
      hover()
      await settle()
      focus()
      await settle()
      expect(stats().chunkLoads).toBeGreaterThan(0)
      expect(requests).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("with data prefetch on, hover runs the read and visible links stay chunks only", async () => {
    const { requests, hover, showAll, runIdle, cleanup, stats } = prefetchSetup(undefined, { dataPrefetch: true })
    try {
      hover()
      await until(() => requests.length > 0)
      expect(requests).toHaveLength(1)
      const chunksBefore = stats().chunkLoads
      showAll()
      await runIdle()
      expect(stats().chunkLoads - chunksBefore).toBe(100)
      expect(requests).toHaveLength(1)
    } finally {
      cleanup()
    }
  })
})

describe("speculated", () => {
  const g = globalThis as Record<string, unknown>
  const KEYS = ["document", "HTMLScriptElement", "URLPattern"]
  let saved: Record<string, unknown>
  const RULES = JSON.stringify({
    prefetch: [
      {
        source: "document",
        eagerness: "moderate",
        where: {
          and: [
            { href_matches: "/app/*" },
            { selector_matches: "a[data-hamur-reload]" },
            {
              not: {
                or: [
                  { href_matches: "/app/_hamur/*" },
                  { href_matches: "/app/robots.txt" },
                  { href_matches: "/app/old{/}?" },
                  { href_matches: "/app/legacy{/*}?" },
                  { selector_matches: '[data-hamur-prefetch="none"]' },
                ],
              },
            },
          ],
        },
      },
    ],
  })
  /** Only the URL pattern forms the rules write: literal text, `*`, `{/}?` and `{/*}?`. */
  class PathPattern {
    private regex: RegExp
    constructor(pattern: string) {
      const source = pattern
        .replace(/[.+?^$()|[\]\\]/g, "\\$&")
        .replace("{/*}\\?", "(?:/.*)?")
        .replace("{/}\\?", "/?")
        .replace(/(?<!\.)\*/g, ".*")
      this.regex = new RegExp(`^${source}$`)
    }
    test(input: string) {
      return this.regex.test(new URL(input).pathname)
    }
  }
  const setRules = (text: string | null, { pattern = true, supported = true } = {}) => {
    g.document = {
      baseURI: "http://localhost/app/",
      querySelector: (selector: string) =>
        text !== null && selector === 'script[type="speculationrules"]' ? { textContent: text } : null,
    }
    g.HTMLScriptElement = { supports: (type: string) => supported && type === "speculationrules" }
    g.URLPattern = pattern ? PathPattern : undefined
  }
  const anchor = (path: string, attrs: Record<string, string> = { "data-hamur-reload": "" }) =>
    ({
      href: `http://localhost${path}`,
      hasAttribute: (name: string) => name in attrs,
      getAttribute: (name: string) => attrs[name] ?? null,
    }) as unknown as Element

  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((key) => [key, g[key]]))
  })
  afterEach(() => {
    for (const key of KEYS) g[key] = saved[key]
  })

  test("a reload or external link the rules select is speculated; one they leave out, or outside baseURL, is not", () => {
    setRules(RULES)
    expect(speculated(anchor("/app/about"))).toBe(true)
    expect(speculated(anchor("/app/about", { rel: "noopener External" }))).toBe(true)
    for (const path of [
      "/app/robots.txt",
      "/app/old",
      "/app/old/",
      "/app/legacy",
      "/app/legacy/a/b",
      "/app/_hamur/x.js",
      "/elsewhere",
    ])
      expect(speculated(anchor(path)), path).toBe(false)
    expect(speculated(anchor("/app/about", { "data-hamur-reload": "", "data-hamur-prefetch": "none" }))).toBe(false)
    expect(speculated(anchor("/app/about", {}))).toBe(false)
  })

  test("without rules, readable rules, URLPattern or support, nothing is speculated, so the navigator prefetches as before", () => {
    for (const [text, options] of [
      [null, {}],
      ["{", {}],
      ["{}", {}],
      [RULES, { pattern: false }],
      [RULES, { supported: false }],
    ] as const) {
      setRules(text, options)
      expect(speculated(anchor("/app/about"))).toBe(false)
    }
  })
})
