import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { permanentRedirect } from "../redirect.ts"
import { createError, forbidden, notFound, unauthorized } from "../error.ts"
import { createHead, type Head } from "../head.ts"
import type { Navigator } from "./index.ts"
import { siteConfigOf } from "../app.ts"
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
  function boundarySetup(child: Partial<LazyRoute>, answer: () => Response, app = testApp()) {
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
      error: boundary,
      children: [{ ...page("dash-broken", "/dash/broken", true), error: boundary, ...child }],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), page("login", "/login"), dash],
      errorPage: "E",
      baseURL: "/",
      payload: {},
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
  const quiet = async (run: () => Promise<void>) => {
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
})
