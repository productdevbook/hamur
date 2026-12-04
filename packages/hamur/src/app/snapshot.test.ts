import { afterAll, beforeAll, expect, test } from "bun:test"
import type { ResolvedRoute } from "../adapter/types.ts"
import {
  setNavigationHookTarget,
  type AfterNavigateHook,
  type Navigation,
  type NavigateHook,
  type NavigationHookTarget,
} from "./navigation.ts"
import { registerSnapshot, SNAPSHOT_STORAGE_KEY, SNAPSHOT_VALUE_LIMIT } from "./snapshot.ts"
import { cookiesChanged } from "./data.ts"
import { parse, stringify } from "../shared/serialize.ts"

const storage = new Map<string, string>()
const pageListeners: Array<() => void> = []
const saved = {
  sessionStorage: Object.getOwnPropertyDescriptor(globalThis, "sessionStorage"),
  addEventListener: Object.getOwnPropertyDescriptor(globalThis, "addEventListener"),
}
let navigate: NavigateHook[] = []
let after: AfterNavigateHook[] = []
let onScreen: ResolvedRoute

const route = (path: string, key: string): ResolvedRoute => ({
  name: path,
  path,
  fullPath: path,
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
  key,
})
const navigation = (type: Navigation["type"], from: ResolvedRoute | null, to: ResolvedRoute): Navigation => ({
  type,
  from,
  to,
  willUnload: false,
  complete: Promise.resolve(),
  cancel() {},
})

function target(): NavigationHookTarget {
  navigate = []
  after = []
  return {
    onBeforeNavigate: () => () => {},
    onNavigate: (fn) => (navigate.push(fn), () => {}),
    onAfterNavigate: (fn) => (after.push(fn), () => {}),
    get currentRoute() {
      return onScreen
    },
  }
}

function go(type: Navigation["type"], to: ResolvedRoute): void {
  const nav = navigation(type, type === "enter" ? null : onScreen, to)
  if (type !== "enter") for (const fn of navigate) void fn(nav)
  onScreen = to
  for (const fn of after) fn(nav)
}

beforeAll(() => {
  storage.set(
    SNAPSHOT_STORAGE_KEY,
    stringify({ reloaded: { text: "from before the reload", at: new Date(5) } }, "snapshot"),
  )
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    writable: true,
    value: {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => void storage.set(name, value),
    },
  })
  Object.defineProperty(globalThis, "addEventListener", {
    configurable: true,
    writable: true,
    value: (type: string, fn: () => void) => type === "pagehide" && pageListeners.push(fn),
  })
})

afterAll(() => {
  setNavigationHookTarget(undefined)
  for (const [name, descriptor] of Object.entries(saved))
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
})

test("on the server (no navigator) it registers nothing", () => {
  setNavigationHookTarget(undefined)
  expect(typeof registerSnapshot("x", { capture: () => 1, restore() {} })).toBe("function")
})

test("a value captured when the page leaves an entry is restored when a pop or a reload brings the entry back", () => {
  onScreen = route("/reloaded", "reloaded")
  setNavigationHookTarget(target())
  let text = ""
  let at: unknown
  const restored: string[] = []
  const remove = registerSnapshot("text", {
    capture: () => text,
    restore: (value) => void (restored.push(value), (text = value)),
  })
  const removeAt = registerSnapshot("at", { capture: () => at, restore: (value) => void (at = value) })
  go("enter", onScreen)
  expect(restored).toEqual(["from before the reload"])
  expect(at).toEqual(new Date(5))

  onScreen = route("/form", "k1")
  text = "typed"
  go("link", route("/other", "k2"))
  text = ""
  go("popstate", route("/form", "k1"))
  expect(text).toBe("typed")
  go("link", route("/other", "k3"))
  expect(restored).toEqual(["from before the reload", "typed"])
  remove()
  removeAt()
})

test("pagehide keeps the entry on screen in sessionStorage item hamur:snapshot, at most 100 entries with the oldest dropped", () => {
  let n = 0
  const remove = registerSnapshot("n", { capture: () => n, restore() {} })
  for (n = 0; n < 105; n++) {
    onScreen = route("/p", `e${n}`)
    go("link", route("/q", `next${n}`))
  }
  onScreen = route("/last", "last")
  n = 42
  for (const fn of pageListeners) fn()
  const kept = parse(storage.get(SNAPSHOT_STORAGE_KEY)!) as Record<string, Record<string, unknown>>
  expect(Object.keys(kept)).toHaveLength(100)
  expect(kept.last).toEqual({ n: 42 })
  expect(kept.e104).toEqual({ n: 104 })
  expect(kept.e5).toBeUndefined()
  remove()
})

test("a capture that is not serializable is logged and the others are kept", () => {
  const original = console.error
  const logged: unknown[] = []
  console.error = (error: unknown) => void logged.push(error)
  const values: unknown[] = []
  try {
    const bad = registerSnapshot("bad", { capture: () => () => {}, restore: () => void values.push("bad") })
    const good = registerSnapshot("good", { capture: () => "ok", restore: (value) => void values.push(value) })
    onScreen = route("/f", "f1")
    go("link", route("/g", "g1"))
    go("popstate", route("/f", "f1"))
    bad()
    good()
  } finally {
    console.error = original
  }
  expect(values).toEqual(["ok"])
  expect(logged.map((error) => (error as Error).message.includes('snapshot "bad"'))).toEqual([true, true])
})

test("a failing sessionStorage keeps the values in memory", () => {
  const failing = {
    getItem: () => {
      throw new Error("denied")
    },
    setItem: () => {
      throw new Error("denied")
    },
  }
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: failing })
  let restored: unknown
  const remove = registerSnapshot("m", { capture: () => "kept", restore: (value) => void (restored = value) })
  onScreen = route("/m", "m1")
  for (const fn of pageListeners) fn()
  go("link", route("/n", "n1"))
  go("popstate", route("/m", "m1"))
  expect(restored).toBe("kept")
  remove()
})

const workingStorage = () =>
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    writable: true,
    value: {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => void storage.set(name, value),
      removeItem: (name: string) => void storage.delete(name),
    },
  })

test("a key that registers after the pop ended (client-only, lazy) is restored once, until the next navigation", () => {
  workingStorage()
  let first = "a"
  let late = "b"
  const removeFirst = registerSnapshot("first", { capture: () => first, restore: (value) => void (first = value) })
  const removeLate = registerSnapshot("late", { capture: () => late, restore: (value) => void (late = value) })
  onScreen = route("/l", "l1")
  go("link", route("/o", "o1"))
  removeLate()
  first = late = ""
  go("popstate", route("/l", "l1"))
  expect(first).toBe("a")
  const restored: string[] = []
  const again = registerSnapshot("late", {
    capture: () => late,
    restore: (value) => void (restored.push(value), (late = value)),
  })
  again()
  const third = registerSnapshot("late", { capture: () => late, restore: (value) => void restored.push(value) })
  expect(restored).toEqual(["b"])
  third()
  go("link", route("/o", "o2"))
  const afterNext = registerSnapshot("first", { capture: () => first, restore: (value) => void restored.push(value) })
  expect(restored).toEqual(["b"])
  afterNext()
  removeFirst()
})

test("a value over SNAPSHOT_VALUE_LIMIT characters is logged and not kept", () => {
  workingStorage()
  const original = console.warn
  const warned: unknown[] = []
  console.warn = (message: unknown) => void warned.push(message)
  const restored: unknown[] = []
  try {
    const big = registerSnapshot("big", {
      capture: () => "x".repeat(SNAPSHOT_VALUE_LIMIT),
      restore: () => void restored.push("big"),
    })
    const small = registerSnapshot("small", { capture: () => "y", restore: (value) => void restored.push(value) })
    onScreen = route("/s", "s1")
    go("link", route("/t", "t1"))
    go("popstate", route("/s", "s1"))
    big()
    small()
  } finally {
    console.warn = original
  }
  expect(restored).toEqual(["y"])
  expect(warned).toHaveLength(2)
  expect(String(warned[0])).toContain('useSnapshot("big")')
})

test("a cookie change drops every value, in memory and in sessionStorage", () => {
  workingStorage()
  const restored: unknown[] = []
  const remove = registerSnapshot("c", { capture: () => "kept", restore: (value) => void restored.push(value) })
  onScreen = route("/c", "c1")
  go("link", route("/d", "d1"))
  for (const fn of pageListeners) fn()
  expect(storage.has(SNAPSHOT_STORAGE_KEY)).toBe(true)
  cookiesChanged()
  expect(storage.has(SNAPSHOT_STORAGE_KEY)).toBe(false)
  go("popstate", route("/c", "c1"))
  expect(restored).toEqual([])
  remove()
})

test("a pop restores under the history key of the page on screen; the navigation's to has none before the commit", () => {
  workingStorage()
  let text = "typed"
  const remove = registerSnapshot("t", { capture: () => text, restore: (value) => void (text = value) })
  onScreen = route("/w", "w1")
  go("link", route("/x", "x1"))
  text = ""
  const nav = navigation("popstate", onScreen, { ...route("/w", "w1"), key: undefined })
  for (const fn of navigate) void fn(nav)
  onScreen = route("/w", "w1")
  for (const fn of after) fn(nav)
  expect(text).toBe("typed")
  remove()
})
