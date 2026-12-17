import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { ResolvedRoute } from "../adapter/types.ts"
import {
  containersOf,
  loadScroll,
  persistScroll,
  readStoredScroll,
  createScrollStore,
  MAX_SCROLL_CONTAINERS,
  readContainers,
  restoreContainers,
  scrollAction,
  takeEarlyScroll,
  type ScrollInput,
} from "./scroll.ts"
import {
  container,
  install,
  restoreScrollEarly,
  scrollBehaviors,
  scrolled,
  uninstall,
} from "./navigator/test-helpers.ts"

test("the store keeps a position per key and copies it", () => {
  const store = createScrollStore()
  const position = { x: 1, y: 2 }
  store.save("a", position)
  position.y = 99
  expect(store.get("a")).toEqual({ x: 1, y: 2 })
  expect(store.get("b")).toBeUndefined()
})

test("saving a key again replaces it and makes it the newest", () => {
  const store = createScrollStore(2)
  store.save("a", { x: 0, y: 1 })
  store.save("b", { x: 0, y: 2 })
  store.save("a", { x: 0, y: 3 })
  store.save("c", { x: 0, y: 4 })
  expect(store.get("a")).toEqual({ x: 0, y: 3 })
  expect(store.get("b")).toBeUndefined()
  expect(store.size).toBe(2)
})

test("back and forward restore the saved position, even with a hash", () => {
  expect(scrollAction({ popstate: true, hash: "#x", saved: { x: 3, y: 400 } })).toEqual({
    type: "position",
    x: 3,
    y: 400,
  })
})

test("back without a saved position falls to the hash, then the top", () => {
  expect(scrollAction({ popstate: true, hash: "#x" })).toEqual({ type: "hash", id: "x" })
  expect(scrollAction({ popstate: true, hash: "" })).toEqual({ type: "top" })
})

test("a new navigation goes to the hash element or the top", () => {
  expect(scrollAction({ popstate: false, hash: "#pricing", saved: { x: 0, y: 9 } })).toEqual({
    type: "hash",
    id: "pricing",
  })
  expect(scrollAction({ popstate: false, hash: "#caf%C3%A9" })).toEqual({ type: "hash", id: "café" })
  expect(scrollAction({ popstate: false, hash: "#%E0%A4%A" })).toEqual({ type: "hash", id: "%E0%A4%A" })
  expect(scrollAction({ popstate: false, hash: "#" })).toEqual({ type: "top" })
  expect(scrollAction({ popstate: false, hash: "" })).toEqual({ type: "top" })
})

test("scroll false keeps the position on a new navigation but not on back", () => {
  expect(scrollAction({ popstate: false, hash: "#x", scroll: false })).toEqual({ type: "none" })
  expect(scrollAction({ popstate: true, hash: "", scroll: false, saved: { x: 0, y: 5 } })).toEqual({
    type: "position",
    x: 0,
    y: 5,
  })
})

const route = (name: string, meta: Record<string, unknown> = {}, params: Record<string, string> = {}) =>
  ({ name, meta, params }) as unknown as ResolvedRoute

describe("the order of the default rule", () => {
  const saved = { x: 0, y: 400 }

  test("the saved position on back and forward wins over the hash and scrollToTop", () => {
    const to = route("a", { scrollToTop: false })
    expect(scrollAction({ popstate: true, hash: "#x", saved, to, from: route("b") })).toEqual({
      type: "position",
      x: 0,
      y: 400,
    })
  })

  test("a hash wins over scrollToTop: false", () => {
    expect(
      scrollAction({ popstate: false, hash: "#x", to: route("a", { scrollToTop: false }), from: route("b") }),
    ).toEqual({ type: "hash", id: "x" })
  })

  test("scrollToTop: false keeps the position; true, unset and an unknown route go to the top", () => {
    expect(
      scrollAction({ popstate: false, hash: "", to: route("a", { scrollToTop: false }), from: route("b") }),
    ).toEqual({ type: "none" })
    expect(
      scrollAction({ popstate: false, hash: "", to: route("a", { scrollToTop: true }), from: route("b") }),
    ).toEqual({ type: "top" })
    expect(scrollAction({ popstate: false, hash: "", to: route("a"), from: route("b") })).toEqual({ type: "top" })
    expect(scrollAction({ popstate: false, hash: "" })).toEqual({ type: "top" })
  })

  test("the function form gets (to, from): the same record keeps, another scrolls to the top", () => {
    const scrollToTop = (to: ResolvedRoute, from: ResolvedRoute) => to.params.id !== from.params.id
    const input = (to: string, from: string): ScrollInput => ({
      popstate: false,
      hash: "",
      to: route("p", { scrollToTop }, { id: to }),
      from: route("p", { scrollToTop }, { id: from }),
    })
    expect(scrollAction(input("1", "1"))).toEqual({ type: "none" })
    expect(scrollAction(input("2", "1"))).toEqual({ type: "top" })
  })

  test("in dev a wrong scrollToTop, a non-boolean answer and a throw are reported and scroll to the top; in a build without dev nothing is", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-scroll-dev-"))
    try {
      const built = async (dev: boolean) => {
        const out = join(dir, String(dev))
        const result = await Bun.build({
          entrypoints: [join(import.meta.dir, "scroll.ts")],
          outdir: out,
          target: "bun",
          define: { "import.meta.dev": String(dev) },
        })
        expect(result.success).toBe(true)
        return (await import(join(out, "scroll.js"))) as typeof import("./scroll.ts")
      }
      const boom = () => {
        throw new Error("boom")
      }
      const run = (scroll: typeof import("./scroll.ts")) => {
        const reports: string[] = []
        const report = (_key: string, message: string) => void reports.push(message)
        for (const scrollToTop of ["no", () => 0, boom])
          expect(
            scroll.scrollAction({
              popstate: false,
              hash: "",
              report,
              to: route("a", { scrollToTop }),
              from: route("b"),
            }),
          ).toEqual({ type: "top" })
        return reports
      }
      expect(run(await built(true))).toEqual([
        "meta.scrollToTop of a is not a boolean or a function; ignored",
        "meta.scrollToTop of a returned number, not a boolean; ignored",
        "meta.scrollToTop of a threw boom; the navigation scrolls to the top",
      ])
      expect(run(await built(false))).toEqual([])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("scrollKey path restores the saved position on a push, but not with a hash or scroll: false", () => {
    const base = { popstate: false, pathKey: true, saved, hash: "" }
    expect(scrollAction(base)).toEqual({ type: "position", x: 0, y: 400 })
    expect(scrollAction({ ...base, hash: "#x" })).toEqual({ type: "hash", id: "x" })
    expect(scrollAction({ ...base, scroll: false })).toEqual({ type: "none" })
    expect(scrollAction({ ...base, pathKey: false })).toEqual({ type: "top" })
  })
})

describe("scroll containers", () => {
  const element = (id: string | null, scrollTop = 0, scrollLeft = 0) => container(id as string, scrollTop, scrollLeft)
  const root = (...elements: ReturnType<typeof element>[]) =>
    ({ querySelectorAll: () => elements }) as unknown as ParentNode

  test("readContainers reads each id once, the first element wins, an empty id is skipped", () => {
    const read = readContainers(
      root(element("nav", 400, 3), element("nav", 9, 9), element("list", 5), element(""), element(null)),
    )
    expect({ ...read }).toEqual({ nav: { x: 3, y: 400 }, list: { x: 0, y: 5 } })
    expect(readContainers(root())).toBeUndefined()
    expect(readContainers({} as ParentNode)).toBeUndefined()
  })

  test("restoreContainers sets the elements it finds, skips an id with no element and takes the first of a repeated id", () => {
    const nav = element("nav")
    const twin = element("nav")
    restoreContainers(root(nav, twin), { nav: { x: 2, y: 400 }, gone: { x: 1, y: 1 } })
    expect([nav.scrollLeft, nav.scrollTop]).toEqual([2, 400])
    expect([twin.scrollLeft, twin.scrollTop]).toEqual([0, 0])
    expect(nav.behaviors).toEqual(["instant"])
    expect(() => restoreContainers(root(), { nav: { x: 0, y: 1 } })).not.toThrow()
    expect(() => restoreContainers(root(nav), undefined)).not.toThrow()
  })

  test("restoreContainers passes the behavior it is given, and skips a container that moved when it is told to", () => {
    const nav = element("nav")
    const moved = element("list", 8)
    restoreContainers(
      root(nav, moved),
      { nav: { x: 0, y: 40 }, list: { x: 0, y: 90 } },
      { behavior: "smooth", untouched: true },
    )
    expect(nav.behaviors).toEqual(["smooth"])
    expect(moved.scrollTop).toBe(8)
    expect(moved.behaviors).toEqual([])
  })

  test("the store keeps the containers of a position, copies them and caps them per entry", () => {
    const store = createScrollStore()
    const containers = { nav: { x: 0, y: 400 } }
    store.save("a", { x: 0, y: 1, containers })
    containers.nav.y = 0
    expect({ ...store.get("a")!.containers }).toEqual({ nav: { x: 0, y: 400 } })
    const many = Object.fromEntries(
      Array.from({ length: MAX_SCROLL_CONTAINERS + 5 }, (_, index) => [`c${index}`, { x: 0, y: index }]),
    )
    store.save("b", { x: 0, y: 0, containers: many })
    expect(Object.keys(store.get("b")!.containers!)).toHaveLength(MAX_SCROLL_CONTAINERS)
  })

  test("containersOf drops what history state may hold that is not a pair of finite numbers", () => {
    expect({
      ...containersOf({ nav: { x: 0, y: 4 }, bad: { x: "1", y: 2 }, nan: { x: Number.NaN, y: 0 }, nope: null }),
    }).toEqual({ nav: { x: 0, y: 4 } })
    expect(containersOf(null)).toBeUndefined()
    expect(containersOf("nav")).toBeUndefined()
    expect(containersOf({})).toBeUndefined()
  })

  test("a position restored by back or by a path-keyed push carries its containers", () => {
    const saved = { x: 0, y: 10, containers: { nav: { x: 0, y: 400 } } }
    expect(scrollAction({ popstate: true, hash: "", saved })).toEqual({
      type: "position",
      x: 0,
      y: 10,
      containers: { nav: { x: 0, y: 400 } },
    })
    expect(scrollAction({ popstate: false, hash: "", saved, pathKey: true })).toEqual({
      type: "position",
      x: 0,
      y: 10,
      containers: { nav: { x: 0, y: 400 } },
    })
  })
})
describe("the scroll item of sessionStorage", () => {
  beforeEach(install)
  afterEach(() => uninstall())

  test("a store written by one document is the store of the next, newest last", () => {
    const first = createScrollStore()
    first.save("a", { x: 1, y: 2, containers: { nav: { x: 0, y: 9 } } })
    first.save("b", { x: 3, y: 4 })
    first.save("a", { x: 5, y: 6 })
    persistScroll(first)
    const next = createScrollStore()
    loadScroll(next)
    expect(next.entries().map(([slot]) => slot)).toEqual(["b", "a"])
    expect(next.get("a")).toEqual({ x: 5, y: 6, containers: undefined })
    first.save("c", { x: 0, y: 1, containers: { nav: { x: 2, y: 3 } } })
    persistScroll(first)
    const again = createScrollStore()
    loadScroll(again)
    expect({ ...again.get("c")!.containers }).toEqual({ nav: { x: 2, y: 3 } })
  })

  test("a document that was kept alive writes only what it saved, after what other documents stored meanwhile", () => {
    const kept = createScrollStore()
    kept.save("a", { x: 0, y: 10 })
    persistScroll(kept)
    const later = createScrollStore()
    loadScroll(later)
    later.save("b", { x: 0, y: 20 })
    later.save("a", { x: 0, y: 99 })
    persistScroll(later)
    kept.save("c", { x: 0, y: 30 })
    persistScroll(kept)
    const next = createScrollStore()
    loadScroll(next)
    expect(next.entries().map(([slot, at]) => [slot, at.y])).toEqual([
      ["b", 20],
      ["a", 99],
      ["c", 30],
    ])
  })

  test("a slot loaded from the item and not saved again is never written back over a newer one", () => {
    const old = createScrollStore()
    sessionStorage.setItem("hamur:scroll", JSON.stringify([["a", { x: 0, y: 1 }]]))
    loadScroll(old)
    sessionStorage.setItem("hamur:scroll", JSON.stringify([["a", { x: 0, y: 7 }]]))
    old.save("b", { x: 0, y: 2 })
    persistScroll(old)
    expect(readStoredScroll().map(([slot, at]) => [slot, at.y])).toEqual([
      ["a", 7],
      ["b", 2],
    ])
  })

  test("the merged item keeps the newest 100 slots", () => {
    sessionStorage.setItem(
      "hamur:scroll",
      JSON.stringify(Array.from({ length: 100 }, (_, n) => [`s${n}`, { x: 0, y: n }])),
    )
    const store = createScrollStore()
    store.save("new", { x: 0, y: 1 })
    persistScroll(store)
    const stored = readStoredScroll()
    expect(stored).toHaveLength(100)
    expect(stored[0]![0]).toBe("s1")
    expect(stored.at(-1)![0]).toBe("new")
  })

  test("at most 100 slots come back, the newest, and 16 containers each", () => {
    const many = Array.from({ length: 130 }, (_, n) => [
      `s${n}`,
      {
        x: 0,
        y: n,
        containers: Object.fromEntries(Array.from({ length: 20 }, (_, id) => [`c${id}`, { x: 0, y: id }])),
      },
    ])
    sessionStorage.setItem("hamur:scroll", JSON.stringify(many))
    const store = createScrollStore()
    loadScroll(store)
    expect(store.size).toBe(100)
    expect(store.entries()[0]![0]).toBe("s30")
    expect(Object.keys(store.get("s129")!.containers!)).toHaveLength(MAX_SCROLL_CONTAINERS)
  })

  test("an item that is broken, or has a slot or position that is not what it writes, gives what is sound", () => {
    for (const text of ["{", "null", '{"a":1}', '[1, null, ["a"], [2, {}]]']) {
      sessionStorage.setItem("hamur:scroll", text)
      expect(readStoredScroll()).toEqual([])
    }
    sessionStorage.setItem(
      "hamur:scroll",
      JSON.stringify([
        ["a", { x: "1", y: 2 }],
        ["b", { x: 0, y: null }],
        ["c", { x: 0, y: 5, containers: { nav: { x: 0, y: 1 }, bad: { x: "1", y: 2 } } }],
      ]),
    )
    const read = readStoredScroll()
    expect(read.map(([slot]) => slot)).toEqual(["c"])
    expect({ ...read[0]![1].containers }).toEqual({ nav: { x: 0, y: 1 } })
  })

  test("a storage that throws on read or write leaves the store as it is, silently", () => {
    const store = createScrollStore()
    store.save("a", { x: 0, y: 7 })
    const throwing = {
      getItem: () => {
        throw new DOMException("denied", "SecurityError")
      },
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError")
      },
    }
    Object.defineProperty(globalThis, "sessionStorage", { value: throwing, configurable: true, writable: true })
    expect(() => persistScroll(store)).not.toThrow()
    expect(() => loadScroll(store)).not.toThrow()
    expect(store.get("a")).toEqual({ x: 0, y: 7, containers: undefined })
  })
})

describe("the inline scroll script", () => {
  const g = globalThis as unknown as {
    scrollX: number
    scrollY: number
    document: { getElementById(id: string): unknown }
  }
  const original = performance.getEntriesByType
  let rendered: boolean
  let loaded: string
  let loader: boolean
  const store = (entries: unknown) => sessionStorage.setItem("hamur:scroll", JSON.stringify(entries))

  beforeEach(() => {
    install()
    rendered = true
    loaded = "reload"
    loader = false
    performance.getEntriesByType = ((name: string) =>
      name === "navigation" ? [{ type: loaded }] : []) as unknown as typeof performance.getEntriesByType
    g.document.getElementById = (id: string) =>
      id === "app-root" ? { hasChildNodes: () => rendered } : id.endsWith("_loader") && loader ? {} : null
    history.replaceState({ hamurKey: "k" }, "")
    store([["k", { x: 0, y: 300 }]])
    takeEarlyScroll()
  })
  afterEach(() => {
    performance.getEntriesByType = original
    uninstall()
  })

  test("scrolls the window to the saved position of a reload, instantly, and tells where the window stayed", () => {
    g.scrollY = 300
    restoreScrollEarly({ rootId: "app-root" })
    expect(scrolled).toEqual([[0, 300]])
    expect(scrollBehaviors).toEqual(["instant"])
    expect(history.scrollRestoration).toBe("manual")
    expect(takeEarlyScroll()).toEqual({ x: 0, y: 300, reached: true, at: { x: 0, y: 300 } })
    expect(takeEarlyScroll()).toBeUndefined()
  })

  test("the slot of scrollKey path is the pathname", () => {
    store([["/tall", { x: 4, y: 250 }]])
    g.scrollY = 250
    restoreScrollEarly({ rootId: "app-root" })
    expect(scrolled).toEqual([])
    ;(globalThis as unknown as { location: { pathname: string } }).location.pathname = "/tall"
    restoreScrollEarly({ rootId: "app-root" })
    expect(scrolled).toEqual([[4, 250]])
  })

  describe("of an app with an appId", () => {
    const listen = globalThis.addEventListener
    const own = globalThis as unknown as { __docs_scroll?: unknown }
    let listeners: Record<string, () => void>
    let defaultApp: boolean

    beforeEach(() => {
      listeners = {}
      defaultApp = false
      globalThis.addEventListener = ((type: string, run: () => void) => {
        listeners[type] = run
      }) as typeof globalThis.addEventListener
      g.document.getElementById = (id: string) =>
        id === "docs-root" ? { hasChildNodes: () => true } : id === "__hamur_payload" && defaultApp ? {} : null
      history.scrollRestoration = "auto"
      history.replaceState({ hamurKey: "k", docsKey: "d" }, "")
      sessionStorage.setItem("docs:scroll", JSON.stringify([["d", { x: 0, y: 200 }]]))
      g.scrollY = 200
    })
    afterEach(() => {
      globalThis.addEventListener = listen
      delete own.__docs_scroll
    })
    const run = () => restoreScrollEarly({ rootId: "docs-root", appId: "docs" })

    test("scrolls to that app's own position and gives the mode back after load", async () => {
      run()
      expect(scrolled).toEqual([[0, 200]])
      expect(own.__docs_scroll).toEqual({ x: 0, y: 200, reached: true, at: { x: 0, y: 200 } })
      expect(takeEarlyScroll()).toBeUndefined()
      expect(history.scrollRestoration).toBe("manual")
      listeners.load!()
      expect(history.scrollRestoration).toBe("manual")
      await Bun.sleep(1)
      expect(history.scrollRestoration).toBe("auto")
    })

    test("gives the mode back when the page is left before load", () => {
      run()
      listeners.pagehide!()
      expect(history.scrollRestoration).toBe("auto")
    })

    test("leaves the mode to the default app of the document, and one that was already manual", async () => {
      defaultApp = true
      run()
      listeners.load!()
      await Bun.sleep(1)
      expect(history.scrollRestoration).toBe("manual")
      listeners = {}
      run()
      expect(listeners).toEqual({})
    })
  })

  test("a page too short to reach the position is reported as not reached", () => {
    g.scrollY = 120
    loaded = "back_forward"
    restoreScrollEarly({ rootId: "app-root" })
    expect(scrolled).toEqual([[0, 300]])
    expect(takeEarlyScroll()).toEqual({ x: 0, y: 300, reached: false, at: { x: 0, y: 120 } })
  })

  test("a navigation, an empty root, a loader, no position and a broken position move nothing", () => {
    const quiet = () => {
      restoreScrollEarly({ rootId: "app-root" })
      expect(scrolled).toEqual([])
      expect(takeEarlyScroll()).toBeUndefined()
    }
    loaded = "navigate"
    quiet()
    loaded = "reload"
    rendered = false
    quiet()
    rendered = true
    loader = true
    quiet()
    loader = false
    history.replaceState({ hamurKey: "other" }, "")
    quiet()
    store([["k", { x: 0, y: "300" }]])
    quiet()
    store([["k", { x: Number.NaN, y: 1 }]])
    quiet()
    sessionStorage.setItem("hamur:scroll", "{")
    quiet()
    history.replaceState(null, "")
    quiet()
  })
})
