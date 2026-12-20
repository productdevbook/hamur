import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { permanentRedirect } from "../redirect.ts"
import { createError, forbidden, notFound, unauthorized } from "../error.ts"
import { createHead, type Head } from "../head.ts"
import type { Navigator } from "./index.ts"
import { siteConfigOf } from "../app.ts"
import { CHUNK_RETRY_DELAY } from "../chunk.ts"
import { syncSiteHead } from "../head-defaults.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
import {
  assigned,
  bindNavigator,
  install,
  jsonResponse,
  makeNavigator,
  page,
  payloadAnswer,
  root,
  scrolled,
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

describe("route boundaries", () => {
  const boundary = async () => ({ default: "DashError" })
  function boundarySetup(
    child: Partial<LazyRoute>,
    answer: () => Response,
    app = testApp(),
    above: LazyRoute["error"] = boundary,
  ) {
    const updates: Array<{
      route: string
      ids: string[]
      data: unknown
      status: unknown
      boundary: unknown
      error: unknown
    }> = []
    const errors: unknown[] = []
    app.hooks!.hook("page:error", (error) => void errors.push(error))
    const dash: LazyRoute = {
      ...page("dash", "/dash", true),
      error: above,
      children: [{ ...page("dash-broken", "/dash/broken", true), error: boundary, ...child }],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), page("login", "/login"), dash],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      data: { staleReload: "blocking" },
      app,
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            ids: ctx.tree.components.map((entry) => entry.id),
            data: ctx.payload.data,
            status: ctx.payload.status,
            boundary: ctx.payload.boundary,
            error: ctx.tree.components.at(-1)!.props?.error,
          }),
      },
      fetch: async () => answer(),
    })
    return { updates, app, errors, navigator }
  }
  const quiet = async (run: () => Promise<unknown>) => {
    const original = console.error
    console.error = () => {}
    try {
      await run()
    } finally {
      console.error = original
    }
  }

  test("a child load's error renders the boundary in its place below the parent with its data; the next navigation clears it", () =>
    quiet(async () => {
      const { updates, app, errors, navigator } = boundarySetup({}, () =>
        jsonResponse({
          routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
        }),
      )
      await navigator.navigate("/dash/broken")
      const error = { status: 500, message: "broken", route: "dash-broken", url: "/dash/broken" }
      expect(updates).toEqual([
        {
          route: "dash-broken",
          ids: ["dash", "dash-broken:error"],
          data: { dash: { nav: "n" } },
          status: 500,
          boundary: { id: "dash-broken:error", error },
          error,
        },
      ])
      expect(location.href).toBe("http://localhost/dash/broken")
      expect(app.error!.get()).toBeUndefined()
      expect(errors).toHaveLength(1)
      await navigator.navigate("/")
      expect(updates.at(-1)!.ids).toEqual(["index"])
      expect(updates.at(-1)!.boundary).toBeUndefined()
    }))

  const failingChunk = (calls: string[], name: string) => async () => {
    calls.push(name)
    throw new TypeError(`Failed to fetch dynamically imported module: /${name}.js`)
  }
  const logged = async (run: () => Promise<unknown>) => {
    const lines: string[] = []
    const original = console.error
    console.error = (value: unknown) => void lines.push(String(value))
    try {
      await run()
    } finally {
      console.error = original
    }
    return lines
  }
  const healthy = () => jsonResponse({ routes: { dash: { nav: "n" }, "dash-broken": { ok: true } } })
  const broken = () =>
    jsonResponse({
      routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
    })

  test("a page is painted while the chunk of its boundary is on its way, and its failure waits for it", async () => {
    let arrive = (_: { default: string }) => {}
    const chunk = new Promise<{ default: string }>((resolve) => (arrive = resolve))
    let answer = healthy
    const { updates, navigator } = boundarySetup({ error: () => chunk }, () => answer())
    await navigator.navigate("/dash/broken")
    expect(updates.map(({ ids }) => ids)).toEqual([["dash", "dash-broken"]])
    await navigator.navigate("/")
    answer = broken
    await quiet(async () => {
      const failing = navigator.navigate("/dash/broken")
      await Bun.sleep(20)
      expect(updates).toHaveLength(2)
      arrive({ default: "BrokenError" })
      await failing
    })
    expect(updates.at(-1)!.ids).toEqual(["dash", "dash-broken:error"])
  })

  test("a page whose boundary chunk failed is painted, the failure is logged once and nothing reloads", async () => {
    const calls: string[] = []
    const { updates, navigator } = boundarySetup({ error: failingChunk(calls, "logged-once") }, healthy)
    const lines = await logged(async () => {
      await navigator.navigate("/dash/broken")
      await navigator.navigate("/")
      await navigator.navigate("/dash/broken")
      await Bun.sleep(CHUNK_RETRY_DELAY + 50)
    })
    expect(updates.map(({ ids }) => ids)).toEqual([["dash", "dash-broken"], ["index"], ["dash", "dash-broken"]])
    expect(calls.length).toBeGreaterThan(1)
    expect(lines.filter((line) => line.includes("logged-once"))).toHaveLength(1)
    expect(assigned).toEqual([])
  })

  test("a failing load whose boundary chunk failed shows the boundary above with the load's error", async () => {
    const { updates, navigator } = boundarySetup({ error: failingChunk([], "child") }, broken)
    await logged(() => navigator.navigate("/dash/broken"))
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      ids: ["dash:error"],
      data: {},
      status: 500,
      boundary: { id: "dash:error" },
      error: { status: 500, message: "broken" },
    })
    expect(assigned).toEqual([])
  })

  test("a failing load with no boundary chunk that loads shows the app error page with the load's error", async () => {
    const failing = failingChunk([], "all")
    const { updates, app, navigator } = boundarySetup({ error: failing }, broken, testApp(), failing)
    await logged(() => navigator.navigate("/dash/broken"))
    expect(updates.map(({ ids }) => ids)).toEqual([["error"]])
    expect(app.error!.get()).toMatchObject({ status: 500, message: "broken" })
    expect(assigned).toEqual([])
  })

  test("a boundary writes no canonical or og:url, and the next page writes them again", () =>
    quiet(async () => {
      const created = createHead()
      const head: Head = { ...created, apply() {} }
      const app = testApp({ head, config: { public: {}, site: { url: "https://example.com" } } })
      syncSiteHead(head, siteConfigOf(app), { baseURL: "/", pathname: "/", search: "" }, true)
      const { navigator } = boundarySetup(
        {},
        () =>
          jsonResponse({
            routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
          }),
        app,
      )
      expect(head.render().head.join("")).toContain('rel="canonical"')
      await navigator.navigate("/dash/broken")
      const shown = head.render().head.join("")
      expect(shown).not.toContain("canonical")
      expect(shown).not.toContain("og:url")
      expect(shown).toContain("og:type")
      await navigator.navigate("/")
      expect(head.render().head.join("")).toContain('<link rel="canonical" href="https://example.com/"')
    }))

  test("a route middleware's throw renders the boundary of its route; a redirect from the load is followed", () =>
    quiet(async () => {
      const guarded = {
        component: async () => ({
          default: "dash-broken",
          meta: {
            middleware: [
              () => {
                throw createError({ status: 403, message: "no" })
              },
            ],
          },
        }),
      }
      const { updates } = boundarySetup(guarded, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      expect(updates.map((update) => [update.ids, update.status])).toEqual([[["dash", "dash-broken:error"], 403]])
      navigator!.destroy()
      const redirected = boundarySetup({}, () => jsonResponse({ redirect: "/login" }))
      await redirected.navigator.navigate("/dash/broken")
      expect(redirected.updates.map((update) => update.route)).toEqual(["login"])
    }))

  test("a paint of a superseded boundary that rejects late does nothing", () =>
    quiet(async () => {
      const ids: string[][] = []
      let fail: (error: unknown) => void = () => {}
      const dash: LazyRoute = {
        ...page("dash", "/dash", true),
        error: boundary,
        children: [{ ...page("dash-broken", "/dash/broken", true), error: boundary }],
      }
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), dash],
        errorPage: "E",
        baseURL: "/",
        payload: {},
        adapter: {
          update: (ctx) => {
            const shown = ctx.tree.components.map((entry) => entry.id)
            ids.push(shown)
            return shown.includes("dash-broken:error")
              ? new Promise<void>((_resolve, reject) => (fail = reject))
              : undefined
          },
        },
        fetch: async () =>
          jsonResponse({
            routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
          }),
      })
      const first = navigator.navigate("/dash/broken")
      await until(() => ids.length === 1)
      expect(ids).toEqual([["dash", "dash-broken:error"]])
      await navigator.navigate("/")
      fail(new Error("late"))
      await first.catch(() => {})
      await Bun.sleep(5)
      expect(ids).toEqual([["dash", "dash-broken:error"], ["index"]])
      expect(location.href).toBe("http://localhost/")
      expect(assigned).toEqual([])
    }))

  test("a payload file's data of the failing route and below stays out of the boundary's payload", () =>
    quiet(async () => {
      const guarded = {
        component: async () => ({
          default: "dash-broken",
          meta: {
            middleware: [
              () => {
                throw createError({ status: 403, message: "no" })
              },
            ],
          },
        }),
      }
      const { updates } = boundarySetup(guarded, () =>
        payloadAnswer("dash-broken", { data: { dash: { nav: "n" }, "dash-broken": { secret: 1 } } }),
      )
      setPrerenderedData(true)
      setBuildId("b1")
      try {
        await navigator!.navigate("/dash/broken")
      } finally {
        staticCleanup()
      }
      expect(updates.map((update) => [update.ids, update.data])).toEqual([
        [["dash", "dash-broken:error"], { dash: { nav: "n" } }],
      ])
    }))

  test("a fatal error shows the app error page", () =>
    quiet(async () => {
      const { updates, app } = boundarySetup({}, () =>
        jsonResponse({
          routes: {
            dash: { nav: "n" },
            "dash-broken": { error: createError({ status: 500, message: "down", fatal: true }) },
          },
        }),
      )
      await navigator!.navigate("/dash/broken")
      expect(updates.map((update) => update.ids)).toEqual([["error"]])
      expect(app.error!.get()).toEqual({ status: 500, message: "down", route: "dash-broken", url: "/dash/broken" })
    }))

  test("notFound() in the failing route's load renders its boundary with 404 below the parent; the next navigation clears it", () =>
    quiet(async () => {
      const missing = { sharedLoader: async () => ({ load: () => notFound("No dash 7") }) }
      const { updates, app } = boundarySetup(missing, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      const error = { status: 404, message: "No dash 7", route: "dash-broken", url: "/dash/broken" }
      expect(updates).toEqual([
        {
          route: "dash-broken",
          ids: ["dash", "dash-broken:error"],
          data: { dash: { nav: "n" } },
          status: 404,
          boundary: { id: "dash-broken:error", error },
          error,
        },
      ])
      expect(location.href).toBe("http://localhost/dash/broken")
      expect(app.error!.get()).toBeUndefined()
      await navigator!.navigate("/")
      expect(updates.at(-1)!.ids).toEqual(["index"])
    }))

  test("notFound() under a not-found component renders it, not the route boundary, in the failing route's place; another status keeps the boundary", () =>
    quiet(async () => {
      const missing = {
        notFound: async () => ({ default: "DashMissing" }),
        sharedLoader: async () => ({ load: () => notFound("No dash 7") }),
      }
      const { updates } = boundarySetup(missing, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      const error = { status: 404, message: "No dash 7", route: "dash-broken", url: "/dash/broken" }
      expect(updates).toEqual([
        {
          route: "dash-broken",
          ids: ["dash", "dash-broken:not-found"],
          data: { dash: { nav: "n" } },
          status: 404,
          boundary: { id: "dash-broken:not-found", error },
          error,
        },
      ])
      navigator!.destroy()
      const denied = boundarySetup(
        { notFound: async () => ({ default: "DashMissing" }), sharedLoader: async () => ({ load: () => forbidden() }) },
        () => jsonResponse({ routes: { dash: { nav: "n" } } }),
      )
      await denied.navigator.navigate("/dash/broken")
      expect(denied.updates.map((update) => [update.ids, update.status])).toEqual([
        [["dash", "dash-broken:error"], 403],
      ])
    }))

  test("unauthorized() in a route middleware renders the boundary of its route with 401", () =>
    quiet(async () => {
      const guarded = {
        component: async () => ({ default: "dash-broken", meta: { middleware: [() => unauthorized()] } }),
      }
      const { updates } = boundarySetup(guarded, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      expect(updates.map((update) => [update.ids, update.status, update.error])).toEqual([
        [
          ["dash", "dash-broken:error"],
          401,
          { status: 401, message: "Unauthorized", route: "dash-broken", url: "/dash/broken" },
        ],
      ])
    }))

  test("permanentRedirect from a load, thrown or returned, and from a route middleware is followed, not caught", () =>
    quiet(async () => {
      const children: Array<Partial<LazyRoute>> = [
        {
          sharedLoader: async () => ({
            load: () => {
              throw permanentRedirect("/login")
            },
          }),
        },
        { sharedLoader: async () => ({ load: () => permanentRedirect("/login") }) },
        {
          component: async () => ({
            default: "dash-broken",
            meta: { middleware: [() => permanentRedirect("/login")] },
          }),
        },
      ]
      for (const child of children) {
        navigator?.destroy()
        const { updates } = boundarySetup(child, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
        await navigator!.navigate("/dash/broken")
        expect(updates.map((update) => update.route)).toEqual(["login"])
        expect(location.href).toBe("http://localhost/login")
      }
    }))

  describe("of a slot", () => {
    const down = () => createError({ status: 503, message: "team down" })
    const loading = (load: () => unknown): Partial<LazyRoute> => ({
      hasLoader: true,
      sharedLoader: async () => ({ load: load as () => never }),
    })
    const covered = { error: boundary }
    function slotSetup(team: Partial<LazyRoute>, main: Partial<LazyRoute> = {}) {
      const paints: Array<{ ids: string[]; team: string[]; data: unknown; slotErrors: unknown }> = []
      const seen: string[] = []
      const app = testApp()
      app.hooks!.hook("page:error", (error) => void seen.push(`page:error ${(error as Error).message}`))
      for (const name of ["page:start", "page:finish", "page:rendered"] as const)
        app.hooks!.hook(name, () => void seen.push(name))
      const dash: LazyRoute = {
        ...page("dash", "/dash"),
        children: [{ ...page("dash-a", "/dash/a"), ...main }, page("dash-b", "/dash/b")],
        slots: {
          team: {
            routes: [
              {
                ...page("dash@team", "/dash"),
                children: [{ ...page("dash@team-a", "/dash/a"), ...team }],
              },
            ],
            default: async () => ({ default: "TeamDefault" }),
          },
        },
      }
      const made = makeNavigator({
        root,
        routes: [page("index", "/"), page("login", "/login"), dash],
        errorPage: "E",
        baseURL: "/",
        payload: {},
        app,
        adapter: {
          update: (ctx) =>
            void paints.push({
              ids: ctx.tree.components.map((entry) => entry.id),
              team: (ctx.tree.components.find((entry) => entry.id === "dash")?.outlets?.team?.components ?? []).map(
                (entry) => entry.id,
              ),
              data: structuredClone(ctx.payload.data),
              slotErrors: ctx.payload.slotErrors,
            }),
        },
      })
      navigator = made
      return { paints, seen, app, navigator: made }
    }
    const shown = {
      "dash@team": {
        id: "dash@team-a:error",
        error: { status: 503, message: "team down", route: "dash@team-a", url: "/dash/a" },
      },
    }

    test("a failing load shows the boundary in that outlet below the slot's entries above it, and refresh keeps it", () =>
      quiet(async () => {
        const main = loading(() => ({ main: 1 }))
        const { paints, seen, app, navigator } = slotSetup(
          { ...loading(() => Promise.reject(down())), ...covered },
          main,
        )
        await navigator.navigate("/dash/a")
        const paint = {
          ids: ["dash", "dash-a"],
          team: ["dash@team", "dash@team-a:error"],
          data: { "dash-a": { main: 1 } },
          slotErrors: shown,
        }
        expect(paints).toEqual([paint])
        expect(seen.filter((name) => name.startsWith("page:error"))).toEqual(["page:error team down"])
        expect(app.error!.get()).toBeUndefined()
        await navigator.refresh()
        expect(paints.slice(1)).toEqual([paint])
        await navigator.navigate("/")
        expect(paints.at(-1)).toEqual({ ids: ["index"], team: [], data: {}, slotErrors: undefined })
      }))

    test("a 404 takes the not-found component, an uncovered failure the app error page, and a redirect is followed", () =>
      quiet(async () => {
        const missing = slotSetup({
          ...loading(() => notFound("No team")),
          ...covered,
          notFound: async () => ({ default: "TeamMissing" }),
        })
        await missing.navigator.navigate("/dash/a")
        expect(missing.paints.map((paint) => paint.team)).toEqual([["dash@team", "dash@team-a:not-found"]])
        missing.navigator.destroy()
        const uncovered = slotSetup(loading(() => Promise.reject(down())))
        await uncovered.navigator.navigate("/dash/a")
        expect(uncovered.paints.map((paint) => paint.ids)).toEqual([["error"]])
        uncovered.navigator.destroy()
        const redirected = slotSetup({ ...loading(() => permanentRedirect("/login")), ...covered })
        await redirected.navigator.navigate("/dash/a")
        expect(redirected.paints.map((paint) => paint.ids)).toEqual([["login"]])
      }))

    const pending = async () => ({ default: "TeamPending" })
    const held = () => {
      let settle!: { resolve: (value: unknown) => void; reject: (error: unknown) => void }
      const value = new Promise((resolve, reject) => (settle = { resolve, reject }))
      return { ...settle, load: loading(() => value) }
    }

    test("a slot with a pending component does not hold the page: it paints alone, with no page hook, when its data is in", async () => {
      const slow = held()
      const { paints, seen, navigator } = slotSetup(
        { ...slow.load, pending },
        loading(() => ({ main: 1 })),
      )
      await navigator.navigate("/dash/a")
      expect(paints).toEqual([
        {
          ids: ["dash", "dash-a"],
          team: ["dash@team", "dash@team-a:pending"],
          data: { "dash-a": { main: 1 } },
          slotErrors: undefined,
        },
      ])
      expect(location.href).toBe("http://localhost/dash/a")
      await navigator.refresh()
      expect(paints.at(-1)!.team).toEqual(["dash@team", "dash@team-a:pending"])
      const hooks = seen.length
      const scrolls = scrolled.length
      slow.resolve({ team: 1 })
      await until(() => paints.length === 3)
      expect(paints.at(-1)).toEqual({
        ids: ["dash", "dash-a"],
        team: ["dash@team", "dash@team-a"],
        data: { "dash-a": { main: 1 }, "dash@team-a": { team: 1 } },
        slotErrors: undefined,
      })
      expect(seen).toHaveLength(hooks)
      expect(scrolled).toHaveLength(scrolls)
    })

    test("a slot that fails after the page was painted shows its boundary then, or the app error page when nothing covers it", () =>
      quiet(async () => {
        const late = held()
        const { paints, navigator } = slotSetup({ ...late.load, ...covered, pending })
        await navigator.navigate("/dash/a")
        late.reject(down())
        await until(() => paints.length === 2)
        expect(paints.at(-1)).toMatchObject({ team: ["dash@team", "dash@team-a:error"], slotErrors: shown })
        navigator.destroy()
        const uncovered = held()
        const second = slotSetup({ ...uncovered.load, pending })
        await second.navigator.navigate("/dash/a")
        uncovered.reject(down())
        await until(() => second.paints.length === 2)
        expect(second.paints.at(-1)!.ids).toEqual(["error"])
      }))

    test("a newer navigation drops the late slot, and a slot without a pending component is waited for", async () => {
      const slow = held()
      const { paints, navigator } = slotSetup({ ...slow.load, pending })
      await navigator.navigate("/dash/a")
      await navigator.navigate("/dash/b")
      expect(paints.at(-1)).toMatchObject({ ids: ["dash", "dash-b"], team: ["dash@team:default"] })
      slow.resolve({ team: 1 })
      await Bun.sleep(20)
      expect(paints).toHaveLength(2)
      navigator.destroy()
      const waited = held()
      const second = slotSetup(waited.load)
      const done = second.navigator.navigate("/dash/a")
      await Bun.sleep(20)
      expect(second.paints).toEqual([])
      waited.resolve({ team: 1 })
      await done
      expect(second.paints.map((paint) => paint.team)).toEqual([["dash@team", "dash@team-a"]])
    })
  })
})
