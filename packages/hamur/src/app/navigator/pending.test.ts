import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import type { NavigationState, Navigator, NavigatorOptions } from "./index.ts"
import { setDevWarnings, type NavigationWait } from "../dev-warn.ts"
import { createError } from "../error.ts"
import type { LazyRoute } from "../routes.ts"
import {
  assigned,
  bindNavigator,
  install,
  makeNavigator,
  page,
  pop,
  readPage,
  root,
  shownData,
  uninstall,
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

describe("pending components", () => {
  const PENDING_MS = 1000
  const pending = async () => ({ default: "DashPending" })
  const after = (ms: number, value: unknown) => () => new Promise((resolve) => setTimeout(() => resolve(value), ms))
  const flush = async () => {
    for (let i = 0; i < 40; i++) await crypto.subtle.digest("SHA-256", new Uint8Array(1))
  }
  const advance = async (ms: number) => {
    for (let passed = 0; passed < ms; passed += 50) {
      // A navigation sets its read's timer only after its modules loaded; moving the clock first would start the read late.
      await flush()
      jest.advanceTimersByTime(Math.min(50, ms - passed))
      await flush()
    }
  }
  afterEach(() => void jest.useRealTimers())

  async function pendingSetup(extra: Partial<NavigatorOptions> = {}) {
    const updates: Array<{ route: string; ids: string[]; pending: unknown; data: unknown }> = []
    const dash: LazyRoute = {
      ...page("dash", "/dash"),
      children: [
        { ...page("dash-a", "/dash/a"), pending },
        { ...readPage("dash-slow", "/dash/slow", after(2000, { slow: 1 })), pending },
        { ...readPage("dash-quick", "/dash/quick", after(500, { quick: 1 })), pending },
        { ...readPage("dash-blocked", "/dash/blocked", after(2000, {})), pending },
        { ...readPage("dash-t300", "/dash/t300", after(300, { t: 300 })), pending },
        { ...readPage("dash-t1200", "/dash/t1200", after(1200, { t: 1200 })), pending },
        readPage("dash-n1200", "/dash/n1200", after(1200, { n: 1200 })),
        readPage("dash-r1200", "/dash/r1200", after(1200, { r: 1200 })),
        readPage("dash-n300", "/dash/n300", after(300, { n: 300 })),
        {
          ...readPage("dash-late", "/dash/late", after(1200, {})),
          pending: () => new Promise((resolve) => setTimeout(resolve, 1500)).then(() => ({ default: "LatePending" })),
        },
        {
          ...readPage("dash-race", "/dash/race", after(1010, {})),
          pending: () => new Promise((resolve) => setTimeout(resolve, 1020)).then(() => ({ default: "RacePending" })),
        },
        {
          ...readPage("dash-m0", "/dash/m0", after(1200, {})),
          component: async () => ({ default: "dash-m0", meta: { pendingMinMs: 0 } }),
        },
        {
          ...readPage("dash-m800", "/dash/m800", after(1200, {})),
          component: async () => ({ default: "dash-m800", meta: { pendingMinMs: 800 } }),
        },
      ],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), dash],
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            ids: ctx.tree.components.map((entry) => entry.id),
            pending: ctx.tree.components.at(-1)!.pending,
            data: shownData(ctx.payload),
          }),
      },
      ...extra,
    })
    await navigator.navigate("/dash/a")
    updates.length = 0
    jest.useFakeTimers()
    return { updates, navigator }
  }

  test("a 2 s read shows the pending tree inside the parent at 1 s, with the route on screen, then the page at 2 s", async () => {
    const { updates, navigator } = await pendingSetup()
    const states: NavigationState[] = []
    navigator.subscribe(() => states.push(navigator.get()))
    const done = navigator.navigate("/dash/slow")
    await advance(PENDING_MS - 50)
    expect(updates).toEqual([])
    await advance(50)
    expect(updates).toEqual([{ route: "dash-a", ids: ["dash", "dash-slow:pending"], pending: true, data: {} }])
    expect(location.href).toBe("http://localhost/dash/a")
    expect(navigator.get()).toMatchObject({ state: "loading", to: "/dash/slow" })
    await advance(1000)
    expect(updates.slice(1)).toEqual([
      { route: "dash-slow", ids: ["dash", "dash-slow"], pending: undefined, data: { "dash-slow": { slow: 1 } } },
    ])
    await advance(100)
    await done
    expect(location.href).toBe("http://localhost/dash/slow")
    expect(states.at(-1)).toEqual({ state: "idle", pending: false })
  })

  test("a 500 ms read never shows it", async () => {
    const { updates, navigator } = await pendingSetup()
    const done = navigator.navigate("/dash/quick")
    await advance(3000)
    await done
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-quick"]])
  })

  test("a newer navigation cancels the older one's pending tree before and after it shows", async () => {
    const { updates, navigator } = await pendingSetup()
    const first = navigator.navigate("/dash/slow").catch(() => {})
    await advance(500)
    const second = navigator.navigate("/dash/quick")
    await advance(3000)
    await Promise.all([first, second])
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-quick"]])

    updates.length = 0
    const third = navigator.navigate("/dash/slow").catch(() => {})
    await advance(PENDING_MS)
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-slow:pending"]])
    const fourth = navigator.navigate("/dash/a")
    await advance(3000)
    await Promise.all([third, fourth])
    expect(updates.map((update) => update.ids)).toEqual([
      ["dash", "dash-slow:pending"],
      ["dash", "dash-a"],
    ])
    expect(location.href).toBe("http://localhost/dash/a")
  })

  test("a navigation cancelled after another one's pending tree showed paints the page on screen again", async () => {
    const { updates, navigator } = await pendingSetup()
    navigator.beforeEach((to) => to.path !== "/dash/blocked")
    const first = navigator.navigate("/dash/slow").catch(() => {})
    await advance(PENDING_MS)
    const second = navigator.navigate("/dash/blocked").catch(() => {})
    await advance(3000)
    await Promise.all([first, second])
    expect(updates.map((update) => [update.route, update.ids])).toEqual([
      ["dash-a", ["dash", "dash-slow:pending"]],
      ["dash-a", ["dash", "dash-a"]],
    ])
    expect(location.href).toBe("http://localhost/dash/a")
  })

  test("a document load that fired no beforeunload leaves the page unloading until its pageshow with persisted", async () => {
    const { updates, navigator } = await pendingSetup()
    await navigator.navigate("https://other.example/", { external: true })
    expect(assigned).toEqual(["https://other.example/"])
    for (const fn of windowListeners.get("pageshow") ?? []) fn({ persisted: true } as never)
    navigator.beforeEach((to) => to.path !== "/dash/blocked")
    const first = navigator.navigate("/dash/slow").catch(() => {})
    await advance(PENDING_MS)
    const second = navigator.navigate("/dash/blocked").catch(() => {})
    await advance(3000)
    await Promise.all([first, second])
    expect(updates.at(-1)).toMatchObject({ route: "dash-a", ids: ["dash", "dash-a"] })
  })

  test("a shallow navigation while another page's pending tree shows paints the page on screen again, so it is no longer left", async () => {
    const leaving: boolean[] = []
    const { updates, navigator } = await pendingSetup({ pageLeaving: (value) => void leaving.push(value) })
    leaving.length = 0
    const first = navigator.navigate("/dash/slow").catch(() => {})
    await advance(PENDING_MS)
    expect(leaving).toEqual([true])
    const second = navigator.navigate("/dash/a?tab=2", { shallow: true })
    await advance(3000)
    await Promise.all([first, second])
    expect(updates.at(-1)).toMatchObject({ route: "dash-a", ids: ["dash", "dash-a"] })
    expect(leaving).toEqual([true, false])
  })

  test("a popstate back to the page on screen while another page's pending tree shows paints that page again", async () => {
    const { updates, navigator } = await pendingSetup()
    const onA = history.state
    pop("/dash/slow", { hamurKey: "z", hamurIndex: 5 })
    await advance(PENDING_MS)
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-slow:pending"]])
    pop("/dash/a", onA)
    await advance(3000)
    expect(updates.at(-1)).toMatchObject({ route: "dash-a", ids: ["dash", "dash-a"] })
    expect(updates.at(-1)!.pending).toBeUndefined()
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("the pending place is cut against the page painted last, even while its paint is still settling", async () => {
    const updates: string[][] = []
    const dash: LazyRoute = {
      ...page("dash", "/dash"),
      children: [
        { ...page("dash-b", "/dash/b"), pending },
        { ...readPage("dash-c", "/dash/c", after(2000, {})), pending },
      ],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), dash],
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) => {
          const ids = ctx.tree.components.map((entry) => entry.id)
          updates.push(ids)
          return ids.includes("dash-b") ? new Promise<void>(() => {}) : undefined
        },
      },
    })
    await navigator.navigate("/")
    updates.length = 0
    jest.useFakeTimers()
    void navigator.navigate("/dash/b").catch(() => {})
    await advance(100)
    expect(updates).toEqual([["dash", "dash-b"]])
    const done = navigator.navigate("/dash/c").catch(() => {})
    await advance(PENDING_MS)
    expect(updates.at(-1)).toEqual(["dash", "dash-c:pending"])
    await advance(1500)
    await done
    expect(updates.at(-1)).toEqual(["dash", "dash-c"])
  })

  test("nothing shows when the first page not on screen has no pending component", async () => {
    const { updates, navigator } = await pendingSetup()
    const done = navigator.navigate("/").then(() => navigator.navigate("/dash/slow"))
    await advance(4000)
    await done
    expect(updates.map((update) => update.ids)).toEqual([["index"], ["dash", "dash-slow"]])
  })

  describe("the pending state", () => {
    const here = () => new URL(location.href).pathname
    const real = (updates: Array<{ ids: string[] }>, id: string) => updates.some((update) => update.ids.at(-1) === id)

    test("a 300 ms navigation never sets pending", async () => {
      const { navigator } = await pendingSetup()
      const seen: boolean[] = []
      navigator.subscribe(() => seen.push(navigator.peek().pending))
      const done = navigator.navigate("/dash/t300")
      await advance(2000)
      await done
      expect(seen.length).toBeGreaterThan(0)
      expect(seen).not.toContain(true)
      expect(here()).toBe("/dash/t300")
    })

    test("a 1200 ms navigation with a loaded pending component paints it at 1000 ms and, with no read of pending, commits at 1500 ms", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/t1200")
      await advance(950)
      expect(navigator.peek().pending).toBe(false)
      await advance(100)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: true })
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-t1200:pending"]])
      await advance(400)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      expect(real(updates, "dash-t1200")).toBe(false)
      await advance(100)
      await done
      expect(here()).toBe("/dash/t1200")
      expect(real(updates, "dash-t1200")).toBe(true)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("a cancelled navigation clears pending at once", async () => {
      const { navigator } = await pendingSetup()
      navigator.beforeEach((to) => to.path !== "/dash/blocked")
      const first = navigator.navigate("/dash/slow").catch(() => {})
      await advance(1100)
      expect(navigator.peek().pending).toBe(true)
      const second = navigator.navigate("/dash/blocked").catch(() => {})
      await advance(50)
      await second
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(3000)
      await first
      expect(navigator.peek().pending).toBe(false)
      expect(here()).toBe("/dash/a")
    })

    test("a navigation that replaces a pending one keeps pending and commits 500 ms after it turned true", async () => {
      const { updates, navigator } = await pendingSetup()
      const first = navigator.navigate("/dash/slow").catch(() => {})
      await advance(1100)
      expect(navigator.peek().pending).toBe(true)
      const second = navigator.navigate("/dash/t300")
      await advance(50)
      expect(navigator.peek()).toMatchObject({ state: "loading", to: "/dash/t300", pending: true })
      await advance(300)
      expect(here()).toBe("/dash/a")
      expect(navigator.peek().pending).toBe(true)
      await advance(100)
      expect(here()).toBe("/dash/t300")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(2000)
      await Promise.all([first, second])
      expect(updates.map((update) => update.ids)).toEqual([
        ["dash", "dash-slow:pending"],
        ["dash", "dash-t300"],
      ])
    })

    test("a navigation superseded while its commit is held does not commit", async () => {
      const { updates, navigator } = await pendingSetup()
      const first = navigator.navigate("/dash/t1200").catch(() => {})
      await advance(1250)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      const second = navigator.navigate("/dash/t300")
      await advance(3000)
      await Promise.all([first, second])
      expect(real(updates, "dash-t1200")).toBe(false)
      expect(here()).toBe("/dash/t300")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("a meta.pendingMs smaller than the time passed turns pending true as soon as the chunks load", async () => {
      const lazy: LazyRoute = {
        ...page("late", "/late"),
        component: () =>
          new Promise((resolve) => setTimeout(() => resolve({ default: "late", meta: { pendingMs: 300 } }), 600)),
      }
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), lazy],
        baseURL: "/",
        payload: {},
        adapter: { update: () => {} },
      })
      await navigator.navigate("/")
      jest.useFakeTimers()
      expect(navigator.get().pending).toBe(false)
      const done = navigator.navigate("/late")
      await advance(550)
      expect(navigator.peek().pending).toBe(false)
      await advance(100)
      expect(navigator.peek().pending).toBe(true)
      await advance(1000)
      await done
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("meta.pendingMinMs overrides the hold", async () => {
      const lazy: LazyRoute = {
        ...readPage("quick", "/quick", after(300, {})),
        component: async () => ({ default: "quick", meta: { pendingMs: 100, pendingMinMs: 0 } }),
      }
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), lazy],
        baseURL: "/",
        payload: {},
        adapter: { update: () => {} },
      })
      await navigator.navigate("/")
      jest.useFakeTimers()
      const done = navigator.navigate("/quick")
      await advance(150)
      expect(navigator.get().pending).toBe(true)
      await advance(200)
      await done
      expect(new URL(location.href).pathname).toBe("/quick")
    })

    test("a navigation to a meta.instant page that reads reports its wait and file, unless it has a pending component or no meta.instant", async () => {
      const waits: NavigationWait[] = []
      setDevWarnings({ slow: (_kind, _name, _where, work) => work(), blocked: (wait) => void waits.push(wait) })
      try {
        const route = (name: string, meta: Record<string, unknown>, extra: Partial<LazyRoute> = {}): LazyRoute => ({
          ...readPage(name, `/${name}`, after(300, {})),
          component: async () => ({ default: name, meta }),
          file: `app/pages/${name}.tsx`,
          ...extra,
        })
        navigator = makeNavigator({
          root,
          routes: [
            page("index", "/"),
            route("ins", { instant: true }),
            route("insp", { instant: true }, { pending }),
            route("plain", {}),
          ],
          baseURL: "/",
          payload: {},
          adapter: { update: () => {} },
        })
        await navigator.navigate("/")
        jest.useFakeTimers()
        for (const path of ["/ins", "/insp", "/plain"]) {
          const done = navigator.navigate(path)
          await advance(1600)
          await done
        }
        expect(waits.map((wait) => [wait.path, wait.file, typeof wait.ms])).toEqual([
          ["/ins", "app/pages/ins.tsx", "number"],
        ])
      } finally {
        setDevWarnings(undefined)
      }
    })

    test("a navigation to a meta.instant page whose load a prefetch ran reports no wait", async () => {
      const waits: NavigationWait[] = []
      setDevWarnings({ slow: (_kind, _name, _where, work) => work(), blocked: (wait) => void waits.push(wait) })
      try {
        navigator = makeNavigator({
          root,
          routes: [
            page("index", "/"),
            {
              ...page("pre", "/pre"),
              component: async () => ({ default: "pre", meta: { instant: true } }),
              hasLoader: true,
              sharedLoader: async () => ({ load: after(300, {}) }),
            },
          ],
          baseURL: "/",
          payload: {},
          adapter: { update: () => {} },
        })
        await navigator.navigate("/")
        jest.useFakeTimers()
        const prefetched = navigator.prefetch("/pre")
        await advance(400)
        await prefetched
        const done = navigator.navigate("/pre")
        await advance(400)
        await done
        expect(waits).toEqual([])
      } finally {
        setDevWarnings(undefined)
      }
    })

    test("a meta.instant page whose reads a hover sent reports no wait, ended or not at the click; another names the last page file with a read it waits for", async () => {
      const waits: NavigationWait[] = []
      setDevWarnings({ slow: (_kind, _name, _where, work) => work(), blocked: (wait) => void waits.push(wait) })
      try {
        let tries = 0
        const flaky = () => (++tries === 1 ? Promise.reject(createError({ status: 503 })) : after(600, {})())
        const instant = (route: LazyRoute, name: string): LazyRoute => ({
          ...route,
          component: async () => ({ default: name, meta: { instant: true } }),
          file: `app/pages/${name}.tsx`,
        })
        const inner = instant(readPage("inner", "/outer/inner", after(100, {})), "outer/inner")
        Object.assign(inner.reads!.page!, { lazy: true })
        navigator = makeNavigator({
          root,
          routes: [
            page("index", "/"),
            instant(readPage("ended", "/ended", after(600, {})), "ended"),
            instant(readPage("late", "/late", after(600, {})), "late"),
            instant(readPage("flaky", "/flaky", flaky), "flaky"),
            {
              ...readPage("outer", "/outer", after(600, {})),
              file: "app/pages/outer.tsx",
              children: [inner],
            },
          ],
          baseURL: "/",
          payload: {},
          adapter: { update: () => {} },
        })
        await navigator.navigate("/")
        jest.useFakeTimers()
        const click = async (path: string, hovered?: number) => {
          if (hovered !== undefined) {
            navigator!.prefetch(path).catch(() => {})
            await advance(hovered)
          }
          const done = navigator!.navigate(path)
          await advance(1600)
          await done
          return waits.splice(0).map((wait) => [wait.path, wait.file])
        }
        expect(await click("/ended", 700)).toEqual([])
        expect(await click("/late", 100)).toEqual([])
        expect(await click("/flaky", 100)).toEqual([["/flaky", "app/pages/flaky.tsx"]])
        expect(await click("/outer/inner")).toEqual([["/outer/inner", "app/pages/outer.tsx"]])
      } finally {
        setDevWarnings(undefined)
      }
    })

    test("a blocker's dialog does not count towards pendingMs: cancelling leaves pending false", async () => {
      const { updates, navigator } = await pendingSetup()
      navigator.block(({ to }) =>
        to?.path === "/dash/blocked" ? new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 1500)) : false,
      )
      const seen: NavigationState[] = []
      navigator.subscribe(() => seen.push(navigator.peek()))
      const asked = navigator.navigate("/dash/blocked").catch(() => {})
      await advance(1400)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(200)
      await asked
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      const next = navigator.navigate("/dash/t300")
      await advance(2000)
      await next
      expect(seen.every((entry) => !entry.pending)).toBe(true)
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-t300"]])
    })

    test("a confirmed blocker starts the threshold from the moment the navigation goes on", async () => {
      const { updates, navigator } = await pendingSetup()
      navigator.block(({ to }) =>
        to?.path === "/dash/slow" ? new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1500)) : false,
      )
      const done = navigator.navigate("/dash/slow")
      await advance(1400)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      expect(updates).toEqual([])
      await advance(100 + 950)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: false })
      expect(updates).toEqual([])
      await advance(100)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: true })
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-slow:pending"]])
      await advance(2500)
      await done
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("app.navigation sets both thresholds", async () => {
      const { navigator } = await pendingSetup({ navigation: { pendingMs: 200, pendingMinMs: 400 } })
      const done = navigator.navigate("/dash/t300")
      await advance(150)
      expect(navigator.peek().pending).toBe(false)
      await advance(100)
      expect(navigator.peek().pending).toBe(true)
      await advance(300)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await done
      expect(here()).toBe("/dash/t300")
    })

    test("with no pending component and no read of pending, a 1200 ms navigation commits when its read ends", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/n1200")
      await advance(1100)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: true })
      expect(here()).toBe("/dash/a")
      await advance(150)
      expect(here()).toBe("/dash/n1200")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await done
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-n1200"]])
    })

    test("after one read of get().pending, a 1200 ms navigation commits at 1500 ms", async () => {
      const { navigator } = await pendingSetup()
      expect(navigator.get().pending).toBe(false)
      const done = navigator.navigate("/dash/n1200")
      await advance(1250)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      await advance(200)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await done
      expect(here()).toBe("/dash/n1200")
    })

    test("a read of pending after it turned true holds the commit from the turn", async () => {
      const { navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/n1200")
      await advance(1100)
      expect(navigator.get().pending).toBe(true)
      await advance(350)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await done
      expect(here()).toBe("/dash/n1200")
    })

    test("a pending component whose chunk still loads at the commit paints nothing and holds nothing", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/late")
      await advance(1150)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      expect(updates).toEqual([])
      await advance(100)
      expect(here()).toBe("/dash/late")
      await done
      await advance(500)
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-late"]])
    })

    test("a pending chunk that resolves 10 ms after the read ended paints nothing over the committed page", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/race")
      for (let passed = 0; passed < 1000; passed += 10) await advance(10)
      expect(navigator.peek().pending).toBe(true)
      for (let passed = 0; passed < 100; passed += 10) await advance(10)
      await done
      expect(here()).toBe("/dash/race")
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-race"]])
    })

    test("meta.pendingMinMs 0 never holds and 800 holds until 800 ms after the turn, once pending was read", async () => {
      const { navigator } = await pendingSetup()
      expect(navigator.get().pending).toBe(false)
      const quick = navigator.navigate("/dash/m0")
      await advance(1150)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await quick
      expect(here()).toBe("/dash/m0")
      const held = navigator.navigate("/dash/m800")
      await advance(1750)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/m0")
      await advance(100)
      await held
      expect(here()).toBe("/dash/m800")
    })

    test("get() is one frozen object per state whose pending is an own enumerable accessor; peek() is the plain state", async () => {
      const { navigator } = await pendingSetup()
      const idle = navigator.get()
      expect(navigator.get()).toBe(idle)
      expect(Object.isFrozen(idle)).toBe(true)
      expect(typeof Object.getOwnPropertyDescriptor(idle, "pending")?.get).toBe("function")
      expect(Object.getOwnPropertyDescriptor(idle, "pending")?.enumerable).toBe(true)
      const done = navigator.navigate("/dash/n1200")
      await advance(50)
      const loading = navigator.get()
      expect(loading).not.toBe(idle)
      expect(navigator.get()).toBe(loading)
      expect(navigator.peek()).not.toBe(loading)
      expect(navigator.peek()).toEqual(loading)
      expect(Object.getOwnPropertyDescriptor(navigator.peek(), "pending")?.value).toBe(false)
      await advance(1000)
      const turned = navigator.get()
      expect(turned).not.toBe(loading)
      expect(turned.pending).toBe(true)
      expect(loading.pending).toBe(false)
      expect(turned).toMatchObject({ state: "loading", to: "/dash/n1200" })
      await advance(600)
      await done
    })

    test("a navigation that replaces a pending one, with nothing shown, commits when its reads end", async () => {
      const { updates, navigator } = await pendingSetup()
      const first = navigator.navigate("/dash/n1200").catch(() => {})
      await advance(1100)
      expect(navigator.peek().pending).toBe(true)
      const second = navigator.navigate("/dash/n300")
      await advance(50)
      expect(navigator.peek()).toMatchObject({ state: "loading", to: "/dash/n300", pending: true })
      await advance(300)
      expect(here()).toBe("/dash/n300")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(2000)
      await Promise.all([first, second])
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-n300"]])
    })

    test("a back or forward navigation is held only while the pending state is shown", async () => {
      const { updates, navigator } = await pendingSetup()
      pop("/dash/n1200", { hamurKey: "z", hamurIndex: 5 })
      await advance(1150)
      expect(navigator.peek().pending).toBe(true)
      expect(real(updates, "dash-n1200")).toBe(false)
      await advance(100)
      expect(real(updates, "dash-n1200")).toBe(true)
      expect(navigator.get().pending).toBe(false)
      pop("/dash/r1200", { hamurKey: "y", hamurIndex: 6 })
      await advance(1250)
      expect(navigator.peek().pending).toBe(true)
      expect(real(updates, "dash-r1200")).toBe(false)
      await advance(300)
      expect(real(updates, "dash-r1200")).toBe(true)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })
  })
})
