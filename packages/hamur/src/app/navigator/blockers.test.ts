import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { Navigator } from "./index.ts"
import { createBlocker } from "../blocker.ts"
import { navigateTo, setNavigateTarget } from "../redirect.ts"
import {
  assigned,
  bindNavigator,
  documentListeners,
  entry,
  fakeForm,
  g,
  goes,
  install,
  makeNavigator,
  page,
  pop,
  root,
  routesAnswer,
  settle,
  setup,
  submitForm,
  uninstall,
  until,
  windowListeners,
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

describe("route leave and update guards", () => {
  function guardSetup(at = "/a/1") {
    history.replaceState(null, "", at)
    const updates: string[] = []
    const routes = [
      { ...page("dash", "/dash"), children: [page("dash-id", "/dash/:id")] },
      page("a-id", "/a/:id"),
      page("b", "/b"),
    ]
    const name = at.startsWith("/a/") ? "a-id" : at.startsWith("/dash/") ? "dash-id" : "b"
    const params: Record<string, string> = name === "b" ? {} : { id: at.split("/").at(-1)! }
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: name, data: {} },
      route: { name, path: at, fullPath: at, params, query: {}, search: {}, hash: "", meta: {}, matched: [] },
      adapter: { update: (ctx) => void updates.push(ctx.route.fullPath) },
      fetch: async () => routesAnswer({}),
    })
    return { navigator, updates }
  }

  test("a leave guard returning false keeps the URL and the page on a link click, and undoes a pop with history.go", async () => {
    const { navigator, updates } = guardSetup("/b")
    await navigator.navigate("/a/1")
    const failures: string[] = []
    navigator.afterEach((to, _from, failure) => void failures.push(`${to.path} ${failure?.type}`))
    navigator.routeGuard("leave", "a-id", () => false)
    await navigator.navigate("/b")
    expect(location.href).toBe("http://localhost/a/1")
    expect(updates).toEqual(["/a/1"])
    pop("/b", { hamurKey: "first", hamurIndex: 0 })
    await until(() => failures.length === 2 && goes.length === 1)
    expect(goes).toEqual([1])
    expect(updates).toEqual(["/a/1"])
    expect(failures).toEqual(["/b cancelled", "/b cancelled"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a pop fired after a page commits and before its scroll frame asks that page's leave guard", async () => {
    const { navigator, updates } = guardSetup("/b")
    let release = () => {}
    ;(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (fn: () => void) => void (release = fn)
    const asked: string[] = []
    navigator.routeGuard("leave", "a-id", () => (asked.push("a-id"), false))
    const navigation = navigator.navigate("/a/1")
    await until(() => updates.length === 1)
    expect(updates).toEqual(["/a/1"])
    pop("/b", { hamurKey: "first", hamurIndex: 0 })
    await until(() => goes.length === 1)
    expect(asked).toEqual(["a-id"])
    expect(updates).toEqual(["/a/1"])
    expect(goes).toEqual([1])
    release()
    await navigation
  })

  test("a navigation whose navigator is destroyed before its scroll frame ends there and reads no window scroll", async () => {
    const { navigator, updates } = guardSetup("/b")
    let release = () => {}
    ;(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (fn: () => void) => void (release = fn)
    const navigation = navigator.navigate("/a/1")
    await until(() => updates.length === 1)
    expect(updates).toEqual(["/a/1"])
    navigator.destroy()
    delete g.scrollX
    delete g.scrollY
    release()
    await navigation
  })

  test("leave guards run innermost first, then update guards outermost first, each with (to, from), before beforeEach", async () => {
    const { navigator } = guardSetup("/dash/1")
    const calls: string[] = []
    navigator.beforeEach(() => void calls.push("beforeEach"))
    navigator.routeGuard("leave", "dash", (to, from) => void calls.push(`leave dash ${from.path}→${to.path}`))
    navigator.routeGuard("leave", "dash-id", () => void calls.push("leave dash-id"))
    navigator.routeGuard("update", "dash", (to) => void calls.push(`update dash ${to.fullPath}`))
    navigator.routeGuard("update", "dash-id", (to) => void calls.push(`update dash-id ${to.fullPath}`))
    await navigator.navigate("/dash/2")
    expect(calls).toEqual(["update dash-id /dash/2", "beforeEach"])
    calls.length = 0
    await navigator.navigate("/dash/2?tab=x")
    expect(calls).toEqual(["update dash /dash/2?tab=x", "update dash-id /dash/2?tab=x", "beforeEach"])
    calls.length = 0
    await navigator.navigate("/b")
    expect(calls).toEqual(["leave dash-id", "leave dash /dash/2→/b", "beforeEach"])
  })

  test("a guard with no entry belongs to the leaf page on screen; a location redirects; the remover unregisters", async () => {
    const { navigator, updates } = guardSetup("/a/1")
    const remove = navigator.routeGuard("leave", undefined, (to) => (to.path === "/dash/1" ? "/b" : undefined))
    await navigator.navigate("/dash/1")
    expect(updates).toEqual(["/b"])
    await navigator.navigate("/a/1")
    remove()
    await navigator.navigate("/dash/1")
    expect(updates).toEqual(["/b", "/a/1", "/dash/1"])
  })

  test("an update guard runs for a shallow query change and can cancel it; a hash-only navigation runs none", async () => {
    const { navigator, updates } = guardSetup("/a/1")
    const seen: string[] = []
    navigator.routeGuard("update", "a-id", (to) => (seen.push(to.fullPath), to.query.x !== "2"))
    await navigator.navigate("/a/1?x=1", { shallow: true })
    await navigator.navigate("/a/1?x=2", { shallow: true })
    await navigator.navigate("/a/1?x=1#top")
    expect(seen).toEqual(["/a/1?x=1", "/a/1?x=2"])
    expect(updates).toEqual(["/a/1?x=1"])
    expect(location.href).toBe("http://localhost/a/1?x=1#top")
  })

  test("a guard that throws ends in a full load of the target when there is no error page", async () => {
    const { navigator } = guardSetup("/a/1")
    const original = console.error
    console.error = () => {}
    try {
      navigator.routeGuard("leave", "a-id", () => {
        throw new Error("no")
      })
      await navigator.navigate("/b")
    } finally {
      console.error = original
    }
    expect(assigned).toEqual(["http://localhost/b"])
  })
})

describe("blockers", () => {
  test("two blockers must both allow; each is asked with from, to and type", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const asked: string[] = []
    let second = true
    navigator.block(({ from, to, type }) => (asked.push(`a ${type} ${from.path}→${to?.path}`), false))
    navigator.block(() => (asked.push("b"), second))
    await navigator.navigate("/plain")
    expect(asked).toEqual(["a goto /→/plain", "b"])
    expect(updates).toEqual([])
    expect(location.href).toBe("http://localhost/")
    second = false
    await navigator.navigate("/plain")
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
  })

  test("a promise is awaited: true keeps the page, false lets the navigation go; a form's navigation is never blocked", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let answer: (block: boolean) => void = () => {}
    const remove = navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    const first = navigator.navigate("/plain")
    await Bun.sleep(1)
    answer(true)
    await first
    expect(updates).toEqual([])
    const second = navigator.navigate("/plain")
    await Bun.sleep(1)
    answer(false)
    await second
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    remove()
    navigator.block(() => true)
    submitForm(fakeForm({ action: "/login" }, [["q", "x"]]))
    await settle()
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login"])
  })

  test("a blocked pop is undone with history.go before the answer, and repeated once the blockers let it go", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain")
    const plain = entry()
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    expect(goes).toEqual([1])
    pop("/plain", plain)
    answer(true)
    await Bun.sleep(5)
    expect(goes).toEqual([1])
    expect(location.href).toBe("http://localhost/plain")
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    pop("/plain", plain)
    answer(false)
    await Bun.sleep(1)
    expect(goes).toEqual([1, 1, -1])
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => updates.length === 2 && navigator.get().state === "idle")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/"])
    expect(navigator.canGoBack()).toBe(false)
  })

  test("a blocker also holds a navigation that would be a full load", async () => {
    const { navigator } = setup(async () => routesAnswer({}))
    navigator.block(({ to }) => to === null)
    await navigator.navigate("/missing")
    expect(assigned).toEqual([])
  })
})

describe("useBlocker's store", () => {
  test("blocked, then reset() keeps the page; blocked, then proceed() navigates and ends unblocked", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let dirty = true
    const store = createBlocker(() => dirty)
    const states: string[] = []
    store.subscribe(() => states.push(`${store.get().state} ${store.get().location?.path ?? ""}`.trim()))
    const stop = store.start()
    const first = navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(store.get().state).toBe("blocked")
    store.get().reset()
    await first
    expect(updates).toEqual([])
    const second = navigator.navigate("/plain")
    await Bun.sleep(1)
    store.get().proceed()
    await second
    await Bun.sleep(1)
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    expect(states).toEqual(["blocked /plain", "unblocked", "blocked /plain", "proceeding /plain", "unblocked"])
    dirty = false
    await navigator.navigate("/login")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login"])
    stop()
  })

  const unloadEvent = () => {
    let prevented = 0
    const event = { preventDefault: () => void prevented++ }
    for (const fn of windowListeners.get("beforeunload") ?? []) fn(event as never)
    return prevented
  }
  const removableWindowListeners = () => {
    ;(globalThis as { removeEventListener: unknown }).removeEventListener = (type: string, fn: never) =>
      void windowListeners.set(
        type,
        (windowListeners.get(type) ?? []).filter((listener) => listener !== fn),
      )
  }

  test("the beforeunload listener is there only while shouldBlock holds for type leave; beforeUnload: false adds none", () => {
    removableWindowListeners()
    setup(async () => routesAnswer({}))
    const own = windowListeners.get("beforeunload")!.length
    const asked: string[] = []
    let dirty = false
    const store = createBlocker({ shouldBlock: ({ type, to }) => (asked.push(`${type} ${to}`), dirty) })
    const stop = store.start()
    const quiet = createBlocker({ shouldBlock: () => true, beforeUnload: false }).start()
    expect(windowListeners.get("beforeunload")!.length).toBe(own)
    expect(unloadEvent()).toBe(0)
    dirty = true
    store.sync()
    expect(windowListeners.get("beforeunload")!.length).toBe(own + 1)
    expect(unloadEvent()).toBe(1)
    dirty = false
    for (const fn of documentListeners.get("input") ?? []) fn({} as never)
    expect(windowListeners.get("beforeunload")!.length).toBe(own)
    expect(new Set(asked)).toEqual(new Set(["leave null"]))
    dirty = true
    store.sync()
    stop()
    quiet()
    expect(windowListeners.get("beforeunload")!.length).toBe(own)
  })

  test("block: false asks no blocker and still runs the guards; navigateTo passes it on", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let asked = 0
    navigator.block(() => (asked++, true))
    const guards: string[] = []
    navigator.beforeEach((to) => void guards.push(to.path))
    expect(await navigator.navigate("/plain", { block: true })).toEqual({ type: "cancelled" })
    expect(asked).toBe(1)
    expect(await navigator.navigate("/plain", { block: false })).toBeUndefined()
    expect(await navigator.replace("/login", { block: false })).toBeUndefined()
    setNavigateTarget({ navigator, href: String, origin: location.origin })
    try {
      expect(await navigateTo("/plain")).toEqual({ type: "cancelled" })
      expect(await navigateTo("/plain", { block: false })).toBeUndefined()
    } finally {
      setNavigateTarget(undefined)
    }
    expect(asked).toBe(2)
    expect(guards).toEqual(["/plain", "/login", "/plain"])
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login", "/plain"])
  })

  test("block: false with a target that loads as a document asks nothing at the unload either", async () => {
    removableWindowListeners()
    const { navigator } = setup(async () => routesAnswer({}))
    const store = createBlocker({ shouldBlock: () => true })
    const stop = store.start()
    void navigator.navigate("/plain", { document: true })
    await Bun.sleep(1)
    expect([store.get().state, assigned]).toEqual(["blocked", []])
    await navigator.navigate("/plain", { document: true, block: false })
    expect(assigned).toEqual(["http://localhost/plain"])
    expect(unloadEvent()).toBe(0)
    expect(unloadEvent()).toBe(1)
    stop()
  })

  test("a native form submission's unload asks nothing; the next unload asks again", () => {
    removableWindowListeners()
    setup(async () => routesAnswer({}))
    const stop = createBlocker({ shouldBlock: () => true }).start()
    submitForm(fakeForm({ method: "post", action: "https://elsewhere.test/pay" }))
    expect(unloadEvent()).toBe(0)
    expect(unloadEvent()).toBe(1)
    const prevented = submitForm(fakeForm({ method: "post", action: "https://elsewhere.test/pay" }))
    prevented.preventDefault()
    expect(unloadEvent()).toBe(1)
    stop()
  })

  test("another navigation supersedes a blocker while a refresh leaves it open", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const store = createBlocker(({ to }) => to?.path === "/plain")
    const stop = store.start()
    void navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(store.get().state).toBe("blocked")
    await navigator.navigate("/login")
    await Bun.sleep(1)
    expect(store.get().state).toBe("unblocked")
    expect(updates.map((update) => update.path)).toEqual(["/login"])
    const going = navigator.navigate("/plain")
    await until(() => store.get().state === "blocked")
    await navigator.refresh()
    expect(store.get().state).toBe("blocked")
    store.get().proceed()
    expect(await going).toBeUndefined()
    expect(navigator.currentRoute.path).toBe("/plain")
    expect(store.get().state).toBe("unblocked")
    stop()
  })
})

describe("blockers and history", () => {
  test("a redirect after a navigation the blockers let go is not asked again", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const asked: string[] = []
    navigator.block(({ to }) => (asked.push(to!.path), false))
    navigator.beforeEach((to) => (to.path === "/plain" ? "/login" : undefined))
    await navigator.navigate("/plain")
    expect(asked).toEqual(["/plain"])
    expect(updates.map((update) => update.path)).toEqual(["/login"])
  })

  test("useNavigation stays idle while a blocker's promise is open", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    const seen: string[] = []
    navigator.subscribe(() => void seen.push(navigator.get().state))
    const going = navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
    answer(false)
    await going
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("the replay of a blocked pop waits for the undo's popstate", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain")
    const plain = entry()
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    expect(goes).toEqual([1])
    answer(false)
    await Bun.sleep(5)
    expect(goes).toEqual([1])
    pop("/plain", plain)
    await Bun.sleep(1)
    expect(goes).toEqual([1, -1])
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => updates.length === 2 && navigator.get().state === "idle")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a navigation that starts before the undo lands drops the replay; a late replay popstate does not navigate", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain")
    let answer: (block: boolean) => void = () => {}
    const remove = navigator.block(({ to }) =>
      to?.path === "/" ? new Promise<boolean>((resolve) => (answer = resolve)) : false,
    )
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    answer(false)
    await navigator.navigate("/login")
    pop("/login", entry())
    await Bun.sleep(5)
    expect(goes).toEqual([1])
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login"])

    await navigator.navigate("/plain")
    const again = entry()
    goes.length = 0
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    pop("/plain", again)
    answer(false)
    await Bun.sleep(1)
    expect(goes).toEqual([again.hamurIndex, -again.hamurIndex])
    remove()
    await navigator.navigate("/fast")
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => updates.length === 4 && navigator.get().state === "idle")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login", "/plain", "/fast"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a guard that throws during a shallow navigation calls onError and shows the error page", async () => {
    history.replaceState(null, "", "/a/1")
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes: [page("a-id", "/a/:id")],
      errorPage: "E",
      baseURL: "/",
      payload: { route: "a-id", data: {} },
      route: {
        name: "a-id",
        path: "/a/1",
        fullPath: "/a/1",
        params: { id: "1" },
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
      fetch: async () => routesAnswer({}),
    })
    const seen: unknown[] = []
    navigator.onError((error, to) => void seen.push([error.message, to?.fullPath]))
    navigator.routeGuard("update", "a-id", () => {
      throw new Error("guard broke")
    })
    const original = console.error
    console.error = () => {}
    try {
      await navigator.navigate("/a/1?x=1", { shallow: true })
      await Bun.sleep(5)
    } finally {
      console.error = original
    }
    expect(seen).toEqual([["guard broke", "/a/1?x=1"]])
    expect(updates).toEqual(["error"])
    expect(location.href).toBe("http://localhost/a/1?x=1")
    expect(assigned).toEqual([])
  })
})
