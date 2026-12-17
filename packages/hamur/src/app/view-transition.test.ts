import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { ResolvedRoute } from "../adapter/types.ts"
import { FakeEl } from "../../../../tests/utils/fake-element.ts"
import type { AppContext } from "./app.ts"
import { createAsyncData } from "./async-data.ts"
import type { AppHooks } from "./hooks.ts"
import { createNavigator, functionPageOf, type Navigator, type NavigatorOptions } from "./navigator/index.ts"
import type { LazyRoute } from "./routes.ts"
import { setFunctionPage } from "./function-page.ts"
import { createState } from "./state.ts"
import {
  resolveViewTransition,
  viewTransitionAttribute,
  viewTransitionFromAttribute,
} from "./view-transition-option.ts"

interface Started {
  object: boolean
  types: string[] | undefined
  skipped: number
  direction: string | undefined
}

type Rejecting = "ready" | "finished" | "updateCallbackDone"

const KEYS = [
  "location",
  "history",
  "document",
  "requestAnimationFrame",
  "scrollTo",
  "scrollX",
  "scrollY",
  "addEventListener",
  "removeEventListener",
  "sessionStorage",
  "HTMLAnchorElement",
  "matchMedia",
  "ViewTransition",
  "MutationObserver",
  "getComputedStyle",
] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
const g = globalThis as Record<string, unknown>
let windowListeners: Map<string, Array<(event: never) => void>>
let documentListeners: Map<string, Array<(event: never) => void>>
let started: Started[]
let events: string[]
let browserReplaceState: History["replaceState"]
let reject: Rejecting[]
let supported: boolean
let hold: Promise<void> | undefined
let navigator: Navigator | undefined
let unhandled: unknown[]
const onUnhandled = (reason: unknown) => void unhandled.push(reason)

const listen = (listeners: typeof windowListeners) => (type: string, fn: (event: never) => void) =>
  void listeners.set(type, [...(listeners.get(type) ?? []), fn])
const unlisten = (listeners: typeof windowListeners) => (type: string, fn: (event: never) => void) =>
  void listeners.set(
    type,
    (listeners.get(type) ?? []).filter((item) => item !== fn),
  )

function install(): void {
  windowListeners = new Map()
  documentListeners = new Map()
  started = []
  events = []
  reject = []
  supported = true
  hold = undefined
  unhandled = []
  process.on("unhandledRejection", onUnhandled)
  let href = "http://localhost/"
  const history = {
    state: null as unknown,
    length: 1,
    scrollRestoration: "auto",
    replaceState(state: unknown, _title: string, to?: string) {
      history.state = state
      if (to) href = new URL(to, href).href
    },
    pushState(state: unknown, _title: string, to?: string) {
      history.state = state
      history.length++
      if (to) href = new URL(to, href).href
    },
    go: () => {},
  }
  const dataset: Record<string, string> = {}
  const document: Record<string, unknown> = {
    title: "",
    body: { append() {} },
    documentElement: { dataset },
    addEventListener: listen(documentListeners),
    removeEventListener: unlisten(documentListeners),
    getElementById: () => null,
    getElementsByName: () => [],
    createElement: () => ({ id: "", style: {}, textContent: "", setAttribute() {} }),
  }
  Object.defineProperty(document, "startViewTransition", {
    get: () =>
      supported
        ? function (this: unknown, argument: (() => unknown) | { update: () => unknown; types: string[] }) {
            const object = typeof argument !== "function"
            const record: Started = {
              object,
              types: object ? argument.types : undefined,
              skipped: 0,
              direction: dataset.hamurDirection,
            }
            started.push(record)
            events.push("start")
            const callback = (hold ?? Promise.resolve()).then(() => (object ? argument.update() : argument()))
            const failing = (name: Rejecting, promise: Promise<void>): Promise<void> =>
              reject.includes(name) ? promise.then(() => Promise.reject(new Error(`${name} rejected`))) : promise
            const done = callback.then(() => {})
            return {
              ready: failing("ready", done),
              finished: failing("finished", done),
              updateCallbackDone: failing("updateCallbackDone", done),
              skipTransition: () => void record.skipped++,
            }
          }
        : undefined,
    configurable: true,
  })
  const fakes: Record<string, unknown> = {
    location: {
      get href() {
        return href
      },
      origin: "http://localhost",
      assign() {},
      reload() {},
      replace() {},
    },
    history,
    document,
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
    scrollTo() {},
    scrollX: 0,
    scrollY: 0,
    addEventListener: listen(windowListeners),
    removeEventListener: unlisten(windowListeners),
    sessionStorage: { getItem: () => null, setItem() {} },
    HTMLAnchorElement: Object,
    ViewTransition: class {
      get types() {
        return new Set<string>()
      }
    },
  }
  browserReplaceState = history.replaceState
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    if (key in fakes) Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
}

const stub = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })

beforeEach(install)
afterEach(() => {
  navigator?.destroy()
  navigator = undefined
  process.off("unhandledRejection", onUnhandled)
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
})

const testApp = (): AppContext => ({
  state: createState(),
  asyncData: createAsyncData(),
  hooks: createHooks<AppHooks>(),
  config: { public: {} },
  head: {
    push: () => ({ patch() {}, dispose() {} }),
    render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as never,
    apply() {},
  },
  modulePayload: {},
})

const route = (name: string, path: string, meta?: ResolvedRoute["meta"]): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name, ...(meta ? { meta } : {}) }),
})
const ROUTES = [route("index", "/"), route("plain", "/plain"), route("login", "/login")]

function setup(
  options: Partial<NavigatorOptions> = {},
  routes: LazyRoute[] = ROUTES,
  update?: (name: string) => void | Promise<void>,
) {
  const updates: string[] = []
  const app = testApp()
  navigator = createNavigator({
    root: {} as Element,
    routes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: {
      update: (ctx) => {
        events.push("update")
        updates.push(ctx.route.name)
        return update?.(ctx.route.name)
      },
    },
    ...options,
  })
  setFunctionPage(functionPageOf(navigator))
  return { updates, app, navigator }
}

const entry = () => history.state as { hamurKey: string; hamurIndex: number }

function pop(to: string, state: unknown): void {
  browserReplaceState.call(history, state, "", to)
  for (const fn of windowListeners.get("popstate") ?? []) fn({ state } as never)
}

const until = async (test: () => boolean) => {
  for (let tries = 0; tries < 500 && !test(); tries++) await Bun.sleep(1)
  expect(test()).toBe(true)
}

const direction = () => document.documentElement.dataset.hamurDirection

describe("one view transition per navigation", () => {
  test("no view transition runs on the first load, and the update runs inside the callback", async () => {
    let release!: () => void
    hold = new Promise<void>((resolve) => (release = resolve))
    const { updates, navigator } = setup({ viewTransition: true })
    expect(started).toHaveLength(0)
    const going = navigator.navigate("/plain")
    expect(started).toHaveLength(0)
    await until(() => started.length === 1)
    expect(updates).toEqual([])
    release()
    await going
    expect(events).toEqual(["start", "update"])
    expect(updates).toEqual(["plain"])
  })

  test("each navigation starts one with [forward] and sets data-hamur-direction", async () => {
    const { navigator } = setup({ viewTransition: true })
    await navigator.navigate("/plain")
    expect(started).toHaveLength(1)
    expect(started[0]).toMatchObject({ object: true, types: ["forward"], direction: "forward" })
    await navigator.navigate("/login")
    expect(started.map((item) => item.types)).toEqual([["forward"], ["forward"]])
    expect(direction()).toBe("forward")
  })

  test("a pop to a lower history index starts one with [back], a pop to a higher one [forward]", async () => {
    const { navigator, updates } = setup({ viewTransition: true })
    const home = { ...entry() }
    await navigator.navigate("/plain")
    const plain = { ...entry() }
    await navigator.navigate("/login")
    pop("/plain", plain)
    await until(() => started.length === 3 && updates.length === 3)
    expect(started[2]).toMatchObject({ types: ["back"], direction: "back" })
    pop("/", home)
    await until(() => started.length === 4 && updates.length === 4)
    expect(started[3]!.types).toEqual(["back"])
    pop("/plain", plain)
    await until(() => started.length === 5 && updates.length === 5)
    expect(started[4]!.types).toEqual(["forward"])
    expect(direction()).toBe("forward")
  })

  test("navigate({ viewTransition: { types } }) adds its types before the direction", async () => {
    const { navigator } = setup({ viewTransition: { types: ["app"] } })
    await navigator.navigate("/plain", { viewTransition: { types: ["slide"] } })
    expect(started[0]!.types).toEqual(["app", "slide", "forward"])
  })

  test("navigate({ viewTransition: true }) turns it on and { viewTransition: false } turns it off", async () => {
    const { navigator } = setup()
    await navigator.navigate("/plain")
    expect(started).toHaveLength(0)
    await navigator.navigate("/login", { viewTransition: true })
    expect(started).toHaveLength(1)
    navigator.destroy()
    const second = setup({ viewTransition: true })
    await second.navigator.navigate("/plain", { viewTransition: false })
    expect(started).toHaveLength(1)
  })

  test("a link with data-hamur-view-transition carries its types, true or false into the navigation", async () => {
    const click = async (updates: string[], href: string, attribute: string | null) => {
      const target = {
        getAttribute: (name: string) =>
          name === "href" ? href : name === "data-hamur-view-transition" ? attribute : null,
        hasAttribute: (name: string) => name === "data-hamur-view-transition" && attribute !== null,
      }
      const before = updates.length
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          composedPath: () => [target],
          button: 0,
          defaultPrevented: false,
          preventDefault() {},
        } as never)
      await until(() => updates.length === before + 1)
    }
    const { navigator, updates } = setup()
    await click(updates, "/plain", "slide")
    expect(started.map((item) => item.types)).toEqual([["slide", "forward"]])
    await click(updates, "/login", "")
    expect(started.map((item) => item.types)).toEqual([["slide", "forward"], ["forward"]])
    await click(updates, "/", null)
    expect(started).toHaveLength(2)
    navigator.destroy()
    const on = setup({ viewTransition: true })
    await click(on.updates, "/plain", "false")
    expect(started).toHaveLength(2)
    expect(on.updates).toEqual(["plain"])
  })

  test("meta.viewTransition turns it off, on, or adds types for its page", async () => {
    const routes = [
      route("index", "/"),
      route("quiet", "/quiet", { viewTransition: false }),
      route("loud", "/loud", { viewTransition: { types: ["loud"] } }),
    ]
    const { navigator } = setup({ viewTransition: true }, routes)
    await navigator.navigate("/quiet")
    expect(started).toHaveLength(0)
    await navigator.navigate("/loud")
    expect(started.map((item) => item.types)).toEqual([["loud", "forward"]])
    navigator.destroy()
    started.length = 0
    const off = setup({}, [route("index", "/"), route("loud", "/loud", { viewTransition: true })])
    await off.navigator.navigate("/loud")
    expect(started).toHaveLength(1)
  })

  test("hash-only and shallow navigations and refresh() start none", async () => {
    const { navigator } = setup({ viewTransition: true })
    await navigator.navigate("/#section")
    await navigator.navigate("/?tab=1", { shallow: true })
    await navigator.refresh()
    expect(started).toHaveLength(0)
  })

  test('prefers-reduced-motion: reduce starts none, and the value "always" starts one', async () => {
    stub("matchMedia", (query: string) => ({ matches: query.includes("prefers-reduced-motion") }))
    const quiet = setup({ viewTransition: true })
    await quiet.navigator.navigate("/plain")
    expect(started).toHaveLength(0)
    expect(quiet.updates).toEqual(["plain"])
    quiet.navigator.destroy()
    const always = setup({ viewTransition: "always" })
    await always.navigator.navigate("/plain")
    expect(started).toHaveLength(1)
  })

  test("a popstate to the page on screen with another query starts one view transition with the direction back", async () => {
    const { updates, navigator } = setup({ viewTransition: true })
    await navigator.navigate("/plain")
    const first = entry()
    await navigator.navigate("/plain?step=2")
    expect(started).toHaveLength(2)
    pop("/plain", first)
    await until(() => started.length === 3)
    await until(() => updates.length === 3)
    expect(started[2]).toMatchObject({ direction: "back" })
    expect(direction()).toBe("back")
  })

  test("without document.startViewTransition the navigation just updates", async () => {
    supported = false
    const { navigator, updates } = setup({ viewTransition: true })
    await navigator.navigate("/plain")
    expect(started).toHaveLength(0)
    expect(updates).toEqual(["plain"])
  })

  test("where ViewTransition.prototype has no types it calls startViewTransition(update) and still sets the direction", async () => {
    stub("ViewTransition", class {})
    const { navigator, updates } = setup({ viewTransition: true })
    await navigator.navigate("/plain", { viewTransition: { types: ["slide"] } })
    expect(started[0]).toMatchObject({ object: false, types: undefined, direction: "forward" })
    expect(updates).toEqual(["plain"])
  })

  test("a newer navigation calls skipTransition() on the running one", async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const { navigator, updates } = setup({ viewTransition: true }, ROUTES, (name) =>
      name === "plain" ? gate : undefined,
    )
    const first = navigator.navigate("/plain")
    await until(() => events.includes("update"))
    const second = navigator.navigate("/login")
    await until(() => started.length === 2)
    expect(started[0]!.skipped).toBe(1)
    expect(started[1]!.skipped).toBe(0)
    release()
    await Promise.all([first, second])
    expect(updates).toEqual(["plain", "login"])
  })

  test("a navigation superseded before its callback ran does not update", async () => {
    let release!: () => void
    hold = new Promise<void>((resolve) => (release = resolve))
    const { navigator, updates } = setup({ viewTransition: true })
    const first = navigator.navigate("/plain")
    await until(() => started.length === 1)
    const second = navigator.navigate("/login")
    await until(() => started.length === 2)
    release()
    await Promise.all([first, second])
    expect(started[0]!.skipped).toBe(1)
    expect(updates).toEqual(["login"])
  })

  for (const name of ["ready", "finished", "updateCallbackDone"] as const) {
    test(`a rejected ${name} neither fails the navigation nor becomes an unhandled rejection`, async () => {
      reject = [name]
      const { navigator, updates } = setup({ viewTransition: true })
      await navigator.navigate("/plain")
      await Bun.sleep(20)
      expect(updates).toEqual(["plain"])
      expect(unhandled).toEqual([])
    })
  }

  test("page:view-transition:start runs once per transition with it", async () => {
    const { navigator, app } = setup({ viewTransition: true })
    const seen: unknown[] = []
    app.hooks!.hook("page:view-transition:start", (transition) => void seen.push(transition))
    await navigator.navigate("/plain")
    await navigator.navigate("/login")
    expect(seen).toHaveLength(2)
    expect(typeof (seen[0] as { skipTransition: unknown }).skipTransition).toBe("function")
  })
})

describe("the pending hold comes before the view transition", () => {
  afterEach(() => void jest.useRealTimers())
  const advance = async (ms: number) => {
    for (let passed = 0; passed < ms; passed += 50) {
      for (let turn = 0; turn < 40; turn++) await Promise.resolve()
      jest.advanceTimersByTime(Math.min(50, ms - passed))
      for (let turn = 0; turn < 40; turn++) await Promise.resolve()
    }
  }

  test("a navigation held for pendingMinMs starts its view transition and updates only after the hold", async () => {
    const slow: LazyRoute = {
      name: "slow",
      path: "/slow",
      children: [],
      component: () => new Promise((resolve) => setTimeout(() => resolve({ default: "slow" }), 1200)),
    }
    const { navigator, updates } = setup({ viewTransition: true }, [...ROUTES, slow])
    jest.useFakeTimers()
    const going = navigator.navigate("/slow")
    await advance(1100)
    expect(navigator.get().pending).toBe(true)
    await advance(300)
    expect(started).toHaveLength(0)
    expect(events).toEqual([])
    await advance(200)
    await going
    expect(events).toEqual(["start", "update"])
    expect(updates).toEqual(["slow"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })
})

describe("URL, currentRoute, rendered and the DOM name one page after navigations overlap a late update callback", () => {
  const gate = () => {
    let release!: () => void
    hold = new Promise<void>((resolve) => (release = resolve))
    return release
  }

  test("a navigation cancelled during the gap leaves the page that was committed painted", async () => {
    const release = gate()
    const { navigator, updates } = setup({ viewTransition: true })
    const first = navigator.navigate("/plain")
    await until(() => started.length === 1)
    navigator.onBeforeNavigate((navigation) => navigation.cancel())
    await navigator.navigate("/login").catch(() => {})
    release()
    await first
    expect(updates).toEqual(["plain"])
    expect(location.href).toBe("http://localhost/plain")
    expect(navigator.currentRoute.name).toBe("plain")
  })

  test("a link to the page on screen with a hash, during the gap, paints that page and not the committed one", async () => {
    const release = gate()
    const { navigator, updates } = setup({ viewTransition: true })
    const first = navigator.navigate("/plain")
    await until(() => started.length === 1)
    const second = navigator.navigate("/#x")
    await until(() => started.length === 2)
    release()
    await Promise.all([first, second])
    expect(updates).toEqual(["index"])
    expect(location.href).toBe("http://localhost/#x")
    expect(navigator.currentRoute).toMatchObject({ name: "index", hash: "#x" })
  })

  test("a back during the gap paints the entry it went back to", async () => {
    const { navigator, updates } = setup({ viewTransition: true })
    await navigator.navigate("/plain")
    const plain = { ...entry() }
    const release = gate()
    const first = navigator.navigate("/login")
    await until(() => started.length === 2)
    pop("/plain", plain)
    await until(() => started.length === 3)
    release()
    await first
    await until(() => updates.length === 2)
    expect(updates).toEqual(["plain", "plain"])
    expect(location.href).toBe("http://localhost/plain")
    expect(navigator.currentRoute.name).toBe("plain")
  })
})

describe("the class transition never runs together with a view transition", () => {
  function classSetup(options: Partial<NavigatorOptions> = {}) {
    const root = new FakeEl("root")
    const first = new FakeEl()
    root.appendChild(first)
    let records: unknown[] = []
    let current = first
    const news: FakeEl[] = []
    stub(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    stub("getComputedStyle", () => ({}))
    const { navigator } = setup({
      root: root as unknown as Element,
      pageTransition: { name: "page", mode: "out-in", duration: 40 },
      adapter: {
        update() {
          const next = new FakeEl()
          const old = current
          root.appendChild(next)
          old.remove()
          records.push(
            { type: "childList", target: root, removedNodes: [old], addedNodes: [], nextSibling: null },
            { type: "childList", target: root, removedNodes: [], addedNodes: [next], nextSibling: null },
          )
          current = next
          news.push(next)
        },
      },
      ...options,
    })
    return { root, news, navigator }
  }

  test("with a view transition on and supported the page transition adds no class and no ghost", async () => {
    const { root, news, navigator } = classSetup({ viewTransition: true })
    await navigator.navigate("/plain")
    expect(started).toHaveLength(1)
    expect(root.children).toEqual([news[0]!])
    expect(news[0]!.log).toEqual([])
  })

  test("without support the configured page transition runs", async () => {
    supported = false
    const { root, news, navigator } = classSetup({ viewTransition: true })
    const going = navigator.navigate("/plain")
    await until(() => root.children.length === 2)
    expect(news[0]!.attrs.has("hidden")).toBe(true)
    await going
    expect(started).toHaveLength(0)
  })
})

describe("resolveViewTransition", () => {
  test("the call decides, then meta, then the app; types add up; wrong types resolve to none", () => {
    expect(resolveViewTransition(false, undefined, undefined)).toBeUndefined()
    expect(resolveViewTransition(true, undefined, undefined)).toEqual({ types: [], always: false })
    expect(resolveViewTransition("always", undefined, undefined)).toEqual({ types: [], always: true })
    expect(resolveViewTransition({ types: ["a"] }, undefined, undefined)).toEqual({ types: ["a"], always: false })
    expect(resolveViewTransition({ enabled: false, types: ["a"] }, undefined, undefined)).toBeUndefined()
    expect(resolveViewTransition(true, false, undefined)).toBeUndefined()
    expect(resolveViewTransition(true, false, true)).toEqual({ types: [], always: false })
    expect(resolveViewTransition(false, true, undefined)).toEqual({ types: [], always: false })
    expect(resolveViewTransition({ types: ["a"] }, { types: ["b"] }, { types: ["a", "c"] })).toEqual({
      types: ["a", "b", "c"],
      always: false,
    })
    expect(resolveViewTransition(true, undefined, false)).toBeUndefined()
    expect(resolveViewTransition(true, "yes", undefined)).toBeUndefined()
    expect(resolveViewTransition(true, undefined, { types: "slide" })).toBeUndefined()
  })

  test('a type is a non-empty string without whitespace that is not "false"', () => {
    for (const types of [["false"], ["a b"], [""], ["a\tb"], [1]]) {
      expect(resolveViewTransition(true, undefined, { types })).toBeUndefined()
      expect(resolveViewTransition({ types }, undefined, undefined)).toBeUndefined()
      expect(resolveViewTransition(true, { types }, undefined)).toBeUndefined()
      expect(() => viewTransitionAttribute({ types: types as string[] })).toThrow(
        expect.objectContaining({ code: "HAMUR_E3043" }),
      )
    }
    expect(viewTransitionAttribute({ types: ["slide", "fade"] })).toBe("slide fade")
  })

  test("navigate and replace throw a TypeError for a type that would not survive the attribute", async () => {
    const { navigator } = setup({ viewTransition: true })
    await expect(navigator.navigate("/plain", { viewTransition: { types: ["false"] } })).rejects.toThrow(
      expect.objectContaining({ code: "HAMUR_E3043" }),
    )
    await expect(navigator.replace("/plain", { viewTransition: { types: ["a b"] } })).rejects.toThrow(
      expect.objectContaining({ code: "HAMUR_E3043" }),
    )
    expect(started).toHaveLength(0)
  })

  test("navigate and replace refuse a history state the history cannot hold", async () => {
    const { navigator } = setup({ viewTransition: true })
    await expect(navigator.navigate("/plain", { state: { run: () => 1 } })).rejects.toThrow(
      expect.objectContaining({ code: "HAMUR_E3042" }),
    )
    await expect(navigator.replace("/plain", { state: { big: "x".repeat(70_000) } })).rejects.toThrow(
      expect.objectContaining({ code: "HAMUR_E3042" }),
    )
    expect(started).toHaveLength(0)
  })

  test('the attribute reads "" as true, "false" as false and the rest as types', () => {
    expect(viewTransitionFromAttribute(null)).toBeUndefined()
    expect(viewTransitionFromAttribute("")).toBe(true)
    expect(viewTransitionFromAttribute("false")).toBe(false)
    expect(viewTransitionFromAttribute("slide  fade")).toEqual({ types: ["slide", "fade"] })
  })

  test("the formatter and the reader round-trip", () => {
    expect(viewTransitionAttribute(undefined)).toBeUndefined()
    expect(viewTransitionAttribute(true)).toBe("")
    expect(viewTransitionAttribute(false)).toBe("false")
    expect(viewTransitionAttribute({ types: ["slide", "fast"] })).toBe("slide fast")
    for (const value of [true, false, { types: ["slide", "fast"] }] as const)
      expect(viewTransitionFromAttribute(viewTransitionAttribute(value)!)).toEqual(value)
  })
})

describe("navigation focus under a view transition", () => {
  test("the focus moves to the new h1 after the update callback, not before", async () => {
    const fakeRoot = new FakeEl("root")
    const records: unknown[] = []
    stub(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    const h1 = new FakeEl("h1")
    const real = h1.focus.bind(h1)
    h1.focus = (options?: unknown) => {
      events.push("focus")
      real(options)
    }
    const { navigator } = setup({ viewTransition: true, root: fakeRoot as unknown as Element }, ROUTES, () => {
      const main = new FakeEl("main")
      main.appendChild(h1)
      fakeRoot.appendChild(main)
      records.push({ type: "childList", target: fakeRoot, removedNodes: [], addedNodes: [main], nextSibling: null })
    })
    await navigator.navigate("/plain")
    expect(events).toEqual(["start", "update", "focus"])
    expect((document as unknown as { activeElement?: unknown }).activeElement).toBe(h1)
    expect(h1.focusOptions).toEqual([{ preventScroll: true }])
  })

  test("a navigation with viewTransition: false and no other transition still finds the h1 among the entering elements", async () => {
    const fakeRoot = new FakeEl("root")
    const records: unknown[] = []
    stub(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    const heading = new FakeEl("h1")
    const { navigator } = setup({ viewTransition: false, root: fakeRoot as unknown as Element }, ROUTES, () => {
      const main = new FakeEl("main")
      main.appendChild(heading)
      fakeRoot.appendChild(main)
      records.push({ type: "childList", target: fakeRoot, removedNodes: [], addedNodes: [main], nextSibling: null })
    })
    await navigator.navigate("/plain")
    expect((document as unknown as { activeElement?: unknown }).activeElement).toBe(heading)
  })
})

describe("the scroll of a view transition navigation", () => {
  const withScroll = (meta?: ResolvedRoute["meta"]) => [...ROUTES, route("keep", "/keep", meta)]

  test("the scroll runs inside the update callback without waiting for a frame", async () => {
    stub("scrollTo", () => void events.push("scroll"))
    stub("requestAnimationFrame", () => 0)
    const { navigator } = setup({ viewTransition: true })
    void navigator.navigate("/plain").catch(() => {})
    await until(() => events.includes("scroll"))
    expect(events).toEqual(["start", "update", "scroll"])
  })

  test("a page with scrollToTop: false keeps the position inside the transition too", async () => {
    stub("scrollTo", () => void events.push("scroll"))
    const { navigator } = setup({ viewTransition: true }, withScroll({ scrollToTop: false }))
    await navigator.navigate("/keep")
    expect(events).toEqual(["start", "update"])
  })
})
